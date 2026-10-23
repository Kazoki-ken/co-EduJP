import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'edujp.search-history';
export const SEARCH_QUERY_MAX_LENGTH = 120;
const HISTORY_LIMIT = 5;
const storageOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
let operations: Promise<unknown> = Promise.resolve();

function serialize<T>(action: () => Promise<T>): Promise<T> {
  const next = operations.then(action);
  operations = next.catch(() => {});
  return next;
}

function normalizeQuery(query: string): string {
  return query.trim().slice(0, SEARCH_QUERY_MAX_LENGTH);
}

function sanitize(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const query = normalizeQuery(item);
    const identity = query.toLowerCase();
    if (!query || seen.has(identity)) continue;
    seen.add(identity);
    result.push(query);
    if (result.length === HISTORY_LIMIT) break;
  }
  return result;
}

async function read(): Promise<string[]> {
  const stored = Platform.OS === 'web' ? localStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY, storageOptions);
  if (!stored) return [];
  try { return sanitize(JSON.parse(stored)); }
  catch { return []; }
}

export function getSearchHistory(): Promise<string[]> {
  return serialize(read);
}

export function rememberSearch(query: string): Promise<string[]> {
  return serialize(async () => {
    const term = normalizeQuery(query);
    const current = await read();
    if (!term) return current;
    const history = sanitize([term, ...current]);
    const stored = JSON.stringify(history);
    if (Platform.OS === 'web') localStorage.setItem(KEY, stored);
    else await SecureStore.setItemAsync(KEY, stored, storageOptions);
    return history;
  });
}

export function clearSearchHistory(): Promise<void> {
  return serialize(async () => {
    if (Platform.OS === 'web') localStorage.removeItem(KEY);
    else await SecureStore.deleteItemAsync(KEY, storageOptions);
  });
}
