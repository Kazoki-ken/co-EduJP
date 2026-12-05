import { api, jsonBody } from './api';
import type { ShortLine } from './shorts-model';

export type ShortPlayback = { kind: 'youtube'; videoId: string; start: number | null; end: number | null } | { kind: 'hls'; url: string };
export type ShortProgress = { watchedMs: number; completed: boolean; liked: boolean; saved: boolean; bestSpeakScore: number | null };
export type ShortSummary = {
  id: string; provider: 'YOUTUBE' | 'R2'; format: 'VERTICAL' | 'WIDE'; title: string;
  jlptLevel: string | null; topic: string | null; durationSec: number; channelName: string | null; thumbnailUrl: string | null;
  playback: ShortPlayback; progress: ShortProgress | null;
};
export type ShortQuestion = { prompt: string; choices: string[]; correctIdx: number };
export type ShortDetail = ShortSummary & { lines: ShortLine[]; question: ShortQuestion | null };
export type FeedItem = ShortSummary & Partial<Pick<ShortDetail, 'lines' | 'question'>>;

export const shortsApi = {
  feed: (params: { format?: 'VERTICAL' | 'WIDE'; level?: string; page?: number }, signal?: AbortSignal) => {
    const query = new URLSearchParams();
    if (params.format) query.set('format', params.format);
    if (params.level) query.set('level', params.level);
    query.set('page', String(params.page ?? 1));
    return api<{ items: FeedItem[]; page: number; hasMore: boolean }>(`/shorts/feed?${query}`, { signal });
  },
  get: (id: string) => api<ShortDetail>(`/shorts/${id}`),
  saved: () => api<{ items: ShortSummary[] }>('/shorts/saved'),
  progress: (id: string, watchedMs: number, completed = false) => api<{ watchedMs: number; completed: boolean }>(`/shorts/${id}/progress`, jsonBody({ watchedMs: Math.round(watchedMs), completed })),
  reaction: (id: string, value: { liked?: boolean; saved?: boolean }) => api<{ liked: boolean; saved: boolean }>(`/shorts/${id}/reaction`, jsonBody(value)),
  speak: (id: string, score: number) => api<{ bestSpeakScore: number }>(`/shorts/${id}/speak`, jsonBody({ score })),
  /** Same endpoint the word screen uses: toggles the word in "Saqlanganlar". */
  saveWord: (wordId: string) => api<{ saved: boolean }>(`/words/${wordId}/save`, { method: 'POST' }),
};
