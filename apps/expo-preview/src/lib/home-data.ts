import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { api } from './api';
import type { KanjiSummary } from './kanji';

/** `/users/me/progress`, without its `dueToday` word list (the home screen only needs counts). */
export interface HomeProgress {
  totalSaved: number;
  dueTodayCount: number;
  newCount: number;
  reviewDueCount: number;
  levelBreakdown: { level: number; count: number }[];
}

/** `/users/me/activity`: this week (Monday first) and today's finished reviews. */
export interface WeeklyActivity {
  week: { date: string; active: boolean }[];
  todayIndex: number;
  activeDays: number;
  reviewedToday: { words: number; kanji: number };
}

export interface HomeSnapshot {
  progress: HomeProgress | null;
  kanji: KanjiSummary | null;
  activity: WeeklyActivity | null;
  /** The local day the snapshot was taken (YYYY-MM-DD). */
  day: string;
}

export const fetchProgress = async (): Promise<HomeProgress> => {
  const { totalSaved, dueTodayCount, newCount, reviewDueCount, levelBreakdown } = await api<HomeProgress>('/users/me/progress');
  return { totalSaved, dueTodayCount, newCount, reviewDueCount, levelBreakdown: levelBreakdown ?? [] };
};

export const fetchActivity = () => api<WeeklyActivity>('/users/me/activity');

const localDay = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

// The last home data per account, shown at once on the next start while fresh
// data loads: the skeleton then appears only on a first start. Cache, not
// documents: the OS may clear it, which only brings the skeleton back once.
const cacheKey = (userId: string) => `kitsugo-home-${userId.replace(/[^\w-]/g, '')}`;
const cacheFile = (userId: string) => new File(Paths.cache, `${cacheKey(userId)}.json`);

export async function readHomeCache(userId: string): Promise<HomeSnapshot | null> {
  try {
    let raw: string | null;
    if (Platform.OS === 'web') raw = localStorage.getItem(cacheKey(userId));
    else {
      const file = cacheFile(userId);
      raw = file.exists ? await file.text() : null;
    }
    if (!raw) return null;
    const snapshot = JSON.parse(raw) as HomeSnapshot;
    // Week and "done today" belong to the day they were counted on.
    return snapshot.day === localDay() ? snapshot : { ...snapshot, activity: null };
  } catch {
    return null;
  }
}

export function writeHomeCache(userId: string, snapshot: Omit<HomeSnapshot, 'day'>) {
  try {
    const raw = JSON.stringify({ ...snapshot, day: localDay() });
    if (Platform.OS === 'web') { localStorage.setItem(cacheKey(userId), raw); return; }
    const file = cacheFile(userId);
    if (!file.exists) file.create();
    file.write(raw);
  } catch {
    // A cache that cannot be written only means a skeleton on the next start.
  }
}
