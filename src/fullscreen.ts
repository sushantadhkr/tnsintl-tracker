/* Full-screen break mode is a renderer concern. Browsers only allow the
 * request from a user gesture, so callers invoke this before awaiting the
 * agent. If full screen is unavailable the overlay still covers the window. */

export function enterBreakFullscreen() {
  if (typeof document === 'undefined' || document.fullscreenElement) return;
  const element = document.documentElement;
  if (element.requestFullscreen) {
    void element.requestFullscreen().catch(() => { /* windowed overlay is enough */ });
  }
}

export function leaveBreakFullscreen() {
  if (typeof document === 'undefined' || !document.fullscreenElement) return;
  if (document.exitFullscreen) {
    void document.exitFullscreen().catch(() => { /* overlay still closes */ });
  }
}