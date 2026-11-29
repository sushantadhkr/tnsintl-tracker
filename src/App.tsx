import React from 'react';
import {
  BarChart3, Briefcase, Clock3, Compass, FolderOpen, Globe, Laptop, LayoutDashboard,
  LogOut, Menu, MessageSquare, Radio, ScrollText, Search, ShieldCheck, Timer, Users, X, Zap,
} from 'lucide-react';
import { api, getToken, setToken, type User } from './api';
import { DEMO, promptInstall, resetDemo } from './demo';
import { syncPolicyFromApi, agentClient } from './agent';
import { can, landingPage, type Capability } from './roles';
import { Avatar, Spinner } from './ui';
import { AppCtx } from './ctx';
import ApplicationModal, { type ApplicationDraft } from './ApplicationModal';
import BreakOverlay from './BreakOverlay';
import HeaderActions from './HeaderActions';
import Login from './pages/Login';
import MyDesk from './pages/MyDesk';
import DeskBrowser from './pages/DeskBrowser';
import Overview from './pages/Overview';
import Employees from './pages/Employees';
import Clients from './pages/Clients';
import ClientDocuments from './pages/ClientDocuments';
import Chat from './pages/Chat';
import JobSearch from './pages/JobSearch';
import Live from './pages/Live';
import Policies from './pages/Policies';
import Devices from './pages/Devices';
import Reports from './pages/Reports';
import Audit from './pages/Audit';

type PageKey =
  | 'mydesk' | 'browser' | 'overview' | 'employees' | 'clients' | 'documents'
  | 'chat' | 'jobs' | 'live' | 'policies' | 'devices' | 'reports' | 'audit';

type NavEntry = { key: PageKey; label: string; icon: React.ElementType; cap?: Capability };

