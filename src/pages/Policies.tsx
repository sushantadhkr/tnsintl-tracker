import React from 'react';
import { ArrowRight, Ban, Check, Globe2, LockKeyhole, Plus, Save, ShieldCheck, ShieldOff, X } from 'lucide-react';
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
  const [draft, setDraft] = React.useState<Record<'allow' | 'block', string>>({ allow: '', block: '' });

  const load = React.useCallback(() => {
    api<{ policies: Policy[] }>('/api/policies')
      .then((res) => setPolicies(res.policies))
      .catch(() => setPolicies([]));
    api<{ org: any }>('/api/bootstrap').then((r) => setOrg(r.org)).catch(() => setOrg(null));
  }, []);
  React.useEffect(load, [load]);

  if (!policies || !org) return <div className="page-loading"><Spinner /></div>;

  const canEdit = can(user.role, 'editPolicy');
  const allow = policies.filter((policy) => policy.kind === 'allow');
  const block = policies.filter((policy) => policy.kind === 'block');

  const add = async (kind: 'allow' | 'block') => {
    if (!draft[kind].trim()) return;
    setError(null);
    try {
      await post('/api/policies', { kind, domain: draft[kind] });
      setDraft({ ...draft, [kind]: '' });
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
          <p className="muted">A default-deny job-board browser. Allow the domains the desk needs; everything else stays closed.</p>
        </div>
        <span className="pill pill-ok"><i className="dot" /> default deny · synced to devices</span>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="grid-2 policy-top">
        <Card title="How enforcement works" subtitle="No mode switch. The policy is allowlist-only by design.">
          <div className="policy-lock">
            <span className="policy-lock-ico"><ShieldCheck size={22} /></span>
            <div>
              <strong>Every request starts blocked.</strong>
              <p>The embedded browser checks each navigation against this allowlist before the page loads. If a domain is not listed — or matches the block list — the request stops with a short reason and an audit entry.</p>
            </div>
          </div>
          <div className="policy-steps">
            <div className="policy-step"><span>1</span><strong>Request</strong><small>Consultant opens a board or ATS link</small></div>
            <ArrowRight size={14} className="policy-arrow" />
            <div className="policy-step"><span>2</span><strong>Match</strong><small>Allowlist first, blocked domains always win</small></div>
            <ArrowRight size={14} className="policy-arrow" />
            <div className="policy-step"><span>3</span><strong>Decide</strong><small>Allow, or block and record the attempt</small></div>
          </div>
          <div className="policy-counts">
            <span><Globe2 size={13} /> {allow.length} allowed</span>
            <span><Ban size={13} /> {block.length} blocked</span>
            <span><LockKeyhole size={13} /> everything else denied</span>
          </div>
          <p className="fineprint">Sub-resources, redirects and popups pass through the same filter. That is why the allowlist — not a one-off URL check — is the control plane.</p>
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

      <div className="grid-2">
        <DomainList
          title="Allowed domains" tone="green" icon={<Globe2 size={15} />}
          hint="Only these domains, and their subdomains, can open during a shift."
          items={allow} placeholder="linkedin.com" draft={draft.allow} canEdit={canEdit}
          onDraft={(value) => setDraft({ ...draft, allow: value })} onAdd={() => add('allow')} onRemove={remove}
        />
        <DomainList
          title="Blocked domains" tone="red" icon={<ShieldOff size={15} />}
          hint="Blocked domains are denied even if a broader allow rule would match."
          items={block} placeholder="tiktok.com" draft={draft.block} canEdit={canEdit}
          onDraft={(value) => setDraft({ ...draft, block: value })} onAdd={() => add('block')} onRemove={remove}
        />
      </div>
    </>
  );
}

function DomainList({
  title, hint, items, tone, icon, placeholder, draft, canEdit, onDraft, onAdd, onRemove,
}: {
  title: string; hint: string; items: Policy[]; tone: 'green' | 'red'; icon: React.ReactNode;
  placeholder: string; draft: string; canEdit: boolean;
  onDraft: (value: string) => void; onAdd: () => void; onRemove: (id: number) => void;
}) {
  return (
    <Card title={<span className="row gap8">{icon} {title}</span>} subtitle={hint} action={<span className={`pill pill-${tone} tiny`}>{items.length} domains</span>}>
      {canEdit && (
        <div className="add-domain">
          <input
            placeholder={placeholder}
            value={draft}
            onChange={(event) => onDraft(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && (event.preventDefault(), onAdd())}
          />
          <button className="btn ghost" onClick={onAdd}><Plus size={14} /> Add</button>
        </div>
      )}
      <div className="chips">
        {items.map((policy) => (
          <span className={`chip ${tone}`} key={policy.id}>
            {policy.domain}
            {canEdit && <button onClick={() => onRemove(policy.id)} title="Remove"><X size={12} /></button>}
          </span>
        ))}
        {items.length === 0 && <p className="muted small">No domains yet.</p>}
      </div>
      {items.length > 0 && canEdit && <p className="fineprint"><Check size={11} /> Changes are pushed to enrolled devices within 30 seconds.</p>}
    </Card>
  );
}
