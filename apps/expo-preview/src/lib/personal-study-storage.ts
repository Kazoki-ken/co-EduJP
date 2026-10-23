import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export type PersonalStudyKind = 'plan' | 'notes';
export interface PersonalStudyEntry {
  id: string;
  title: string;
  body: string;
  day: string;
  completed: boolean;
}
export const PERSONAL_STUDY_LIMIT = 20;
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
let operations: Promise<unknown> = Promise.resolve();

function serialize<T>(action: () => Promise<T>): Promise<T> {
  const next = operations.then(action);
  operations = next.catch(() => {});
  return next;
}

// Encode every character to keep SecureStore keys valid and accounts distinct.
function prefix(userId: string, kind: PersonalStudyKind) {
  if (!userId) throw new Error('Hisobga kiring.');
  const account = Array.from(userId).map(char => char.codePointAt(0)!.toString(16)).join('-');
  return `edujp.personal.${account}.${kind}`;
}
async function get(key: string) {
  return Platform.OS === 'web' ? localStorage.getItem(key) : SecureStore.getItemAsync(key, options);
}
async function set(key: string, value: string) {
  if (Platform.OS === 'web') localStorage.setItem(key, value);
  else await SecureStore.setItemAsync(key, value, options);
}
async function remove(key: string) {
  if (Platform.OS === 'web') localStorage.removeItem(key);
  else await SecureStore.deleteItemAsync(key, options);
}
async function idsFor(key: string): Promise<string[]> {
  const raw = await get(key);
  if (!raw) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value) || value.length > PERSONAL_STUDY_LIMIT || value.some(id => typeof id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(id))) throw new Error('Saqlangan ro‘yxatni o‘qib bo‘lmadi.');
  return [...new Set(value as string[])];
}
function entryFrom(raw: string): PersonalStudyEntry {
  const value = JSON.parse(raw) as PersonalStudyEntry;
  if (!value || typeof value.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(value.id) || typeof value.title !== 'string' || !value.title.trim() || value.title.length > 80 || typeof value.body !== 'string' || value.body.length > 450 || typeof value.day !== 'string' || (value.day !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(value.day)) || typeof value.completed !== 'boolean') throw new Error('Saqlangan yozuvni o‘qib bo‘lmadi.');
  return value;
}

export function readPersonalStudy(userId: string, kind: PersonalStudyKind): Promise<PersonalStudyEntry[]> {
  return serialize(async () => {
    const key = prefix(userId, kind);
    const ids = await idsFor(key);
    const entries = await Promise.all(ids.map(async id => {
      const raw = await get(`${key}.${id}`);
      if (!raw) throw new Error('Saqlangan yozuv topilmadi.');
      const entry = entryFrom(raw);
      if (entry.id !== id) throw new Error('Saqlangan yozuv mos kelmadi.');
      return entry;
    }));
    return entries;
  });
}

export function savePersonalStudy(userId: string, kind: PersonalStudyKind, entry: PersonalStudyEntry): Promise<void> {
  return serialize(async () => {
    const raw = JSON.stringify(entryFrom(JSON.stringify(entry)));
    const key = prefix(userId, kind);
    const ids = await idsFor(key);
    const exists = ids.includes(entry.id);
    if (!exists && ids.length >= PERSONAL_STUDY_LIMIT) throw new Error('20 ta yozuv saqlangan. Yangi yozuv uchun avval bittasini olib tashlang.');
    const itemKey = `${key}.${entry.id}`;
    const previous = await get(itemKey);
    await set(itemKey, raw);
    try { if (!exists) await set(key, JSON.stringify([entry.id, ...ids])); }
    catch (error) {
      if (previous === null) await remove(itemKey);
      else await set(itemKey, previous);
      throw error;
    }
  });
}

export function removePersonalStudy(userId: string, kind: PersonalStudyKind, id: string): Promise<void> {
  return serialize(async () => {
    const key = prefix(userId, kind);
    const ids = await idsFor(key);
    // Keep the item for recovery; removing it from the index is reversible.
    await set(key, JSON.stringify(ids.filter(value => value !== id)));
  });
}
