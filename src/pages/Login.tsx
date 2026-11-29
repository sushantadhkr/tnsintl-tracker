import React from 'react';
import { ArrowRight, Compass, Laptop, ShieldCheck, UserRound } from 'lucide-react';
import { api, setToken, type User } from '../api';
import { DEMO } from '../demo';
import { isDesktop } from '../agent';
import { Spinner } from '../ui';

const ACCOUNTS = [
  { email: 'aashika@tnsintl.com', label: 'Aashika · Super Admin' },
  { email: 'suman@tnsintl.com', label: 'Suman · Manager' },
  { email: 'sabina@tnsintl.com', label: 'Sabina · Resume Manager' },
  { email: 'rojina@tnsintl.com', label: 'Rojina · Quality Assurance' },
  { email: 'nabin@tnsintl.com', label: 'Nabin · Data Analyst' },
];

export default function Login({ onDone }: { onDone: (u: User) => void }) {
  const [email, setEmail] = React.useState('aashika@tnsintl.com');
  const [password, setPassword] = React.useState('demo1234');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const signIn = async (nextEmail: string, nextPassword: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: nextEmail, password: nextPassword }),
      });
      setToken(res.token);
      onDone(res.user);
    } catch (err: any) {
      setError(err.message || 'Could not sign in');
      setBusy(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    signIn(email, password);
  };

  return (
    <div className="login">
      <div className="login-art">
        <div className="login-brand">
          <span className="brand-mark"><Compass size={18} /></span>
          <strong>TNSI Compass</strong>
        </div>
        <h1>Every placement,<br /><em>in view.</em></h1>
        <p className="login-lede">
          The placement desk for The Next Step International: consultant shifts,
          applications filed for every job seeker, SLA turnaround, interviews and
          job-board browsing in one calm workspace.
        </p>
        <ul className="login-points">
          <li><Laptop size={16} /> Desktop agent logs approved job-board work as it happens</li>
          <li><ShieldCheck size={16} /> Job-board-only browsing, enforced on the device</li>
          <li><UserRound size={16} /> Five focused roles, from the desk to QA and job-market analysis</li>
        </ul>
        <div className="login-foot">Prototype build · The Next Step International · Kathmandu → Canada · Australia · UK · UAE</div>
      </div>

      <div className="login-panel">
        <form className="login-form" onSubmit={submit}>
          <h2>Sign in to the desk</h2>
          <p className="muted">Use a demo account below to explore the workspace.</p>

          <label className="field">
            <span>Work email</span>
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="username" />
          </label>
          <label className="field">
            <span>Password</span>
            <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="current-password" />
          </label>

          {error && <div className="alert error">{error}</div>}

          <button className="btn primary block" disabled={busy}>
            {busy ? <Spinner /> : <>Sign in <ArrowRight size={16} /></>}
          </button>

          <div className="demo-accounts">
            <span className="muted small">Quick switch</span>
            {ACCOUNTS.map((d) => (
              <button
                type="button"
                key={d.email}
                disabled={busy}
                onClick={() => { setEmail(d.email); setPassword('demo1234'); signIn(d.email, 'demo1234'); }}
              >
                {d.label}
              </button>
            ))}
          </div>
          <p className="fineprint">
            Password for every demo account is <code>demo1234</code>.
            {DEMO && (
              <>
                {' '}Demo data only — no app server.{' '}
                {isDesktop
                  ? 'The desktop agent keeps your check-ins and browsing events on this device.'
                  : 'Everything you change stays in this browser.'}
              </>
            )}
          </p>
        </form>
      </div>
    </div>
  );
}