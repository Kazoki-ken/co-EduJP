import { z } from 'zod';

/**
 * Pure rules for Video Shorts: no database, no network, so they are unit
 * tested directly (policy.test.ts). See docs/SHORTS_REJA.md.
 */

/** Every video is an embedded YouTube video; nothing is hosted by us. */
export const SHORT_PROVIDERS = ['YOUTUBE'] as const;
/** VERTICAL: 9:16 short · WIDE: 16:9 video or podcast. */
export const SHORT_FORMATS = ['VERTICAL', 'WIDE'] as const;
export const SHORT_STATUSES = ['DRAFT', 'PUBLISHED', 'BROKEN'] as const;
/** Shown to learners as Oson / O'rtacha / Qiyin. */
export const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'] as const;
export const MAX_QUESTIONS = 20;
/** The section chips on the Video screen (stored in `topic`). */
export const SHORT_CATEGORIES = ['ANIME', 'MUSIC', 'FOOD', 'TRAVEL', 'DAILY'] as const;
export type ShortCategory = (typeof SHORT_CATEGORIES)[number];
const CATEGORY_ALIASES: Record<string, ShortCategory> = {
  anime: 'ANIME', music: 'MUSIC', musiqa: 'MUSIC', qoshiq: 'MUSIC', food: 'FOOD', ovqat: 'FOOD', taom: 'FOOD',
  travel: 'TRAVEL', sayohat: 'TRAVEL', daily: 'DAILY', kundalik: 'DAILY', hayot: 'DAILY', konbini: 'DAILY',
};
/** A code or a usual name in Uzbek/English → the category; anything else → none (shown under «Hammasi» only). */
export function toCategory(value: unknown): ShortCategory | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const key = value.trim();
  if ((SHORT_CATEGORIES as readonly string[]).includes(key.toUpperCase())) return key.toUpperCase() as ShortCategory;
  return CATEGORY_ALIASES[key.toLowerCase().replace(/[‘’'`ʻ]/g, '').split(/\s+/)[0]] ?? null;
}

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

export type Playback = { kind: 'youtube'; videoId: string; start: number | null; end: number | null };

/** What the app needs to play a video in the YouTube player. */
export function playbackFor(short: { externalId: string; startSec: number | null; endSec: number | null }): Playback {
  return { kind: 'youtube', videoId: short.externalId, start: short.startSec, end: short.endSec };
}

const furiganaSegment = z.object({ text: z.string().min(1).max(40), reading: z.string().min(1).max(40).optional() });

/**
 * A piece of a line: a dictionary word, a candidate still under review, or a
 * piece with only a note (は — mavzu belgisi; Said — ism) or only a time.
 */
export const lineWordSchema = z.object({
  wordId: z.string().min(1).max(64).optional().nullable(),
  candidateId: z.string().min(1).max(64).optional().nullable(),
  surface: z.string().min(1).max(40),
  charStart: z.number().int().min(0),
  charEnd: z.number().int().min(1),
  /** e.g. て-shakl */
  formNote: z.string().trim().max(60).optional().nullable(),
  /** When the piece is said (video time, ms); both or neither. */
  startMs: z.number().int().min(0).optional().nullable(),
  endMs: z.number().int().min(1).optional().nullable(),
  /** Explanation shown when a piece with no card is tapped. */
  note: z.string().trim().max(300).optional().nullable(),
}).refine(w => !(w.wordId && w.candidateId), { message: 'So‘z yo lug‘atdagi so‘zga, yo yangi so‘z nomzodiga bog‘lansin — ikkalasiga emas.' })
  .refine(w => (w.startMs == null) === (w.endMs == null), { message: 'So‘z vaqtining boshi va oxiri birga berilsin.' });

export const lineSchema = z.object({
  startMs: z.number().int().min(0),
  endMs: z.number().int().min(1),
  jp: z.string().trim().min(1).max(300),
  kana: z.string().trim().min(1).max(400),
  romaji: z.string().trim().max(400).optional().nullable(),
  // May stay empty in a draft; publishing needs every line translated.
  uz: z.string().trim().max(400).default(''),
  furigana: z.array(furiganaSegment).max(120).optional().nullable(),
  /** Shown on the word card, e.g. 〜てください — muloyim iltimos */
  grammar: z.string().trim().max(300).optional().nullable(),
  shadowing: z.boolean().default(true),
  words: z.array(lineWordSchema).max(40).default([]),
});

export const questionSchema = z.object({
  prompt: z.string().trim().min(1).max(300),
  choices: z.array(z.string().trim().min(1).max(160)).min(2).max(6),
  correctIdx: z.number().int().min(0),
  /** 0-based line the question is about; its clip plays above the choices. */
  lineIdx: z.number().int().min(0).optional().nullable(),
});

export const shortInputSchema = z.object({
  provider: z.enum(SHORT_PROVIDERS).default('YOUTUBE'),
  /** YouTube link or id */
  source: z.string().trim().min(1).max(300),
  format: z.enum(SHORT_FORMATS),
  title: z.string().trim().min(1).max(160),
  difficulty: z.enum(DIFFICULTIES).default('EASY'),
  /** Section (ANIME, MUSIC, FOOD, TRAVEL, DAILY); unknown text becomes none. */
  topic: z.unknown().transform(toCategory).optional(),
  startSec: z.number().int().min(0).optional().nullable(),
  endSec: z.number().int().min(1).optional().nullable(),
  durationSec: z.number().int().min(0).max(4 * 60 * 60).default(0),
  channelName: z.string().trim().max(120).optional().nullable(),
  thumbnailUrl: z.string().trim().url().max(500).optional().nullable(),
  // A one-hour podcast is a few hundred lines.
  lines: z.array(lineSchema).max(2000).default([]),
  questions: z.array(questionSchema).max(MAX_QUESTIONS).default([]),
});
export type ShortInput = z.infer<typeof shortInputSchema>;

const YOUTUBE_THUMB = /^https:\/\/i\.ytimg\.com\//;

/** Resolves `source` to the stored id and lists every problem in Uzbek. */
export function shortInputProblems(input: ShortInput): { externalId: string | null; problems: string[] } {
  const problems: string[] = [];
  let externalId: string | null = null;
  externalId = parseYoutubeId(input.source);
  if (!externalId) problems.push('YouTube havolasi yoki video ID noto‘g‘ri.');
  if (input.startSec != null && input.endSec != null && input.endSec <= input.startSec) problems.push('Tugash vaqti boshlanishdan keyin bo‘lsin.');
  if (input.thumbnailUrl && !YOUTUBE_THUMB.test(input.thumbnailUrl)) problems.push('YouTube rasmi faqat i.ytimg.com dan bo‘lsin.');
  problems.push(...lineProblems(input.lines, input.durationSec));
  input.questions.forEach((q, i) => {
    if (q.correctIdx >= q.choices.length) problems.push(`${i + 1}-savol: to‘g‘ri javob variantlar ichida bo‘lsin.`);
    if (q.lineIdx != null && q.lineIdx >= input.lines.length) problems.push(`${i + 1}-savol: bunday gap yo‘q.`);
  });
  return { externalId, problems };
}

/**
 * Lines must run in order without overlapping; each piece must point at
 * exactly the characters it claims in the Japanese text, pieces must not
 * overlap, and a piece's time must sit inside its line.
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
    let lastEnd = 0;
    for (const word of [...line.words].sort((a, b) => a.charStart - b.charStart)) {
      if (word.charEnd <= word.charStart || word.charEnd > chars.length || chars.slice(word.charStart, word.charEnd).join('') !== word.surface) {
        problems.push(`${n}-gap: «${word.surface}» so‘zi matndagi joyiga mos emas.`);
      } else if (word.charStart < lastEnd) {
        problems.push(`${n}-gap: «${word.surface}» boshqa so‘z bilan ustma-ust tushyapti.`);
      }
      lastEnd = Math.max(lastEnd, word.charEnd);
      if (word.startMs != null && word.endMs != null) {
        if (word.endMs <= word.startMs) problems.push(`${n}-gap: «${word.surface}» vaqtining oxiri boshidan keyin bo‘lsin.`);
        else if (word.startMs < line.startMs || word.endMs > line.endMs) problems.push(`${n}-gap: «${word.surface}» vaqti gap vaqtidan (${line.startMs}–${line.endMs} ms) tashqarida.`);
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
  difficulty: z.enum(DIFFICULTIES).optional(),
  category: z.enum(SHORT_CATEGORIES).optional(),
  /** Only the learner's saved videos ("Saqlangan" in the feed). */
  saved: z.enum(['true', 'false']).optional().transform(v => v === 'true'),
  page: z.coerce.number().int().min(1).max(500).default(1),
  limit: z.coerce.number().int().min(1).max(30).default(10),
});

/** Watching 90% of the clip counts as completed, like the course player. */
export function reachedCompletion(watchedMs: number, durationSec: number): boolean {
  return durationSec > 0 && watchedMs >= durationSec * 1000 * 0.9;
}
