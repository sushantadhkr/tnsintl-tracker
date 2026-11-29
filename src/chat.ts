/*
 * Internal desk chat.
 *
 * There is no chat server in the prototype. Channels and messages are seeded
 * from this file, persisted in the browser and shared by every demo account on
 * the device, so switching roles feels like walking into the same room.
 */

import type { Role } from './roles';

export type ChatChannel = {
  id: string;
  label: string;
  topic: string;
  tone: string;
};

export const CHANNELS: ChatChannel[] = [
  { id: 'general', label: 'general', topic: 'Desk-wide notices, wins and the weekly brief', tone: 'ink' },
  { id: 'placement-desk', label: 'placement-desk', topic: 'Applications, SLAs and client escalations', tone: 'blue' },
  { id: 'resume-studio', label: 'resume-studio', topic: 'CV rewrites, ATS scores and document reviews', tone: 'green' },
  { id: 'qa-review', label: 'qa-review', topic: 'Pre-flight checks before anything is filed', tone: 'amber' },
  { id: 'job-intel', label: 'job-intel', topic: 'New roles, boards and market signals', tone: 'purple' },
];

export type ChatMessage = {
  id: string;
  channelId: string;
  authorId: number;
  authorName: string;
  authorRole: Role | string;
  color: string;
  body: string;
  ts: number;
  system?: boolean;
};

export type ChatState = {
  messages: ChatMessage[];
  reads: Record<string, Record<string, number>>;
};

const KEY = 'tnsi.chat.v1';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const seed = (): ChatMessage[] => {
  const base = Date.now() - 10 * MINUTE;
  const row = (
    id: string, channelId: string, authorId: number, authorName: string, authorRole: string,
    color: string, body: string, offset: number, system = false,
  ): ChatMessage => ({ id, channelId, authorId, authorName, authorRole, color, body, ts: base - offset, system });
  return [
    row('c1', 'general', 1, 'Aashika Shrestha', 'Super Admin', '#297cbb', 'Morning all — the new client welcome pack is in Client documents. Please use the 2026 template from today.', 26 * HOUR),
    row('c2', 'general', 2, 'Suman Basnet', 'Manager', '#00876f', 'Reminder: clock in before opening a job board. The policy now runs default-deny, so an unlisted domain will bounce.', 25 * HOUR),
    row('c3', 'placement-desk', 3, 'Prakriti Adhikari', 'Manager', '#6f4bb0', 'Aarav has three Canada roles queued. The bank associate one closes Friday — QA please prioritise it.', 5 * HOUR),
    row('c4', 'placement-desk', 8, 'Anish Tamang', 'Quality Assurance', '#8a6d3b', 'On it. Cover letter is missing the employer name; I have sent it back to resume-studio.', 4.6 * HOUR),
    row('c5', 'resume-studio', 7, 'Sabina Thapa', 'Resume Manager', '#a05a8c', 'Aarav CV v4 is up: ATS 88, two pages, and the fintech metrics are now in the first third.', 4.2 * HOUR),
    row('c6', 'qa-review', 5, 'Rojina Maharjan', 'Quality Assurance', '#2f7d95', 'Checklist for today: salary band stated, visa status confirmed, employer name spelled exactly as the posting.', 3.8 * HOUR),
    row('c7', 'job-intel', 4, 'Nabin Karki', 'Job search Data analyst', '#c47f1a', 'Job search is live from Remotive + Jobicy. Filter by Canada + visa-friendly and you get 14 roles in the last 7 days.', 3.2 * HOUR),
    row('c8', 'job-intel', 4, 'Nabin Karki', 'Job search Data analyst', '#c47f1a', 'New signal: supply-chain assistant manager postings in Ontario are up 18% week on week. Sending the list to Suman.', 3 * HOUR),
    row('c9', 'placement-desk', 6, 'Bibek Gurung', 'Resume Manager', '#5b7f3a', 'Filed two for Aditi Rao this morning. One interview request already landed in the inbox.', 2.2 * HOUR),
    row('c10', 'qa-review', 8, 'Anish Tamang', 'Quality Assurance', '#8a6d3b', 'Aarav — approved. Two supply-chain applications — one needs the transcript attached before filing.', 1.6 * HOUR),
    row('c11', 'general', 2, 'Suman Basnet', 'Manager', '#00876f', 'Nice work on the SLA this week: 91% inside 24 hours. Let us keep the queue under six.', 1.1 * HOUR),
    row('c12', 'general', 1, 'Aashika Shrestha', 'Super Admin', '#297cbb', 'Client documents now holds signed agreements and CVs as PDF or DOCX. Upload the signed copy after every renewal.', 40 * MINUTE),
  ];
};

const blank = (): ChatState => ({ messages: seed(), reads: {} });

let memory: ChatState | null = null;

export function loadChat(): ChatState {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.messages)) {
        memory = { messages: parsed.messages, reads: parsed.reads || {} };
        return memory;
      }
    }
  } catch { /* storage unavailable */ }
  memory = blank();
  persistChat();
  return memory;
}

export function persistChat() {
  if (!memory) return;
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* quota */ }
}

export function sendChatMessage(input: {
  channelId: string;
  authorId: number;
  authorName: string;
  authorRole: string;
  color: string;
  body: string;
}): ChatMessage {
  const state = loadChat();
  const message: ChatMessage = {
    id: `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    ...input,
    body: input.body.trim(),
    ts: Date.now(),
  };
  state.messages.push(message);
  persistChat();
  return message;
}

export function markRead(userId: number, channelId: string) {
  const state = loadChat();
  const key = String(userId);
  state.reads[key] = { ...(state.reads[key] || {}), [channelId]: Date.now() };
  persistChat();
}

export function unreadCounts(userId: number, messages: ChatMessage[]): Record<string, number> {
  const state = loadChat();
  const reads = state.reads[String(userId)] || {};
  const counts: Record<string, number> = {};
  for (const channel of CHANNELS) {
    const since = reads[channel.id] || 0;
    counts[channel.id] = messages.filter(
      (message) => message.channelId === channel.id && message.ts > since && message.authorId !== userId,
    ).length;
  }
  return counts;
}

export function resetChat() {
  memory = blank();
  persistChat();
}
