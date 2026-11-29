import React from 'react';
import { ArrowRight, Ban, Check, Globe2, Plus, Save, ShieldCheck, ShieldOff, X } from 'lucide-react';
import { api, del, patch, post, type Policy } from '../api';
import { useApp } from '../ctx';
import { can } from '../roles';
import { Card, Spinner } from '../ui';

export default function Policies() {
  const { user } = useApp();
  const [policies, setPolicies] = React.useState<Policy[] | null>(null);
  const [org, setOrg] = React.useState<any>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [draft, setDraft] = React.useState('');

  const load = React.useCallback(() => {
    api<{ policies: Policy[] }>('/api/policies')
      .then((res) => setPolicies(res.policies))
      .catch(() => setPolicies([]));
    api<{ org: any }>('/api/bootstrap').then((r) => setOrg(r.org)).catch(() => setOrg(null));
  }, []);
  React.useEffect(load, [load]);

  if (!policies || !org) return <div className="page-loading"><Spinner /></div>;

  const canEdit = can(user.role, 'editPolicy');
  const block = policies.filter((policy) => policy.kind === 'block');

  const add = async () => {
    if (!draft.trim()) return;
    setError(null);
    try {
      await post('/api/policies', { kind: 'block', domain: draft });
      setDraft('');
      load();
    } catch (e: any) { setError(e.message); }
  };

  const remove = async (id: number) => {
    await del(`/api/policies/${id}`);
    load();
  };

  const saveSchedule = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await patch('/api/org/schedule', {
        start: form.get('start'), end: form.get('end'), graceMinutes: Number(form.get('grace')),
      });
      load();
    } finally { setBusy(false); }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Browsing policy</h1>
          <p className="muted">Everything opens by default. Only domains on the block list are stopped.</p>
        </div>
        <span className="pill pill-ok"><i className="dot" /> block list · synced to devices</span>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="grid-2 policy-top">
        <Card title="How enforcement works" subtitle="One list, enforced on every request.">
          <div className="policy-lock">
            <span className="policy-lock-ico"><ShieldCheck size={22} /></span>
            <div>
              <strong>Everything is allowed unless it is blocked.</strong>
              <p>The embedded browser checks each navigation against the block list before the page loads. Domains not on the list open normally; a match stops with a short reason and an audit entry.</p>
            </div>
          </div>
          <div className="policy-steps">
            <div className="policy-step"><span>1</span><strong>Request</strong><small>Consultant opens a board or ATS link</small></div>
            <ArrowRight size={14} className="policy-arrow" />
            <div className="policy-step"><span>2</span><strong>Check</strong><small>The host and every parent domain are compared</small></div>
            <ArrowRight size={14} className="policy-arrow" />
            <div className="policy-step"><span>3</span><strong>Decide</strong><small>Open normally, or stop and record the attempt</small></div>
          </div>
          <div className="policy-counts">
            <span><Globe2 size={13} /> everything else open</span>
            <span><Ban size={13} /> {block.length} blocked</span>
            <span><ShieldCheck size={13} /> enforced on device</span>
          </div>
          <p className="fineprint">Block rules also apply to subdomains, redirects and popups. A page that fails the check stops with a short reason and an audit entry.</p>
        </Card>

        <Card title="Working schedule" subtitle="Used to calculate lateness and expected desk hours">
          <form className="form" onSubmit={saveSchedule}>
            <div className="form-grid three">
              <label className="field"><span>Desk start</span>
                <input name="start" defaultValue={org.schedule.start} pattern="\d{2}:\d{2}" required disabled={!canEdit} />
              </label>
              <label className="field"><span>Desk end</span>
                <input name="end" defaultValue={org.schedule.end} pattern="\d{2}:\d{2}" required disabled={!canEdit} />
              </label>
              <label className="field"><span>Grace period (min)</span>
                <input name="grace" type="number" min={0} max={120} defaultValue={org.schedule.graceMinutes} disabled={!canEdit} />
              </label>
            </div>
            <div className="schedule-note">
              <span className="muted small">
                Arrivals after {org.schedule.start} + {org.schedule.graceMinutes}m are flagged late. Lateness is evaluated once, at clock-in.
              </span>
              {canEdit && <button className="btn primary" disabled={busy}><Save size={15} /> Save schedule</button>}
            </div>
          </form>
        </Card>
      </div>

      <DomainList
        title="Blocked domains"
        hint="Any domain here — and its subdomains — is stopped before the page loads. Everything else stays open."
        items={block}
        canEdit={canEdit}
        draft={draft}
        onDraft={setDraft}
        onAdd={add}
        onRemove={remove}
      />
    </>
  );
}

function DomainList({
  title, hint, items, canEdit, draft, onDraft, onAdd, onRemove,
}: {
  title: string; hint: string; items: Policy[]; canEdit: boolean;
  draft: string; onDraft: (value: string) => void; onAdd: () => void; onRemove: (id: number) => void;
}) {
  return (
    <Card title={<span className="row gap8"><ShieldOff size={15} /> {title}</span>} subtitle={hint} action={<span className="pill pill-red tiny">{items.length} domains</span>}>
      {canEdit && (
        <div className="add-domain">
          <input
            placeholder="tiktok.com"
            value={draft}
            onChange={(event) => onDraft(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && (event.preventDefault(), onAdd())}
          />
          <button className="btn ghost" onClick={onAdd}><Plus size={14} /> Add</button>
        </div>
      )}
      <div className="chips">
        {items.map((policy) => (
          <span className="chip red" key={policy.id}>
            {policy.domain}
            {canEdit && <button onClick={() => onRemove(policy.id)} title="Remove"><X size={12} /></button>}
          </span>
        ))}
        {items.length === 0 && <p className="muted small">No blocked domains. Every site is open.</p>}
      </div>
      {items.length > 0 && canEdit && <p className="fineprint"><Check size={11} /> Changes are pushed to enrolled devices within 30 seconds.</p>}
    </Card>
  );
}