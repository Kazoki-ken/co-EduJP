/**
 * The website's Video section: the same /api/shorts endpoints the phone app
 * uses (apps/expo-preview/src/lib/shorts-api.ts), through the site's axios
 * client, so the session and silent token refresh work as everywhere else.
 */
import api from './api';
import type { Difficulty, ShortLine } from './videoModel';

export type ShortPlayback = { kind: 'youtube'; videoId: string; start: number | null; end: number | null };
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
  short?: { format: 'VERTICAL' | 'WIDE'; difficulty: Difficulty; durationSec: number; thumbnailUrl: string | null } | null;
};
export type WordState = { state: 'SAVED' } | { state: 'IN_TOPIC'; topic: string } | { state: 'NEW' };
export type SpeakResult = { score: number; heard: string; marks: boolean[]; tip: string; bestSpeakScore: number };

/** Sections of the Video page (stored in `topic` on the server). */
export const CATEGORIES = [
  { id: 'ANIME', label: 'Anime' },
  { id: 'MUSIC', label: 'Musiqa' },
  { id: 'FOOD', label: 'Ovqat' },
  { id: 'TRAVEL', label: 'Sayohat' },
  { id: 'DAILY', label: 'Kundalik hayot' },
] as const;
export type Category = (typeof CATEGORIES)[number]['id'];

/** The 16:9 YouTube thumbnail (hq720) in place of the 4:3 one with black bands. */
export function wideThumb(url: string | null): string | null {
  return url ? url.replace(/^(https:\/\/i\.ytimg\.com\/vi\/[\w-]+)\/(?:hq|mq|sd)default\.jpg$/, '$1/hq720.jpg') : null;
}

export const videoApi = {
  feed: async (params: { format?: 'VERTICAL' | 'WIDE'; difficulty?: Difficulty; category?: Category; saved?: boolean; page?: number; limit?: number }) =>
    (await api.get<{ items: FeedItem[]; page: number; hasMore: boolean }>('/shorts/feed', { params: { ...params, saved: params.saved ? 'true' : undefined } })).data,
  banners: async () => (await api.get<{ items: Banner[] }>('/shorts/banners')).data,
  get: async (id: string) => (await api.get<ShortDetail>(`/shorts/${encodeURIComponent(id)}`)).data,
  progress: async (id: string, watchedMs: number, completed = false) =>
    (await api.post<{ watchedMs: number; completed: boolean }>(`/shorts/${encodeURIComponent(id)}/progress`, { watchedMs: Math.round(watchedMs), completed })).data,
  reaction: async (id: string, value: { liked?: boolean; saved?: boolean }) =>
    (await api.post<{ liked: boolean; saved: boolean }>(`/shorts/${encodeURIComponent(id)}/reaction`, value)).data,
  wordStates: async (ids: string[]) =>
    (await api.get<Record<string, WordState>>('/shorts/word-states', { params: { ids: ids.slice(0, 300).join(',') } })).data,
  /** Adds the word, never removes it: pressing twice is harmless. */
  saveWord: async (shortId: string, wordId: string) =>
    (await api.put<{ saved: true; added: boolean }>(`/shorts/${encodeURIComponent(shortId)}/words/${encodeURIComponent(wordId)}`)).data,
  saveAll: async (shortId: string) =>
    (await api.post<{ added: number; alreadySaved: number }>(`/shorts/${encodeURIComponent(shortId)}/words/save-all`, {})).data,
  /** What the browser heard for one line → score, syllable marks and a tip (scored on our server, no AI). */
  speakHeard: async (id: string, lineIdx: number, heard: string) =>
    (await api.post<SpeakResult>(`/shorts/${encodeURIComponent(id)}/speak/heard`, { lineIdx, heard: heard.slice(0, 400) })).data,
};
