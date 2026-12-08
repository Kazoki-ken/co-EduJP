/**
 * The website's Kanji section: the /api/kanji endpoints (docs/KANJI_API.md)
 * through the site's axios client, so the Bearer token and the silent refresh
 * work as everywhere else. Reads work signed out; writes need an account.
 */
import api from './api';

export type KanjiLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
export type KanjiState = 'new' | 'learning' | 'learned';
export const KANJI_LEVELS: KanjiLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

export interface KanjiBrief {
  char: string;
  meaning: string;
  /** Like "kyuu · yasumu". */
  romaji: string;
  level: KanjiLevel;
  categoryId: string;
  categoryName: string;
  state: KanjiState;
  /** 1–5 once learned, else null. */
  srsLevel: number | null;
  due: boolean;
  saved: boolean;
}

export interface KanjiPart { char: string; meaning: string; target: string | null }
export interface KanjiExample { word: string; kana: string; romaji: string; meaning: string }
export interface KanjiStrokes {
  /** SVG path d, viewBox "0 0 109 109", in stroke order. */
  paths: string[];
  nums: { x: number; y: number; n: number }[];
  /** [part, original kanji, stroke indexes]. */
  comps: [string, string, number[]][];
}
export interface KanjiProgress {
  guidedDone: boolean;
  recallDone: boolean;
  learnedAt: string | null;
  level: number;
  nextReviewDate: string | null;
}
export interface KanjiDetail extends KanjiBrief {
  onyomi: string;
  kunyomi: string;
  strokeCount: number;
  note: string | null;
  parts: KanjiPart[];
  examples: KanjiExample[];
  strokes: KanjiStrokes;
  category: { id: string; level: KanjiLevel; name: string; icon: string };
  position: { index: number; total: number };
  prev: string | null;
  next: string | null;
  progress: KanjiProgress | null;
}

export interface KanjiLevelSummary { level: KanjiLevel; title: string; total: number; learned: number; categories: number }
export interface KanjiSummary {
  levels: KanjiLevelSummary[];
  learned: number;
  saved: number;
  due: number;
  today: { level: KanjiLevel; newChars: { char: string; meaning: string }[]; reviewDue: number };
}
export interface KanjiCategorySummary { id: string; name: string; icon: string; total: number; learned: number; preview: string }
export interface KanjiLevelDetail { level: KanjiLevel; title: string; total: number; learned: number; categories: KanjiCategorySummary[] }
export interface KanjiCategoryDetail {
  category: { id: string; level: KanjiLevel; name: string; icon: string; total: number };
  kanji: KanjiBrief[];
}
export type KanjiSavedFilter = 'all' | 'due' | 'new';
export type KanjiSetSource = 'saved' | 'due' | 'level' | 'category';
export interface KanjiSetQuery { source: KanjiSetSource; value?: string; limit?: number }
export type KanjiSetItem = KanjiBrief & { onyomi: string; kunyomi: string };

const enc = (char: string) => encodeURIComponent(char);

export const kanjiApi = {
  summary: async () => (await api.get<KanjiSummary>('/kanji/summary')).data,
  level: async (level: string) => (await api.get<KanjiLevelDetail>(`/kanji/levels/${enc(level)}`)).data,
  category: async (id: string) => (await api.get<KanjiCategoryDetail>(`/kanji/categories/${enc(id)}`)).data,
  search: async (q: string, limit = 30) =>
    (await api.get<{ results: KanjiBrief[] }>('/kanji/search', { params: { q: q.slice(0, 60), limit } })).data.results,
  /** The catalog kanji found in a word or sentence, in order (text is cut to the API's 400 characters). */
  lookup: async (text: string) =>
    (await api.get<{ results: KanjiBrief[] }>('/kanji/lookup', { params: { text: text.slice(0, 400) } })).data.results,
  detail: async (char: string) => (await api.get<KanjiDetail>(`/kanji/${enc(char)}`)).data,
  practice: async (char: string, mode: 'guided' | 'recall') =>
    (await api.post<{ learnedNow: boolean; progress: KanjiProgress }>(`/kanji/${enc(char)}/practice`, { mode })).data,
  setSaved: async (char: string, saved: boolean) =>
    (saved
      ? await api.put<{ saved: boolean }>(`/kanji/${enc(char)}/save`)
      : await api.delete<{ saved: boolean }>(`/kanji/${enc(char)}/save`)).data,
  saved: async (filter: KanjiSavedFilter = 'all') =>
    (await api.get<{ results: KanjiBrief[]; counts: Record<KanjiSavedFilter, number> }>('/kanji/saved', { params: { filter } })).data,
  set: async (q: KanjiSetQuery) =>
    (await api.get<{ results: KanjiSetItem[] }>('/kanji/set', { params: q })).data.results,
};

/** Every kanji card must carry this line (KanjiVG and KANJIDIC licences). */
export const KANJI_CREDIT = 'Chiziqlar: KanjiVG (CC BY-SA 3.0) · O‘qilishlar: KANJIDIC (CC BY-SA 4.0)';

export const kanjiHref = (char: string) => `/kanji/${encodeURIComponent(char)}`;

/** True for a CJK ideograph (the characters /kanji/lookup can know). */
export const isKanjiChar = (ch: string) => /[㐀-䶿一-鿿豈-﫿]/.test(ch);

/** "ertaga", "3 kundan keyin", "10 daqiqadan keyin", "hozir". */
export function relativeReview(iso: string | null): string {
  if (!iso) return '—';
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'hozir';
  const min = Math.round(ms / 60000);
  if (min < 60) return `${Math.max(1, min)} daqiqadan keyin`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} soatdan keyin`;
  const d = Math.round(h / 24);
  return d === 1 ? 'ertaga' : `${d} kundan keyin`;
}
