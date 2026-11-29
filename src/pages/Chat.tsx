import React from 'react';
import { Hash, MessageSquare, Search, Send, Users } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../ctx';
import {
  CHANNELS, loadChat, markRead, sendChatMessage, unreadCounts, type ChatMessage,
} from '../chat';
import { ROLE_META, normalizeRole, roleLabel } from '../roles';
import { Avatar, Empty } from '../ui';

const dayLabel = (ts: number) => {
  const date = new Date(ts);
  const today = new Date();
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  if (ts >= midnight) return 'Today';
  if (ts >= midnight - 86400000) return 'Yesterday';
  return date.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' });
};

const clock = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

type Member = { id: number; name: string; role: string; color: string; status?: string };

export default function Chat() {
  const { user } = useApp();
  const [state, setState] = React.useState(() => loadChat());
  const [channelId, setChannelId] = React.useState('general');
  const [draft, setDraft] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [members, setMembers] = React.useState<Member[]>([]);
  const bottom = React.useRef<HTMLDivElement>(null);

  const channel = CHANNELS.find((item) => item.id === channelId) || CHANNELS[0];
  const unread = React.useMemo(() => unreadCounts(user.id, state.messages), [state, user.id]);

  React.useEffect(() => {
    api<{ employees: Member[] }>('/api/employees')
      .then((res) => setMembers(res.employees))
      .catch(() => setMembers([]));
  }, []);

  React.useEffect(() => {
    markRead(user.id, channelId);
    setState(loadChat());
  }, [channelId, user.id]);

  const messages = React.useMemo(() => {
    const term = query.trim().toLowerCase();
    return state.messages
      .filter((message) => message.channelId === channelId)
      .filter((message) => !term || `${message.authorName} ${message.body}`.toLowerCase().includes(term));
  }, [state.messages, channelId, query]);

  React.useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [channelId, messages.length]);

  const groups = React.useMemo(() => {
    const out: { label: string; messages: ChatMessage[] }[] = [];
    for (const message of messages) {
      const label = dayLabel(message.ts);
      const last = out[out.length - 1];
      if (last && last.label === label) last.messages.push(message);
      else out.push({ label, messages: [message] });
    }
    return out;
  }, [messages]);

  const send = () => {
    const body = draft.trim();
    if (!body) return;
    sendChatMessage({
      channelId,
      authorId: user.id,
      authorName: user.name,
      authorRole: user.role,
      color: user.color,
      body,
    });
    setDraft('');
    const next = loadChat();
    // The store mutates its in-memory object, so hand React a fresh array to
    // make sure the new message is rendered immediately.
    setState({ messages: [...next.messages], reads: { ...next.reads } });
    markRead(user.id, channelId);
  };

  const onComposerKey = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  };

  const online = members.filter((member) => member.status === 'working' || member.status === 'on_break').length;

  return (
    <div className="chat-shell">
      <aside className="chat-rail card">
        <div className="chat-rail-head">
          <span className="chat-mark"><MessageSquare size={15} /></span>
          <div>
            <strong>Desk chat</strong>
            <small className="muted">Team · {members.length || '—'} people</small>
          </div>
        </div>

        <label className="search chat-search">
          <Search size={13} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search this channel" />
        </label>

        <div className="chat-channel-list">
          <span className="chat-section-label">Channels</span>
          {CHANNELS.map((item) => {
            const count = unread[item.id] || 0;
            return (
              <button
                key={item.id}
                className={`chat-channel ${item.id === channelId ? 'on' : ''}`}
                onClick={() => setChannelId(item.id)}
              >
                <Hash size={13} />
                <span>{item.label}</span>
                {count > 0 && <b className="chat-unread">{count}</b>}
              </button>
            );
          })}
        </div>

        <div className="chat-rail-foot">
          <Users size={13} />
          <span>{online} online now</span>
        </div>
      </aside>

      <section className="chat-thread card">
        <header className="chat-thread-head">
          <div className="chat-title">
            <span className={`chat-channel-dot ${channel.tone}`} />
            <div>
              <strong>#{channel.label}</strong>
              <small className="muted">{channel.topic}</small>
            </div>
          </div>
          <span className="pill pill-muted tiny">{messages.length} messages</span>
        </header>

        <div className="chat-messages">
          {groups.length === 0 && (
            <Empty>No messages match that search.</Empty>
          )}
          {groups.map((group) => (
            <div className="chat-day" key={group.label}>
              <div className="chat-day-label"><span>{group.label}</span></div>
              {group.messages.map((message) => {
                const mine = message.authorId === user.id;
                const roleTone = ROLE_META[normalizeRole(message.authorRole)]?.tone || 'muted';
                return (
                  <article className={`chat-msg ${mine ? 'mine' : ''}`} key={message.id}>
                    <Avatar name={message.authorName} color={message.color} size={30} />
                    <div className="chat-msg-body">
                      <div className="chat-msg-head">
                        <strong>{message.authorName}</strong>
                        <span className={`role-badge ${roleTone}`}>{roleLabel(message.authorRole)}</span>
                        <time>{clock(message.ts)}</time>
                      </div>
                      <p>{message.body}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          ))}
          <div ref={bottom} />
        </div>

        <div className="chat-composer">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onComposerKey}
            placeholder={`Message #${channel.label}`}
            rows={2}
          />
          <button className="btn primary" onClick={send} disabled={!draft.trim()}>
            <Send size={14} /> Send
          </button>
        </div>
        <p className="chat-hint">Enter to send · Shift + Enter for a new line · demo messages stay in this browser</p>
      </section>

      <aside className="chat-members card">
        <span className="chat-section-label">People on the desk</span>
        {members.length === 0 && <p className="muted small">Loading team…</p>}
        {members.map((member) => (
          <div className="chat-member" key={member.id}>
            <Avatar name={member.name} color={member.color} size={26} />
            <div>
              <strong>{member.name}</strong>
              <small className="muted">{roleLabel(member.role)}</small>
            </div>
            <i className={`member-dot ${member.status === 'working' || member.status === 'on_break' ? 'on' : ''}`} />
          </div>
        ))}
      </aside>
    </div>
  );
}
