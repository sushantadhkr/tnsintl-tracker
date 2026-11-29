import React from 'react';
import { Compass, Maximize2, Play, ShieldCheck } from 'lucide-react';
import { agentClient, useAgent } from './agent';
import { useApp } from './ctx';

function elapsedLabel(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

function friendlyError(error: unknown) {
  return String((error as any)?.message || error || 'Could not end the break')
    .replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, '');
}

export default function BreakOverlay() {
  const { user } = useApp();
  const { data, refresh } = useAgent();
  const [now, setNow] = React.useState(Date.now());
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fullscreen, setFullscreen] = React.useState(Boolean(document.fullscreenElement));
  const active = Boolean(data?.onBreak && data?.breakStartedAt);
  const startedAt = data?.breakStartedAt ?? null;

  React.useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  React.useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active]);

  React.useEffect(() => {
    if (!active) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [active]);

  React.useEffect(() => {
    if (!active) return;
    const previous = document.title;
    document.title = 'On break · TNSI Compass';
    return () => { document.title = previous; };
  }, [active]);

  const end = React.useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await agentClient.endBreak();
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen().catch(() => { /* app window still shows */ });
      }
      refresh();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }, [busy, refresh]);

  React.useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault();
        void end();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, busy, end]);

  const openFullscreen = () => {
    if (document.fullscreenElement) return;
    const element = document.documentElement;
    if (element.requestFullscreen) {
      void element.requestFullscreen().catch(() => { /* windowed overlay is enough */ });
    }
  };

  if (!active || !startedAt) return null;

  const firstName = String(user?.name || '').trim().split(/\s+/)[0];
  const elapsed = Math.max(0, now - startedAt);
  const startLabel = new Date(startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  return (
    <div className="break-overlay" role="dialog" aria-modal="true" aria-labelledby="break-title">
      <div className="break-aurora break-aurora-a" aria-hidden="true" />
      <div className="break-aurora break-aurora-b" aria-hidden="true" />
      <div className="break-aurora break-aurora-c" aria-hidden="true" />
      <div className="break-grid" aria-hidden="true" />
      <div className="break-vignette" aria-hidden="true" />

      <header className="break-topbar">
        <span className="break-brand"><Compass size={15} /> TNSI Compass</span>
        <span className="break-mode"><i className="dot" /> break mode</span>
      </header>

      <main className="break-stage">
        <div className="break-kicker">Desk covered{firstName ? ` · ${firstName}` : ''}</div>
        <div className="break-clock-wrap">
          <span className="break-orbit" aria-hidden="true" />
          <div className="break-time num" role="timer" aria-label={`Break time ${elapsedLabel(elapsed)}`}>
            {elapsedLabel(elapsed)}
          </div>
          <span className="break-clock-label">break time</span>
        </div>
        <h1 id="break-title">Step away. We&apos;ll keep the desk warm.</h1>
        <p className="break-copy">
          Your break is recorded automatically and the timer keeps running while you are away.
        </p>
        <div className="break-actions">
          <button className="btn break-resume" disabled={busy} onClick={() => void end()}>
            <Play size={15} /> {busy ? 'Resuming…' : 'Resume work'}
          </button>
          {!fullscreen && (
            <button className="btn break-fullscreen" onClick={openFullscreen}>
              <Maximize2 size={15} /> Full screen
            </button>
          )}
        </div>
        {error && <p className="break-error" role="alert">{error}</p>}
      </main>

      <footer className="break-foot">
        <span><ShieldCheck size={12} /> Break time is recorded automatically</span>
        <span>Started at {startLabel}</span>
      </footer>
    </div>
  );
}