/*
 * Job search feed.
 *
 * The console ships with a curated demo feed so the page works offline. A
 * "Refresh live" pass also queries free, no-key job APIs (Remotive, Arbeitnow,
 * Jobicy) and normalises them into one filterable shape. Nothing is proxied or
 * stored server-side: the browser calls the public endpoints directly.
 */

export type WorkMode = 'remote' | 'hybrid' | 'onsite';

export type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  market: string;
  workMode: WorkMode;
  type: string;
  seniority: string;
  salaryText: string;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  tags: string[];
  summary: string;
  url: string;
  source: string;
  postedAt: number;
  visa: boolean | null;
};

export type FeedSource = {
  name: string;
  status: 'ok' | 'error';
  count: number;
  detail?: string;
};

export const MARKETS = ['Canada', 'Australia', 'United Kingdom', 'Germany', 'UAE', 'Nepal', 'Remote', 'Other'];
export const WORK_MODES: { value: WorkMode; label: string }[] = [
  { value: 'remote', label: 'Remote' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'onsite', label: 'On-site' },
];
export const SENIORITIES = ['Entry', 'Mid', 'Senior', 'Lead'];
export const EMPLOYMENT_TYPES = ['Full-time', 'Contract', 'Part-time', 'Internship'];

const stripHtml = (value: string) =>
  String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

function inferMarket(location: string, remote = false): string {
  const value = String(location || '').toLowerCase();
  if (/nepal|kathmandu|lalitpur|pokhara/.test(value)) return 'Nepal';
  if (/canada|toronto|vancouver|calgary|ottawa|montreal|ontario|british columbia/.test(value)) return 'Canada';
  if (/australia|sydney|melbourne|brisbane|perth|adelaide|canberra/.test(value)) return 'Australia';
  if (/united kingdom|england|london|manchester|leeds|bristol|birmingham|scotland|wales/.test(value)) return 'United Kingdom';
  if (/germany|deutschland|berlin|munich|hamburg|frankfurt|stuttgart|cologne/.test(value)) return 'Germany';
  if (/\buae\b|dubai|abu dhabi|sharjah|emirates/.test(value)) return 'UAE';
  if (remote || /worldwide|anywhere|global|remote/.test(value)) return 'Remote';
  return 'Other';
}

function inferWorkMode(value: string, remoteFlag = false): WorkMode {
  if (remoteFlag) return 'remote';
  const text = String(value || '').toLowerCase();
  if (/remote|anywhere|worldwide/.test(text)) return 'remote';
  if (/hybrid/.test(text)) return 'hybrid';
  return 'onsite';
}

function inferSeniority(title: string): string {
  const value = String(title || '').toLowerCase();
  if (/\b(lead|principal|head|director|staff)\b/.test(value)) return 'Lead';
  if (/\b(senior|sr\.?|experienced)\b/.test(value)) return 'Senior';
  if (/\b(junior|entry|graduate|intern|associate|assistant)\b/.test(value)) return 'Entry';
  return 'Mid';
}

function parseSalary(text: string): { min: number | null; max: number | null; currency: string } {
  const value = String(text || '');
  const currency = /aud/i.test(value) ? 'AUD' : /cad/i.test(value) ? 'CAD' : /gbp|£/i.test(value) ? 'GBP'
    : /eur|€/i.test(value) ? 'EUR' : /aed/i.test(value) ? 'AED' : /npr/i.test(value) ? 'NPR' : /usd|\$/i.test(value) ? 'USD' : '';
  const numbers = (value.match(/\d[\d,]{2,}/g) || [])
    .map((n) => Number(n.replace(/,/g, '')))
    .filter((n) => Number.isFinite(n));
  return { min: numbers[0] ?? null, max: numbers[1] ?? numbers[0] ?? null, currency };
}

