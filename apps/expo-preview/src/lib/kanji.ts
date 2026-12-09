import { api, jsonBody } from './api';
import { feedbackColors, lightColors, type ThemeColors } from './theme';

/** Kanji section: API shapes and calls (docs/KANJI_API.md), shared labels and colours. */

export type KanjiLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
export const KANJI_LEVELS: KanjiLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
export type KanjiState = 'new' | 'learning' | 'learned';

export interface KanjiBrief {
  char: string; meaning: string; romaji: string;
  level: KanjiLevel; categoryId: string; categoryName: string;
  state: KanjiState; srsLevel: number | null; due: boolean; saved: boolean;
}
export interface KanjiPart { char: string; meaning: string; target: string | null }
export interface KanjiExample { word: string; kana: string; romaji: string; meaning: string }
export interface KanjiStrokes {
  paths: string[];
  nums: { x: number; y: number; n: number }[];
  comps: [string, string, number[]][];
}
export interface KanjiProgress { guidedDone: boolean; recallDone: boolean; learnedAt: string | null; level: number; nextReviewDate: string | null }
export interface KanjiDetail extends KanjiBrief {
  onyomi: string; kunyomi: string; strokeCount: number; note: string | null;
  parts: KanjiPart[]; examples: KanjiExample[]; strokes: KanjiStrokes;
  category: { id: string; level: KanjiLevel; name: string; icon: string };
  position: { index: number; total: number };
  prev: string | null; next: string | null;
  progress: KanjiProgress | null;
}
export interface KanjiLevelSummary { level: KanjiLevel; title: string; total: number; learned: number; categories: number }
export interface KanjiSummary {
  levels: KanjiLevelSummary[]; learned: number; saved: number; due: number;
  today: { level: KanjiLevel; newChars: { char: string; meaning: string }[]; reviewDue: number };
}
export interface KanjiCategorySummary { id: string; name: string; icon: string; total: number; learned: number; preview: string }
export interface KanjiLevelDetail { level: KanjiLevel; title: string; total: number; learned: number; categories: KanjiCategorySummary[] }
export interface KanjiCategoryDetail { category: { id: string; level: KanjiLevel; name: string; icon: string; total: number }; kanji: KanjiBrief[] }
export type KanjiSetItem = KanjiBrief & { onyomi: string; kunyomi: string };
export type KanjiSetSource = 'saved' | 'due' | 'level' | 'category';
export type KanjiSavedFilter = 'all' | 'due' | 'new';

const enc = encodeURIComponent;
const setQuery = (source: KanjiSetSource, value: string | undefined, limit: number) =>
  `source=${source}${value ? `&value=${enc(value)}` : ''}&limit=${limit}`;

export const kanjiApi = {
  summary: (signal?: AbortSignal) => api<KanjiSummary>('/kanji/summary', { signal }),
  level: (level: string, signal?: AbortSignal) => api<KanjiLevelDetail>(`/kanji/levels/${enc(level)}`, { signal }),
  category: (id: string, signal?: AbortSignal) => api<KanjiCategoryDetail>(`/kanji/categories/${enc(id)}`, { signal }),
  search: (q: string, limit = 30, signal?: AbortSignal) => api<{ results: KanjiBrief[] }>(`/kanji/search?q=${enc(q)}&limit=${limit}`, { signal }),
  lookup: (text: string, signal?: AbortSignal) => api<{ results: KanjiBrief[] }>(`/kanji/lookup?text=${enc(text.slice(0, 400))}`, { signal }),
  detail: (char: string, signal?: AbortSignal) => api<KanjiDetail>(`/kanji/${enc(char)}`, { signal }),
  practice: (char: string, mode: 'guided' | 'recall') => api<{ learnedNow: boolean; progress: KanjiProgress }>(`/kanji/${enc(char)}/practice`, jsonBody({ mode })),
  setSaved: (char: string, saved: boolean) => api<{ saved: boolean }>(`/kanji/${enc(char)}/save`, { method: saved ? 'PUT' : 'DELETE' }),
  saved: (filter: KanjiSavedFilter, signal?: AbortSignal) => api<{ results: KanjiBrief[]; counts: Record<KanjiSavedFilter, number> }>(`/kanji/saved?filter=${filter}`, { signal }),
  set: (source: KanjiSetSource, value?: string, limit = 20, signal?: AbortSignal) => api<{ results: KanjiSetItem[] }>(`/kanji/set?${setQuery(source, value, limit)}`, { signal }),
};

/** Required on every kanji card (KanjiVG and KANJIDIC licences). */
export const KANJI_CREDIT = 'Chiziqlar: KanjiVG (CC BY-SA 3.0) · O‘qilishlar: KANJIDIC (CC BY-SA 4.0)';

export const KANJI_STATE_LABEL: Record<KanjiState, string> = { new: 'yangi', learning: 'o‘rganilmoqda', learned: 'o‘rganildi' };

export const isAbort = (error: unknown) => error instanceof Error && error.name === 'AbortError';
export const errorText = (error: unknown, fallback: string) => error instanceof Error && error.message ? error.message : fallback;

const CJK = /[㐀-䶿一-鿿豈-﫿]/u;
/** The distinct kanji of some words, joined for /kanji/lookup (≤400 chars). */
export function kanjiTextOf(words: string[]): string {
  const seen = new Set<string>();
  for (const word of words) for (const ch of word) if (CJK.test(ch)) seen.add(ch);
  return [...seen].join('').slice(0, 400);
}
export const hasKanji = (text: string) => CJK.test(text);

/** The reading to say aloud: the first kun reading with its okurigana, else the first on reading. */
export function speechReading(detail: Pick<KanjiDetail, 'char' | 'onyomi' | 'kunyomi'>): string {
  const first = (text: string) => text.split(/[・、,\s]+/).map(part => part.replace(/[().\-‐]/g, '').trim()).find(Boolean);
  return first(detail.kunyomi) ?? first(detail.onyomi) ?? detail.char;
}

/** Colours of the kanji screens (the mockups' day palette and its night pair). */
export function kanjiColors(colors: ThemeColors) {
  const day = colors === lightColors;
  return day ? {
    ...feedbackColors(colors),
    soft: '#F5F7EB', softBorder: '#E1E8C5', line: '#D3DDAC', learned: '#D6E0B4', learnedBorder: '#B5C673', learningBorder: '#C8D597',
    hint: '#A66C13', guide: '#E3E9CF', grid: '#D3DDAC', cell: '#FBFCF7', ink: colors.text, link: '#586625', chip: '#DEDAD2', artBox: '#E2EBC9',
    paper: '#FFFDF6', paperBorder: '#DFC7AA', brush: '#5A6629', divider: '#DEDAD2', heroEnd: '#EFF3E1',
  } : {
    ...feedbackColors(colors),
    soft: '#2A2D1E', softBorder: '#41462B', line: '#4E5824', learned: '#3F481D', learnedBorder: '#6D7C32', learningBorder: '#5A662B',
    hint: '#EBB14E', guide: '#3A3F2A', grid: '#4A5230', cell: '#1F211A', ink: colors.text, link: colors.accent, chip: colors.surfaceSoft, artBox: '#39452A',
    paper: '#2B2A24', paperBorder: '#5D4A31', brush: '#9AAE47', divider: colors.border, heroEnd: '#262919',
  };
}
export type KanjiColors = ReturnType<typeof kanjiColors>;
