import { api, jsonBody } from './api';
import type { Difficulty, ShortLine } from './shorts-model';

export type ShortPlayback = { kind: 'youtube'; videoId: string; start: number | null; end: number | null };
/** The page on our website a shared video opens (never YouTube's own link). */
export const videoShareUrl = (id: string) => `https://edujp.uz/video/${encodeURIComponent(id)}`;

export type ShortProgress = { watchedMs: number; completed: boolean; liked: boolean; saved: boolean; bestSpeakScore: number | null };
export type ShortSummary = {
  id: string; format: 'VERTICAL' | 'WIDE'; title: string; difficulty: Difficulty; topic: string | null; durationSec: number;
  channelName: string | null; thumbnailUrl: string | null; playback: ShortPlayback; progress: ShortProgress | null;
  lineCount?: number; wordCount?: number; likeCount: number; viewCount: number; previewJp: string | null;
};
export type ShortQuestion = { prompt: string; choices: string[]; correctIdx: number; lineIdx: number | null };
export type ShortDetail = ShortSummary & { lines: ShortLine[]; questions: ShortQuestion[] };
export type FeedItem = ShortSummary & Partial<Pick<ShortDetail, 'lines' | 'questions'>>;
export type Banner = {
  id: string; eyebrow: string | null; title: string; detail: string | null; imageUrl: string | null; shortId: string | null;
  /** The video the banner opens: its picture, level and length are drawn on the card. */
  short?: { format: 'VERTICAL' | 'WIDE'; difficulty: Difficulty; durationSec: number; thumbnailUrl: string | null } | null;
};
/** Sections on the Video screen (the server stores them in `topic`). */
export const CATEGORIES = [
  { id: 'ANIME', label: 'Anime', icon: 'sparkles' },
  { id: 'MUSIC', label: 'Musiqa', icon: 'musical-notes' },
  { id: 'FOOD', label: 'Ovqat', icon: 'restaurant' },
  { id: 'TRAVEL', label: 'Sayohat', icon: 'airplane' },
  { id: 'DAILY', label: 'Kundalik hayot', icon: 'cafe' },
] as const;
export type Category = (typeof CATEGORIES)[number]['id'];
export type WordState = { state: 'SAVED' } | { state: 'IN_TOPIC'; topic: string } | { state: 'NEW' };

export type SpeakResult = { score: number; heard: string; marks: boolean[]; tip: string; bestSpeakScore: number };

export const shortsApi = {
  feed: (params: { format?: 'VERTICAL' | 'WIDE'; difficulty?: Difficulty; category?: Category; saved?: boolean; page?: number; limit?: number }, signal?: AbortSignal) => {
    const query = new URLSearchParams();
    if (params.format) query.set('format', params.format);
    if (params.difficulty) query.set('difficulty', params.difficulty);
    if (params.category) query.set('category', params.category);
    if (params.saved) query.set('saved', 'true');
    if (params.limit) query.set('limit', String(params.limit));
    query.set('page', String(params.page ?? 1));
    return api<{ items: FeedItem[]; page: number; hasMore: boolean }>(`/shorts/feed?${query}`, { signal });
  },
  banners: () => api<{ items: Banner[] }>('/shorts/banners'),
  get: (id: string) => api<ShortDetail>(`/shorts/${id}`),
  progress: (id: string, watchedMs: number, completed = false) => api<{ watchedMs: number; completed: boolean }>(`/shorts/${id}/progress`, jsonBody({ watchedMs: Math.round(watchedMs), completed })),
  reaction: (id: string, value: { liked?: boolean; saved?: boolean }) => api<{ liked: boolean; saved: boolean }>(`/shorts/${id}/reaction`, jsonBody(value)),
  wordStates: (ids: string[]) => api<Record<string, WordState>>(`/shorts/word-states?ids=${encodeURIComponent(ids.slice(0, 300).join(','))}`),
  /** Adds the word (never removes it): pressing twice is harmless. */
  saveWord: (shortId: string, wordId: string) => api<{ saved: true; added: boolean }>(`/shorts/${shortId}/words/${wordId}`, { method: 'PUT' }),
  saveAll: (shortId: string, range?: { from?: number; to?: number }) => api<{ added: number; alreadySaved: number }>(`/shorts/${shortId}/words/save-all`, jsonBody(range ?? {})),
  /** «Gapirib ko'r»: sends the learner's recording of one line; the server scores it. */
  /** What the phone's recognizer heard for one line → score, syllable marks and a tip (no AI call). */
  speakHeard: (id: string, lineIdx: number, heard: string) => api<SpeakResult>(`/shorts/${id}/speak/heard`, jsonBody({ lineIdx, heard: heard.slice(0, 400) })),
};