const NAV_GROUPS: { label: string; items: NavEntry[] }[] = [
  {
    label: 'Workspace',
    items: [
      { key: 'mydesk', label: 'My desk', icon: Timer },
      { key: 'chat', label: 'Desk chat', icon: MessageSquare },
      { key: 'jobs', label: 'Job search', icon: Search },
      { key: 'browser', label: 'Desk browser', icon: Globe },
    ],
  },
  {
    label: 'Desk',
    items: [
      { key: 'overview', label: 'Overview', icon: LayoutDashboard, cap: 'viewOverview' },
      { key: 'employees', label: 'Team', icon: Users, cap: 'manageTeam' },
      { key: 'live', label: 'Live desk', icon: Radio, cap: 'viewLive' },
      { key: 'reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    label: 'Client details',
    items: [
      { key: 'clients', label: 'Clients', icon: Briefcase },
      { key: 'documents', label: 'Documents', icon: FolderOpen },
    ],
  },
  {
    label: 'Governance',
    items: [
      { key: 'policies', label: 'Browsing policy', icon: ShieldCheck, cap: 'editPolicy' },
      { key: 'devices', label: 'Devices', icon: Laptop, cap: 'manageDevices' },
      { key: 'audit', label: 'Audit log', icon: ScrollText, cap: 'viewAudit' },
    ],
  },
];

const PAGE_CAP = Object.fromEntries(
  NAV_GROUPS.flatMap((group) => group.items)
    .filter((item) => item.cap)
    .map((item) => [item.key, item.cap]),
) as Partial<Record<PageKey, Capability>>;

export default function App() {
  const [user, setUser] = React.useState<User | null>(null);
  const [booting, setBooting] = React.useState(true);
  const [page, setPage] = React.useState<PageKey>('mydesk');
  const [browserUrl, setBrowserUrl] = React.useState('https://www.linkedin.com/jobs/');
  const [tick, setTick] = React.useState(0);
  const [q, setQ] = React.useState('');
  const [live, setLive] = React.useState(false);
  const [installable, setInstallable] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [applicationOpen, setApplicationOpen] = React.useState(false);
  const [applicationDraft, setApplicationDraft] = React.useState<ApplicationDraft | null>(null);

  const load = React.useCallback(() => {
    if (!getToken()) { setBooting(false); return; }
    api<{ user: User }>('/api/me')
      .then((r) => setUser(r.user))
      .catch(() => setToken(null))
      .finally(() => setBooting(false));
  }, []);

  React.useEffect(load, [load]);

  React.useEffect(() => {
    const onInstall = () => setInstallable(true);
    window.addEventListener('tnsi:installable', onInstall);
    return () => window.removeEventListener('tnsi:installable', onInstall);
  }, []);

  React.useEffect(() => {
    const onLogout = () => { setUser(null); setPage('mydesk'); };
    window.addEventListener('tnsicompass:logout', onLogout);
    return () => window.removeEventListener('tnsicompass:logout', onLogout);
  }, []);

  // Owners and managers land on the desk overview; the specialist roles start
  // on their own desk. Identity is best-effort when the desktop agent is absent.
  React.useEffect(() => {
    if (!user) return;
    setPage(landingPage(user.role));
    setMenuOpen(false);
    setQ('');
    agentClient.identify(user).catch(() => { /* identity is best-effort */ });
  }, [user?.id]);

  // A role change must never leave a specialist on a page they cannot open.
  React.useEffect(() => {
    if (!user) return;
    const capability = PAGE_CAP[page];
    if (capability && !can(user.role, capability)) setPage(landingPage(user.role));
  }, [user?.role, page]);

  // Keep the on-device browsing policy in step with the console.
  React.useEffect(() => {
    if (!user) return;
    const sync = () => { syncPolicyFromApi().catch(() => { /* best-effort */ }); };
    sync();
    const timer = setInterval(sync, 30_000);
    window.addEventListener('focus', sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', sync);
    };
  }, [user, tick]);

  // Live updates: the server pushes a refresh whenever devices sync.
  React.useEffect(() => {
    if (!user) return;
    if (DEMO) { setLive(true); return; }
    const token = getToken();
    const es = new EventSource(`/api/stream?token=${encodeURIComponent(token || '')}`);
    es.addEventListener('ready', () => setLive(true));
    es.onopen = () => setLive(true);
    es.addEventListener('refresh', () => setTick((t) => t + 1));
    es.onerror = () => setLive(false);
    return () => es.close();
  }, [user]);

  if (booting) {
    return (
      <div className="boot">
        <div className="boot-mark"><Compass size={26} /></div>
        <Spinner />
      </div>
    );
  }

  if (!user) return <Login onDone={(u) => { setUser(u); setTick((t) => t + 1); }} />;

  const groups = NAV_GROUPS
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.cap || can(user.role, item.cap)),
    }))
    .filter((group) => group.items.length > 0);

  const signOut = () => {
    setToken(null);
    setUser(null);
    setMenuOpen(false);
  };

  const go = (next: PageKey) => {
    if (!user) return;
    const capability = PAGE_CAP[next];
    if (capability && !can(user.role, capability)) return;
    setPage(next);
    setMenuOpen(false);
  };

  const fileApplication = (draft?: ApplicationDraft) => {
    setApplicationDraft(draft ?? null);
    setApplicationOpen(true);
  };

  return (
    <AppCtx.Provider value={{ tick, user }}>
      <div className="shell">
        {menuOpen && <button className="nav-scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
        <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
          <div className="brand">
            <span className="brand-mark"><Compass size={18} /></span>
            <div>
              <strong>TNSI Compass</strong>
              <span className="brand-sub">Placement operations</span>
            </div>
            <button className="icon-btn mobile-close" onClick={() => setMenuOpen(false)} title="Close navigation"><X size={17} /></button>
          </div>

          <nav className="nav">
            {groups.map((group) => (
              <div className="nav-group" key={group.label}>
                <span className="nav-label">{group.label}</span>
                {group.items.map((item) => (
                  <button
                    key={item.key}
                    className={`nav-item ${page === item.key ? 'active' : ''}`}
                    onClick={() => go(item.key)}
                  >
                    <item.icon size={16} />
                    <span>{item.label}</span>
                    {item.key === 'live' && live && <i className="live-dot" />}
                  </button>
                ))}
              </div>
            ))}
          </nav>

          <div className="sidebar-note">
            <div className="sidebar-note-head"><ShieldCheck size={15} /> Transparent by design</div>
            <p>Only work-session activity and browsing-policy decisions are recorded. No keystrokes, screenshots, passwords or page contents are ever captured.</p>
            {DEMO && (
              <div className="demo-tools">
                {installable && <button className="link-btn" onClick={promptInstall}>Install demo app</button>}
                <button className="link-btn" onClick={resetDemo}>Reset demo data</button>
              </div>
            )}
          </div>

          <div className="profile">
            <Avatar name={user.name} color={user.color} size={34} />
            <div className="profile-meta">
              <strong>{user.name}</strong>
              <span>{user.role}</span>
            </div>
            <button className="icon-btn" onClick={signOut} title="Sign out"><LogOut size={16} /></button>
          </div>
        </aside>

        <main className="main">
          <header className="topbar">
            <button className="icon-btn mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={18} /></button>
            <div className="mobile-brand">
              <span className="brand-mark"><Compass size={16} /></span> TNSI Compass
            </div>
            {can(user.role, 'manageTeam') ? (
              <label className="search">
                <Search size={15} />
                <input
                  placeholder="Search consultants, clients, boards…"
                  value={q}
                  onChange={(e) => { setQ(e.target.value); if (e.target.value) setPage('employees'); }}
                />
              </label>
            ) : (
              <span className="topbar-role">{user.role}</span>
            )}
            <div className="topbar-right">
              <HeaderActions onFile={() => fileApplication()} />
              <span className={`sync ${live ? 'on' : ''}`}>
                <Zap size={13} /> {live ? 'Live sync' : 'Reconnecting…'}
              </span>
              <span className="date-chip">
                <Clock3 size={13} />
                {new Date().toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}
              </span>
            </div>
          </header>

          <div className={`content ${page === 'browser' ? 'content-flush' : ''}`}>
            {page === 'mydesk' && (
              <MyDesk
                onOpenBrowser={(url) => { setBrowserUrl(url); go('browser'); }}
                onLogApplication={fileApplication}
                onOpenPage={(next) => go(next)}
              />
            )}
            {page === 'browser' && <DeskBrowser initialUrl={browserUrl} onClose={() => setPage('mydesk')} />}
            {page === 'chat' && <Chat />}
            {page === 'jobs' && <JobSearch onOpenDesk={() => setPage('mydesk')} />}
            {page === 'overview' && <Overview onOpenEmployee={() => go('employees')} goLive={() => go('live')} />}
            {page === 'employees' && <Employees query={q} setQuery={setQ} />}
            {page === 'clients' && <Clients />}
            {page === 'documents' && <ClientDocuments />}
            {page === 'live' && <Live />}
            {page === 'policies' && <Policies />}
            {page === 'devices' && <Devices />}
            {page === 'reports' && <Reports />}
            {page === 'audit' && <Audit />}
          </div>
        </main>
      </div>

      <ApplicationModal
        open={applicationOpen}
        draft={applicationDraft}
        onClose={() => setApplicationOpen(false)}
        onFiled={() => setTick((t) => t + 1)}
      />

      <BreakOverlay />
    </AppCtx.Provider>
  );
}
