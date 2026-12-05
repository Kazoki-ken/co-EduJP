import { z } from 'zod';

/**
 * Pure rules for Video Shorts: no database, no network, so they are unit
 * tested directly (policy.test.ts). See docs/SHORTS_REJA.md.
 */

export const SHORT_PROVIDERS = ['YOUTUBE', 'R2'] as const;
export const SHORT_FORMATS = ['VERTICAL', 'WIDE'] as const;
export const SHORT_STATUSES = ['DRAFT', 'PUBLISHED', 'BROKEN'] as const;
export const JLPT_LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const;

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);

/**
 * Accepts a bare id or any usual YouTube link (watch, shorts, embed, live,
 * youtu.be) and returns the 11-character id, or null.
 */
export function parseYoutubeId(input: string): string | null {
  const value = input.trim();
  if (YOUTUBE_ID.test(value)) return value;
  let url: URL;
  try { url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`); } catch { return null; }
  const host = url.hostname.toLowerCase();
  let id: string | null = null;
  if (host === 'youtu.be' || host === 'www.youtu.be') id = url.pathname.split('/')[1] ?? null;
  else if (YOUTUBE_HOSTS.has(host)) {
    const [first, second] = url.pathname.split('/').filter(Boolean);
    if (first === 'watch') id = url.searchParams.get('v');
    else if (first && ['shorts', 'embed', 'live', 'v'].includes(first)) id = second ?? null;
  }
  return id && YOUTUBE_ID.test(id) ? id : null;
}

/** R2/Bunny folder under the HLS base, e.g. "shorts/konbini-01". */
export const HLS_FOLDER = /^[a-z0-9][a-z0-9/_-]{0,119}$/;

export type Playback =
  | { kind: 'youtube'; videoId: string; start: number | null; end: number | null }
  | { kind: 'hls'; url: string };

/**
 * What the app needs to play a short. HLS folders resolve against
 * SHORTS_HLS_BASE (a Cloudflare Worker or custom domain in front of R2).
 */
export function playbackFor(short: { provider: string; externalId: string; startSec: number | null; endSec: number | null }, hlsBase: string | undefined): Playback | null {
  if (short.provider === 'YOUTUBE') return { kind: 'youtube', videoId: short.externalId, start: short.startSec, end: short.endSec };
  if (!hlsBase || !HLS_FOLDER.test(short.externalId) || short.externalId.includes('..')) return null;
  return { kind: 'hls', url: `${hlsBase.replace(/\/+$/, '')}/${short.externalId}/index.m3u8` };
}

const furiganaSegment = z.object({ text: z.string().min(1).max(40), reading: z.string().min(1).max(40).optional() });

export const lineWordSchema = z.object({
  wordId: z.string().min(1).max(64),
  surface: z.string().min(1).max(40),
  charStart: z.number().int().min(0),
  charEnd: z.number().int().min(1),
});

export const lineSchema = z.object({
  startMs: z.number().int().min(0),
  endMs: z.number().int().min(1),
  jp: z.string().trim().min(1).max(300),
  kana: z.string().trim().min(1).max(400),
  romaji: z.string().trim().max(400).optional().nullable(),
  uz: z.string().trim().min(1).max(400),
  furigana: z.array(furiganaSegment).max(120).optional().nullable(),
  shadowing: z.boolean().default(true),
  words: z.array(lineWordSchema).max(30).default([]),
});

export const questionSchema = z.object({
  prompt: z.string().trim().min(1).max(300),
  choices: z.array(z.string().trim().min(1).max(160)).min(2).max(6),
  correctIdx: z.number().int().min(0),
});

export const shortInputSchema = z.object({
  provider: z.enum(SHORT_PROVIDERS),
  /** YouTube link or id; R2 folder */
  source: z.string().trim().min(1).max(300),
  format: z.enum(SHORT_FORMATS),
  title: z.string().trim().min(1).max(160),
  jlptLevel: z.enum(JLPT_LEVELS).optional().nullable(),
  topic: z.string().trim().max(60).optional().nullable(),
  startSec: z.number().int().min(0).optional().nullable(),
  endSec: z.number().int().min(1).optional().nullable(),
  durationSec: z.number().int().min(0).max(4 * 60 * 60).default(0),
  channelName: z.string().trim().max(120).optional().nullable(),
  thumbnailUrl: z.string().trim().url().max(500).optional().nullable(),
  lines: z.array(lineSchema).max(400).default([]),
  question: questionSchema.optional().nullable(),
});
export type ShortInput = z.infer<typeof shortInputSchema>;

const YOUTUBE_THUMB = /^https:\/\/i\.ytimg\.com\//;

/** Resolves `source` to the stored id and lists every problem in Uzbek. */
export function shortInputProblems(input: ShortInput): { externalId: string | null; problems: string[] } {
  const problems: string[] = [];
  let externalId: string | null = null;
  if (input.provider === 'YOUTUBE') {
    externalId = parseYoutubeId(input.source);
    if (!externalId) problems.push('YouTube havolasi yoki video ID noto‘g‘ri.');
  } else {
    const folder = input.source.replace(/^\/+|\/+$/g, '');
    if (HLS_FOLDER.test(folder) && !folder.includes('..')) externalId = folder;
    else problems.push('R2 papka nomi faqat kichik harf, raqam, «-», «_» va «/» dan iborat bo‘lsin.');
  }
  if (input.provider !== 'YOUTUBE' && (input.startSec != null || input.endSec != null)) problems.push('Boshlanish/tugash vaqti faqat YouTube uchun.');
  if (input.startSec != null && input.endSec != null && input.endSec <= input.startSec) problems.push('Tugash vaqti boshlanishdan keyin bo‘lsin.');
  if (input.thumbnailUrl && input.provider === 'YOUTUBE' && !YOUTUBE_THUMB.test(input.thumbnailUrl)) problems.push('YouTube rasmi faqat i.ytimg.com dan bo‘lsin.');
  problems.push(...lineProblems(input.lines, input.durationSec));
  if (input.question && input.question.correctIdx >= input.question.choices.length) problems.push('Testning to‘g‘ri javobi variantlar ichida bo‘lsin.');
  return { externalId, problems };
}

/**
 * Lines must run in order without overlapping, and each tappable word must
 * point at exactly the characters it claims in the Japanese text.
 */
export function lineProblems(lines: z.infer<typeof lineSchema>[], durationSec: number): string[] {
  const problems: string[] = [];
  let previousEnd = -1;
  lines.forEach((line, i) => {
    const n = i + 1;
    if (line.endMs <= line.startMs) problems.push(`${n}-gap: tugash vaqti boshlanishdan keyin bo‘lsin.`);
    if (line.startMs < previousEnd) problems.push(`${n}-gap oldingi gap bilan ustma-ust tushyapti.`);
    if (durationSec > 0 && line.endMs > durationSec * 1000 + 1000) problems.push(`${n}-gap video davomiyligidan oshib ketdi.`);
    previousEnd = line.endMs;
    const chars = [...line.jp];
    for (const word of line.words) {
      if (word.charEnd <= word.charStart || word.charEnd > chars.length || chars.slice(word.charStart, word.charEnd).join('') !== word.surface) {
        problems.push(`${n}-gap: «${word.surface}» so‘zi matndagi joyiga mos emas.`);
      }
    }
    if (line.furigana?.length && line.furigana.map(s => s.text).join('') !== line.jp) problems.push(`${n}-gap: furigana bo‘laklari matnga teng emas.`);
  });
  return problems;
}

export const progressSchema = z.object({
  watchedMs: z.number().int().min(0).max(4 * 60 * 60 * 1000),
  completed: z.boolean().optional(),
});
export const reactionSchema = z.object({ liked: z.boolean().optional(), saved: z.boolean().optional() })
  .refine(v => v.liked !== undefined || v.saved !== undefined, { message: 'O‘zgartirish ko‘rsatilmadi.' });
export const speakSchema = z.object({ score: z.number().int().min(0).max(100) });

export const feedQuerySchema = z.object({
  format: z.enum(SHORT_FORMATS).optional(),
  level: z.enum(JLPT_LEVELS).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
  limit: z.coerce.number().int().min(1).max(30).default(10),
});

/** Watching 90% of the clip counts as completed, like the course player. */
export function reachedCompletion(watchedMs: number, durationSec: number): boolean {
  return durationSec > 0 && watchedMs >= durationSec * 1000 * 0.9;
}