const demoToJob = (raw: any): Job => {
  const salary = parseSalary(raw.salary || raw.salaryText || '');
  return {
    id: raw.id,
    title: raw.title,
    company: raw.company,
    location: raw.location,
    market: raw.market || inferMarket(raw.location),
    workMode: raw.workMode || inferWorkMode(raw.location),
    type: raw.type || 'Full-time',
    seniority: raw.seniority || inferSeniority(raw.title),
    salaryText: raw.salary || raw.salaryText || 'Salary not listed',
    salaryMin: raw.salaryMin ?? salary.min,
    salaryMax: raw.salaryMax ?? salary.max,
    currency: raw.currency || salary.currency,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    summary: raw.summary || '',
    url: raw.url || '',
    source: raw.source || 'TNSI demo feed',
    postedAt: Date.now() - (Number(raw.postedDaysAgo) || 2) * 86400000,
    visa: raw.visa ?? null,
  };
};

export async function loadDemoJobs(): Promise<Job[]> {
  const res = await fetch(`${import.meta.env.BASE_URL}jobs-demo.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error('Could not load the demo job feed');
  const data = await res.json();
  return (data.jobs || []).map(demoToJob);
}

async function getJson(url: string, timeoutMs = 8000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function remotiveJob(raw: any): Job {
  const salary = parseSalary(raw.salary || '');
  const location = raw.candidate_required_location || 'Remote';
  return {
    id: `remotive-${raw.id}`,
    title: raw.title,
    company: raw.company_name,
    location,
    market: inferMarket(location, true),
    workMode: 'remote',
    type: /contract/i.test(raw.job_type || '') ? 'Contract' : /part/i.test(raw.job_type || '') ? 'Part-time' : 'Full-time',
    seniority: inferSeniority(raw.title),
    salaryText: raw.salary || 'Salary not listed',
    salaryMin: salary.min,
    salaryMax: salary.max,
    currency: salary.currency,
    tags: [raw.category, ...(raw.tags || [])].filter(Boolean).slice(0, 5),
    summary: stripHtml(raw.description || '').slice(0, 320),
    url: raw.url || '',
    source: 'Remotive',
    postedAt: Date.parse(raw.publication_date) || Date.now(),
    visa: null,
  };
}

function arbeitnowJob(raw: any): Job {
  const location = raw.location || (raw.remote ? 'Remote' : 'Europe');
  return {
    id: `arbeitnow-${raw.slug}`,
    title: raw.title,
    company: raw.company_name,
    location,
    market: inferMarket(location, Boolean(raw.remote)),
    workMode: inferWorkMode(location, Boolean(raw.remote)),
    type: (raw.job_types || [])[0] || 'Full-time',
    seniority: inferSeniority(raw.title),
    salaryText: 'Salary not listed',
    salaryMin: null,
    salaryMax: null,
    currency: '',
    tags: (raw.tags || []).slice(0, 5),
    summary: stripHtml(raw.description || '').slice(0, 320),
    url: raw.url || '',
    source: 'Arbeitnow',
    postedAt: (Number(raw.created_at) || Math.floor(Date.now() / 1000)) * 1000,
    visa: null,
  };
}

function jobicyJob(raw: any): Job {
  const location = raw.jobGeo || 'Remote';
  return {
    id: `jobicy-${raw.id}`,
    title: raw.jobTitle,
    company: raw.companyName,
    location,
    market: inferMarket(location, /remote|anywhere|worldwide/i.test(location)),
    workMode: inferWorkMode(location, true),
    type: /contract/i.test(raw.jobType || '') ? 'Contract' : /part/i.test(raw.jobType || '') ? 'Part-time' : 'Full-time',
    seniority: raw.jobLevel || inferSeniority(raw.jobTitle),
    salaryText: raw.annualSalaryMin
      ? `${raw.salaryCurrency || ''} ${Number(raw.annualSalaryMin).toLocaleString()} – ${Number(raw.annualSalaryMax || raw.annualSalaryMin).toLocaleString()}`.trim()
      : 'Salary not listed',
    salaryMin: Number(raw.annualSalaryMin) || null,
    salaryMax: Number(raw.annualSalaryMax) || null,
    currency: raw.salaryCurrency || '',
    tags: [raw.jobIndustry, ...(raw.jobTags || [])].filter(Boolean).slice(0, 5),
    summary: stripHtml(raw.jobExcerpt || raw.jobDescription || '').slice(0, 320),
    url: raw.url || '',
    source: 'Jobicy',
    postedAt: Date.parse(raw.pubDate) || Date.now(),
    visa: null,
  };
}

export async function fetchLiveJobs(): Promise<{ jobs: Job[]; sources: FeedSource[] }> {
  const providers = [
    {
      name: 'Remotive',
      url: 'https://remotive.com/api/remote-jobs?limit=50',
      map: remotiveJob,
    },
    {
      name: 'Arbeitnow',
      url: 'https://www.arbeitnow.com/api/job-board-api',
      map: arbeitnowJob,
    },
    {
      name: 'Jobicy',
      url: 'https://jobicy.com/api/v2/remote-jobs?count=50',
      map: jobicyJob,
    },
  ];

  const results = await Promise.allSettled(providers.map((provider) => getJson(provider.url)));
  const jobs: Job[] = [];
  const sources: FeedSource[] = [];

  results.forEach((result, index) => {
    const provider = providers[index];
    if (result.status === 'rejected') {
      sources.push({ name: provider.name, status: 'error', count: 0, detail: 'Feed unavailable from this browser' });
      return;
    }
    const list = Array.isArray(result.value?.jobs) ? result.value.jobs
      : Array.isArray(result.value?.data) ? result.value.data
      : Array.isArray(result.value) ? result.value : [];
    let count = 0;
    for (const raw of list) {
      try {
        const job = provider.map(raw);
        if (!job.title || !job.company) continue;
        jobs.push(job);
        count += 1;
      } catch { /* skip malformed row */ }
    }
    sources.push({ name: provider.name, status: 'ok', count });
  });

  const seen = new Set<string>();
  const unique = jobs.filter((job) => {
    const key = `${job.title}|${job.company}`.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return { jobs: unique.sort((a, b) => b.postedAt - a.postedAt), sources };
}

export type JobFilters = {
  q: string;
  market: string;
  workMode: string;
  type: string;
  seniority: string;
  source: string;
  visaOnly: boolean;
  savedOnly: boolean;
};

export function filterJobs(jobs: Job[], filters: JobFilters, saved: Set<string>): Job[] {
  const query = filters.q.trim().toLowerCase();
  return jobs.filter((job) => {
    if (filters.market !== 'all' && job.market !== filters.market) return false;
    if (filters.workMode !== 'all' && job.workMode !== filters.workMode) return false;
    if (filters.type !== 'all' && job.type !== filters.type) return false;
    if (filters.seniority !== 'all' && job.seniority !== filters.seniority) return false;
    if (filters.source !== 'all' && job.source !== filters.source) return false;
    if (filters.visaOnly && job.visa !== true) return false;
    if (filters.savedOnly && !saved.has(job.id)) return false;
    if (!query) return true;
    const hay = `${job.title} ${job.company} ${job.location} ${job.market} ${job.tags.join(' ')} ${job.summary}`.toLowerCase();
    return query.split(/\s+/).every((part) => hay.includes(part));
  });
}

export function matchScore(job: Job, targetRole: string | null | undefined, targetMarket: string | null | undefined): number {
  const role = String(targetRole || '').toLowerCase().trim();
  let score = 52;
  if (role) {
    if (job.title.toLowerCase() === role) score = 97;
    else if (job.title.toLowerCase().includes(role)) score = 92;
    else {
      const words = role.split(/\s+/).filter((word) => word.length > 3);
      const hits = words.filter((word) => `${job.title} ${job.tags.join(' ')}`.toLowerCase().includes(word)).length;
      score = Math.min(90, 58 + hits * 9);
    }
  }
  if (targetMarket && job.market === targetMarket) score += 4;
  if (job.visa) score += 2;
  return Math.max(40, Math.min(99, score));
}
