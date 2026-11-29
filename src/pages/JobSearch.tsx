import React from 'react';
import {
  Bookmark, BookmarkCheck, BriefcaseBusiness, ExternalLink, Globe2, MapPin,
  RefreshCw, Search, Sparkles, Timer, Wifi, WifiOff,
} from 'lucide-react';
import { api, post, type ClientRow } from '../api';
import { useApp } from '../ctx';
import {
  EMPLOYMENT_TYPES, MARKETS, SENIORITIES, WORK_MODES, fetchLiveJobs, filterJobs,
  loadDemoJobs, matchScore, type FeedSource, type Job, type JobFilters,
} from '../jobs';
import { Empty, Modal, Spinner, relTime } from '../ui';

const SAVED_KEY = 'tnsi.jobs.saved.v1';

const savedFromStorage = (): Set<string> => {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    return new Set<string>(raw ? JSON.parse(raw) : []);
  } catch { return new Set<string>(); }
};

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

const emptyFilters: JobFilters = {
  q: '', market: 'all', workMode: 'all', type: 'all', seniority: 'all', source: 'all', visaOnly: false, savedOnly: false,
};

const matchTone = (score: number) => (score >= 85 ? 'high' : score >= 70 ? 'mid' : 'low');

export default function JobSearch({ onOpenDesk }: { onOpenDesk: () => void }) {
  const { tick } = useApp();
  const [demoJobs, setDemoJobs] = React.useState<Job[]>([]);
  const [liveJobs, setLiveJobs] = React.useState<Job[]>([]);
  const [sources, setSources] = React.useState<FeedSource[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [filters, setFilters] = React.useState<JobFilters>(emptyFilters);
  const [saved, setSaved] = React.useState<Set<string>>(savedFromStorage);
  const [selected, setSelected] = React.useState<Job | null>(null);
  const [queueJob, setQueueJob] = React.useState<Job | null>(null);
  const [clients, setClients] = React.useState<ClientRow[]>([]);
  const [matchClientId, setMatchClientId] = React.useState<number | 0>(0);

  React.useEffect(() => {
    loadDemoJobs()
      .then((rows) => { setDemoJobs(rows); setSources([{ name: 'TNSI demo feed', status: 'ok', count: rows.length }]); })
      .catch(() => setNotice('The demo feed could not be loaded. Try refreshing live roles instead.'))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    api<{ clients: ClientRow[] }>('/api/clients')
      .then((res) => setClients((res.clients || []).filter((client) => client.status !== 'paused')))
      .catch(() => setClients([]));
  }, [tick]);

  React.useEffect(() => {
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(Array.from(saved))); } catch { /* storage full */ }
  }, [saved]);

  const jobs = React.useMemo(() => {
    const seen = new Set<string>();
    return [...liveJobs, ...demoJobs].filter((job) => {
      if (seen.has(job.id)) return false;
      seen.add(job.id);
      return true;
    });
  }, [liveJobs, demoJobs]);

  const matchClient = clients.find((client) => client.id === matchClientId);
  const rows = React.useMemo(() => filterJobs(jobs, filters, saved), [jobs, filters, saved]);

  const refreshLive = async () => {
    setRefreshing(true);
    setNotice(null);
    try {
      const result = await fetchLiveJobs();
      setLiveJobs(result.jobs);
      setSources([
        { name: 'TNSI demo feed', status: 'ok', count: demoJobs.length },
        ...result.sources,
      ]);
      if (!result.jobs.length) {
        setNotice('Live feeds are unreachable from this network right now. Demo roles are still available offline.');
      } else {
        setNotice(`${result.jobs.length} live roles pulled from ${result.sources.filter((source) => source.status === 'ok').length} free feeds.`);
      }
    } catch {
      setNotice('Could not reach the free job feeds. Demo roles are still available offline.');
    } finally {
      setRefreshing(false);
    }
  };

  const toggleSaved = (job: Job) => {
    setSaved((current) => {
      const next = new Set(current);
      if (next.has(job.id)) next.delete(job.id); else next.add(job.id);
      return next;
    });
  };

  const sourceOptions = Array.from(new Set(jobs.map((job) => job.source)));
  const remote = jobs.filter((job) => job.workMode === 'remote').length;
  const visaFriendly = jobs.filter((job) => job.visa === true).length;
  const liveCount = jobs.filter((job) => job.source !== 'TNSI demo feed').length;

  const setFilter = <K extends keyof JobFilters>(key: K, value: JobFilters[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Job search</h1>
          <p className="muted">Source roles from free public feeds, filter them against a client brief and queue the good ones.</p>
        </div>
        <div className="row gap8">
          <button className="btn ghost" onClick={refreshLive} disabled={refreshing}>
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} /> {refreshing ? 'Checking feeds…' : 'Refresh live'}
          </button>
        </div>
      </div>

      <div className="job-stats">
        <div className="job-stat"><BriefcaseBusiness size={16} /><strong>{jobs.length}</strong><span>roles in view</span></div>
        <div className="job-stat"><Globe2 size={16} /><strong>{remote}</strong><span>remote</span></div>
        <div className="job-stat"><MapPin size={16} /><strong>{visaFriendly}</strong><span>visa-friendly</span></div>
        <div className="job-stat"><Wifi size={16} /><strong>{liveCount}</strong><span>from live feeds</span></div>
        <div className="job-source-strip">
          {sources.map((source) => (
            <span key={source.name} className={`feed-chip ${source.status}`} title={source.detail}>
              {source.status === 'ok' ? <Wifi size={11} /> : <WifiOff size={11} />}
              {source.name} <b>{source.count}</b>
            </span>
          ))}
        </div>
      </div>

      {notice && <div className="banner info"><Sparkles size={14} /> {notice}</div>}

      <section className="card job-board">
        <div className="job-toolbar">
          <label className="search job-search-field">
            <Search size={14} />
            <input value={filters.q} onChange={(event) => setFilter('q', event.target.value)} placeholder="Search title, employer, skill or city…" />
          </label>
          <select value={filters.market} onChange={(event) => setFilter('market', event.target.value)} aria-label="Market">
            <option value="all">All markets</option>
            {MARKETS.map((market) => <option key={market} value={market}>{market}</option>)}
          </select>
          <select value={filters.workMode} onChange={(event) => setFilter('workMode', event.target.value)} aria-label="Work mode">
            <option value="all">Any work mode</option>
            {WORK_MODES.map((mode) => <option key={mode.value} value={mode.value}>{mode.label}</option>)}
          </select>
          <select value={filters.seniority} onChange={(event) => setFilter('seniority', event.target.value)} aria-label="Seniority">
            <option value="all">Any level</option>
            {SENIORITIES.map((level) => <option key={level} value={level}>{level}</option>)}
          </select>
          <select value={filters.type} onChange={(event) => setFilter('type', event.target.value)} aria-label="Employment type">
            <option value="all">Any type</option>
            {EMPLOYMENT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
          <select value={filters.source} onChange={(event) => setFilter('source', event.target.value)} aria-label="Source">
            <option value="all">All sources</option>
            {sourceOptions.map((source) => <option key={source} value={source}>{source}</option>)}
          </select>
          <select value={matchClientId} onChange={(event) => setMatchClientId(Number(event.target.value))} aria-label="Match against client">
            <option value={0}>Match a client…</option>
            {clients.map((client) => <option key={client.id} value={client.id}>{client.name} · {client.targetRole || 'search'}</option>)}
          </select>
        </div>

        <div className="job-toggles">
          <button className={`filter-chip ${filters.visaOnly ? 'on' : ''}`} onClick={() => setFilter('visaOnly', !filters.visaOnly)}>
            Visa-friendly only
          </button>
          <button className={`filter-chip ${filters.savedOnly ? 'on' : ''}`} onClick={() => setFilter('savedOnly', !filters.savedOnly)}>
            <Bookmark size={12} /> Saved ({saved.size})
          </button>
          <span className="muted small">{rows.length} of {jobs.length} roles</span>
          {matchClient && <span className="pill pill-blue tiny">Matching for {matchClient.name}</span>}
          <button className="link-btn small" onClick={() => setFilters(emptyFilters)}>Clear filters</button>
        </div>

        {loading && <div className="card-body"><Spinner /></div>}
        {!loading && rows.length === 0 && (
          <div className="card-body">
            <Empty>
              {filters.savedOnly ? 'No saved roles yet. Tap the bookmark on a role to keep it here.' : 'No roles match these filters. Try a wider market or clear the search.'}
            </Empty>
          </div>
        )}
        {rows.length > 0 && (
          <div className="job-grid">
            {rows.map((job) => {
              const score = matchClient ? matchScore(job, matchClient.targetRole, matchClient.targetMarket) : null;
              return (
                <article className="job-card" key={job.id} onClick={() => setSelected(job)}>
                  <header className="job-card-head">
                    <span className="job-avatar" style={{ background: `${job.source === 'TNSI demo feed' ? '#297cbb' : '#00876f'}18` }}>
                      {initials(job.company)}
                    </span>
                    <div className="job-card-title">
                      <h3>{job.title}</h3>
                      <p>{job.company}</p>
                    </div>
                    <button
                      className={`icon-btn job-save ${saved.has(job.id) ? 'on' : ''}`}
                      title={saved.has(job.id) ? 'Remove from saved' : 'Save role'}
                      onClick={(event) => { event.stopPropagation(); toggleSaved(job); }}
                    >
                      {saved.has(job.id) ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                    </button>
                  </header>
                  <div className="job-meta">
                    <span><MapPin size={11} /> {job.location}</span>
                    <span><Timer size={11} /> {job.workMode}</span>
                  </div>
                  <div className="job-badges">
                    <span className="pill pill-muted tiny">{job.market}</span>
                    <span className="pill pill-muted tiny">{job.type}</span>
                    <span className="pill pill-muted tiny">{job.seniority}</span>
                    {job.visa && <span className="pill pill-ok tiny">visa support</span>}
                  </div>
                  <p className="job-summary">{job.summary}</p>
                  <div className="job-tags">{job.tags.slice(0, 4).map((tag) => <span key={tag}>{tag}</span>)}</div>
                  <footer className="job-card-foot">
                    <div>
                      <strong className="job-salary">{job.salaryText}</strong>
                      <small className="muted block">{job.source} · {relTime(job.postedAt)}</small>
                    </div>
                    <div className="job-actions">
                      {score !== null && <span className={`match-badge ${matchTone(score)}`}>{score}%</span>}
                      <button className="btn primary small" onClick={(event) => { event.stopPropagation(); setQueueJob(job); }}>Queue</button>
                    </div>
                  </footer>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <JobDetail
        job={selected}
        onClose={() => setSelected(null)}
        matchClient={matchClient}
        saved={selected ? saved.has(selected.id) : false}
        onSave={() => selected && toggleSaved(selected)}
        onQueue={() => { setQueueJob(selected); setSelected(null); }}
      />

      <QueueModal
        job={queueJob}
        clients={clients}
        initialClientId={matchClientId}
        onClose={() => setQueueJob(null)}
        onQueued={() => { setQueueJob(null); onOpenDesk(); }}
      />
    </>
  );
}

function JobDetail({
  job, onClose, matchClient, saved, onSave, onQueue,
}: {
  job: Job | null;
  onClose: () => void;
  matchClient?: ClientRow;
  saved: boolean;
  onSave: () => void;
  onQueue: () => void;
}) {
  const score = job && matchClient ? matchScore(job, matchClient.targetRole, matchClient.targetMarket) : null;
  return (
    <Modal open={Boolean(job)} onClose={onClose} title={job?.title || 'Role'} width={680}>
      {job && (
        <>
          <div className="modal-body job-detail">
            <div className="job-detail-head">
              <span className="job-avatar large">{initials(job.company)}</span>
              <div>
                <h2>{job.title}</h2>
                <p className="muted">{job.company} · {job.location}</p>
              </div>
              <button className={`icon-btn ${saved ? 'on' : ''}`} onClick={onSave} title="Save role">
                {saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
              </button>
            </div>

            <div className="job-badges">
              <span className="pill pill-muted">{job.market}</span>
              <span className="pill pill-muted">{job.workMode}</span>
              <span className="pill pill-muted">{job.type}</span>
              <span className="pill pill-muted">{job.seniority}</span>
              {job.visa && <span className="pill pill-ok">visa support</span>}
            </div>

            <div className="job-facts">
              <div><small className="muted">Compensation</small><strong>{job.salaryText}</strong></div>
              <div><small className="muted">Source</small><strong>{job.source}</strong></div>
              <div><small className="muted">Posted</small><strong>{relTime(job.postedAt)}</strong></div>
            </div>

            <p className="job-detail-copy">{job.summary}</p>
            <div className="job-tags">{job.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>

            {matchClient && score !== null && (
              <div className={`job-match-card ${matchTone(score)}`}>
                <div><strong>{score}% match</strong><small>{matchClient.name} · {matchClient.targetRole || 'general search'} · {matchClient.targetMarket || 'any market'}</small></div>
                <Sparkles size={18} />
              </div>
            )}
          </div>
          <div className="modal-foot">
            {job.url && <a className="btn ghost" href={job.url} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Original posting</a>}
            <button className="btn primary" onClick={onQueue}><BriefcaseBusiness size={14} /> Queue for a client</button>
          </div>
        </>
      )}
    </Modal>
  );
}

function QueueModal({
  job, clients, initialClientId, onClose, onQueued,
}: {
  job: Job | null;
  clients: ClientRow[];
  initialClientId: number;
  onClose: () => void;
  onQueued: () => void;
}) {
  const [clientId, setClientId] = React.useState(initialClientId || 0);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  React.useEffect(() => {
    if (!job) return;
    setClientId(initialClientId || clients[0]?.id || 0);
    setBusy(false); setError(null); setDone(false);
  }, [job, initialClientId, clients]);

  const client = clients.find((row) => row.id === clientId);
  const score = job && client ? matchScore(job, client.targetRole, client.targetMarket) : null;

  const submit = async () => {
    if (!job || !client) { setError('Pick a client first.'); return; }
    setBusy(true);
    setError(null);
    try {
      await post('/api/leads', {
        clientId: client.id,
        employer: job.company,
        role: job.title,
        board: job.source,
        matchScore: score,
        source: job.source,
        url: job.url,
      });
      setDone(true);
    } catch (err: any) {
      setError(err?.message || 'Could not queue that role. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={Boolean(job)} onClose={onClose} title="Queue this role" width={560}>
      {job && (
        <div className="modal-body">
          {done ? (
            <div className="queue-done">
              <span className="q-check">✓</span>
              <h3>Queued for {client?.name}</h3>
              <p className="muted">The role is now in {client?.assignees[0]?.name || 'the consultant'}&apos;s My desk pipeline. QA can review it before filing.</p>
              <button className="btn primary" onClick={onQueued}>Open My desk</button>
            </div>
          ) : (
            <>
              <div className="queue-role">
                <span className="job-avatar">{initials(job.company)}</span>
                <div><strong>{job.title}</strong><small className="muted">{job.company} · {job.location}</small></div>
              </div>
              <label className="field"><span>Client</span>
                <select value={clientId} onChange={(event) => setClientId(Number(event.target.value))}>
                  {clients.map((row) => <option key={row.id} value={row.id}>{row.name} · {row.targetRole || 'general search'}</option>)}
                </select>
              </label>
              {client && (
                <div className="queue-brief">
                  <div><small className="muted">Target</small><strong>{client.targetRole || 'Any role'} · {client.targetMarket || 'Any market'}</strong></div>
                  <div><small className="muted">Owner</small><strong>{client.assignees.map((person) => person.name).join(', ') || 'Unassigned'}</strong></div>
                  {score !== null && <span className={`match-badge ${matchTone(score)}`}>{score}% match</span>}
                </div>
              )}
              <p className="muted small">Queueing creates a lead for the client owner. It does not apply anywhere automatically.</p>
              {error && <div className="banner warn">{error}</div>}
            </>
          )}
        </div>
      )}
      {!done && (
        <div className="modal-foot">
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" onClick={submit} disabled={busy || !client}>
            {busy ? 'Queueing…' : 'Queue role'}
          </button>
        </div>
      )}
    </Modal>
  );
}
