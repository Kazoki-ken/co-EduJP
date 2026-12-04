import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { apiBaseUrl, currentAccessToken } from './api';

/**
 * Sends app crashes to the admin "Xatolar" page. Plain fetch, not `api()`:
 * a failing report must not trigger a token refresh or report itself.
 */
const sent = new Set<string>();
const MAX_PER_SESSION = 10;
const APP_VERSION = Constants.expoConfig?.version ?? null;

/** `always`: keep network failures too (the voice call reports its failed uploads). */
export function reportAppError(error: unknown, location?: string, always = false) {
  const base = apiBaseUrl();
  if (!base) return;
  const err = error instanceof Error ? error : new Error(typeof error === 'string' ? error : 'Unknown error');
  const message = err.message || 'Unknown error';
  if (!always && /AbortError|aborted|Network request failed/i.test(message)) return;
  const key = `${message}|${location ?? ''}`;
  if (sent.has(key) || sent.size >= MAX_PER_SESSION) return;
  sent.add(key);
  const token = currentAccessToken();
  void fetch(`${base}/client-errors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({
      source: 'APP',
      platform: Platform.OS,
      message: message.slice(0, 2000),
      stack: err.stack?.slice(0, 8000) ?? null,
      location: location?.slice(0, 500) ?? null,
      appVersion: APP_VERSION,
    }),
  }).catch(() => { /* offline */ });
}

type GlobalHandler = (error: unknown, isFatal?: boolean) => void;
let installed = false;

/** Wraps React Native's global handler so uncaught JS errors are reported too. */
export function installAppErrorReporter() {
  if (installed) return;
  installed = true;
  const utils = (globalThis as { ErrorUtils?: { getGlobalHandler(): GlobalHandler; setGlobalHandler(handler: GlobalHandler): void } }).ErrorUtils;
  if (!utils) return;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    reportAppError(error, isFatal ? 'fatal' : 'uncaught');
    previous(error, isFatal);
  });
}
