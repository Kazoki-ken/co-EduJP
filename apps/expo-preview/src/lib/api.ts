import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');
const REFRESH_KEY = 'vocabjp.refresh-token';
const REQUEST_TIMEOUT_MS = 20_000;

let accessToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;
let webRefreshToken: string | null = null;
let authGeneration = 0;
let storageWrites: Promise<void> = Promise.resolve();
const sessionListeners = new Set<(message: string) => void>();
export function onSessionEnded(listener: (message: string) => void): () => void {
  sessionListeners.add(listener);
  return () => { sessionListeners.delete(listener); };
}
function queueStorage(write: () => Promise<void>): Promise<void> {
  const next = storageWrites.catch(() => {}).then(write); storageWrites = next; return next;
}
async function endSession(message: string, generation: number) {
  if (generation !== authGeneration) return;
  const clearing = clearTokens();
  const endedGeneration = authGeneration;
  await clearing;
  if (endedGeneration !== authGeneration) return;
  for (const listener of sessionListeners) listener(message);
}

async function setRefreshToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    webRefreshToken = token;
    try { sessionStorage.setItem(REFRESH_KEY, token); } catch { /* Private browsing may block storage. */ }
    return;
  }
  await SecureStore.setItemAsync(REFRESH_KEY, token);
}

async function deleteRefreshToken(): Promise<void> {
  if (Platform.OS === 'web') {
    webRefreshToken = null;
    try { sessionStorage.removeItem(REFRESH_KEY); } catch { /* Private browsing may block storage. */ }
    return;
  }
  await SecureStore.deleteItemAsync(REFRESH_KEY);
}

async function getRefreshToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try { return sessionStorage.getItem(REFRESH_KEY) ?? webRefreshToken; } catch { return webRefreshToken; }
  }
  return SecureStore.getItemAsync(REFRESH_KEY);
}

export class ApiError extends Error {
  constructor(message: string, public readonly status: number, public readonly code?: string) {
    super(message);
    this.name = 'ApiError';
  }
}

function endpoint(path: string): string {
  if (!API_URL) throw new ApiError('API manzili sozlanmagan. EXPO_PUBLIC_API_URL ni kiriting.', 0);
  return `${API_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

async function parseResponse<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null) as (T & { error?: string; code?: string }) | null;
  if (!response.ok) {
    throw new ApiError(body?.error || `Server xatosi (${response.status})`, response.status, body?.code);
  }
  return body as T;
}

type ApiRequestInit = RequestInit & { timeoutMs?: number };
async function rawRequest<T>(path: string, init: ApiRequestInit = {}, token?: string | null): Promise<T> {
  const controller = new AbortController();
  const { timeoutMs = REQUEST_TIMEOUT_MS, signal: callerSignal, ...requestInit } = init;
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  // A screen that leaves (or starts a newer search) can still cancel the
  // request: its signal aborts ours, alongside the timeout.
  const cancel = () => controller.abort();
  if (callerSignal?.aborted) cancel();
  else callerSignal?.addEventListener('abort', cancel);
  try {
    const response = await fetch(endpoint(path), {
      // Native apps send tokens themselves. iOS otherwise keeps the web refresh
      // cookie from older responses and sends it along with a newer token.
      ...(Platform.OS === 'web' ? {} : { credentials: 'omit' as const }),
      ...requestInit,
      signal: controller.signal,
      headers: {
        ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        'x-timezone-offset': String(new Date().getTimezoneOffset()),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
    return await parseResponse<T>(response);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    // Cancelled on purpose: pass the AbortError through so the caller can ignore it.
    if (callerSignal?.aborted) throw error;
    // The original error rides along, so crash reports say what really failed.
    throw Object.assign(new ApiError('Serverga ulanib bo‘lmadi. Internet aloqasini tekshiring.', 0), { cause: error });
  } finally {
    clearTimeout(timeout);
    callerSignal?.removeEventListener('abort', cancel);
  }
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export async function saveTokens(tokens: AuthTokens): Promise<void> {
  const generation = ++authGeneration;
  accessToken = tokens.accessToken;
  try { await queueStorage(() => setRefreshToken(tokens.refreshToken)); }
  catch (error) { if (generation === authGeneration) { await clearTokens().catch(() => {}); } throw error; }
}

export async function clearTokens(): Promise<void> {
  authGeneration++;
  accessToken = null;
  await queueStorage(deleteRefreshToken);
}

export async function storedRefreshToken(): Promise<string | null> {
  await storageWrites.catch(() => {});
  return getRefreshToken();
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    const generation = authGeneration;
    const refreshToken = await storedRefreshToken();
    if (!refreshToken) return null;
    try {
      const tokens = await rawRequest<AuthTokens>('/auth/refresh', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
      if (generation !== authGeneration) return accessToken;
      await saveTokens(tokens);
      return tokens.accessToken;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) await endSession(error.message, generation);
      throw error;
    }
  })().finally(() => { refreshInFlight = null; });
  return refreshInFlight;
}

export async function api<T>(path: string, init: ApiRequestInit = {}, authenticated = true): Promise<T> {
  if (authenticated && !accessToken) await refreshAccessToken();
  const generation = authGeneration;
  try {
    return await rawRequest<T>(path, init, authenticated ? accessToken : null);
  } catch (error) {
    if (authenticated && error instanceof ApiError && error.status === 401) {
      if (generation !== authGeneration) throw error;
      if (error.code === 'SESSION_REPLACED' || error.code === 'SESSION_ENDED') { await endSession(error.message, generation); throw error; }
      const token = await refreshAccessToken();
      if (token) return rawRequest<T>(path, init, token);
    }
    throw error;
  }
}

export function jsonBody(value: unknown): RequestInit {
  return { method: 'POST', body: JSON.stringify(value) };
}

export function apiBaseUrl(): string { return API_URL; }

/** The in-memory access token, without refreshing it (for crash reports). */
export function currentAccessToken(): string | null { return accessToken; }

export async function authorizedToken(): Promise<string | null> {
  return accessToken ?? refreshAccessToken();
}

/** The current access token if it stays valid for another minute, else a refreshed one. */
export async function freshAccessToken(): Promise<string | null> {
  if (accessToken) {
    try {
      const payload = JSON.parse(atob(accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: number };
      if (payload.exp && payload.exp * 1000 - Date.now() > 60_000) return accessToken;
    } catch { /* An unreadable token is simply refreshed. */ }
  }
  return refreshAccessToken();
}
