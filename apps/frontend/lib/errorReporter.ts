import { API_BASE_URL, getAccessToken } from './api';

/**
 * Sends browser crashes to the admin "Xatolar" page. Plain fetch, not the
 * axios client: a failing report must never trigger the token-refresh logic
 * or report itself.
 */
const sent = new Set<string>();
const MAX_PER_PAGE = 10;

/** Noise no one can act on: browser quirks, extensions, other sites' scripts. */
const IGNORED = [/ResizeObserver loop/i, /^Script error\.?$/i, /chrome-extension:|moz-extension:|safari-extension:/i, /AbortError|aborted/i];

export function reportError(error: unknown, location?: string) {
  if (typeof window === 'undefined') return;
  const err = error instanceof Error ? error : new Error(typeof error === 'string' ? error : JSON.stringify(error ?? 'Unknown'));
  const message = err.message || String(error);
  const stack = err.stack ?? '';
  if (IGNORED.some((re) => re.test(message) || re.test(stack))) return;
  const key = `${message}|${location ?? ''}`;
  if (sent.has(key) || sent.size >= MAX_PER_PAGE) return;
  sent.add(key);

  const token = getAccessToken();
  void fetch(`${API_BASE_URL}/client-errors`, {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({
      source: 'WEB',
      platform: 'web',
      message: message.slice(0, 2000),
      stack: stack.slice(0, 8000) || null,
      location: (location ?? window.location.pathname).slice(0, 500),
    }),
  }).catch(() => { /* offline: nothing to do */ });
}

let installed = false;

/** Catches errors no component handled. Called once from the root layout. */
export function installErrorReporter() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (event) => reportError(event.error ?? event.message));
  window.addEventListener('unhandledrejection', (event) => reportError(event.reason));
}
