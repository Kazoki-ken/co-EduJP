import { Prisma, type ShortProgress, type ShortVideo } from '@prisma/client';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { parseYoutubeId, playbackFor, reachedCompletion, shortInputProblems, type ShortInput } from './policy';
import { checkYoutube } from './youtube';

const hlsBase = () => process.env.SHORTS_HLS_BASE;

const detailInclude = Prisma.validator<Prisma.ShortVideoInclude>()({
  lines: {
    orderBy: { idx: 'asc' },
    include: {
      words: {
        orderBy: { charStart: 'asc' },
        include: { word: { select: { id: true, japaneseWord: true, hiragana: true, meaning: true, jlptLevel: true, partOfSpeech: true } } },
      },
    },
  },
  question: true,
});

type ShortWithLines = Prisma.ShortVideoGetPayload<{ include: typeof detailInclude }>;
type ShortRow = ShortVideo;
type ProgressRow = ShortProgress;

function summaryDto(short: ShortRow, progress?: ProgressRow | null) {
  return {
    id: short.id,
    provider: short.provider,
    format: short.format,
    title: short.title,
    jlptLevel: short.jlptLevel,
    topic: short.topic,
    durationSec: short.durationSec,
    channelName: short.channelName,
    thumbnailUrl: short.thumbnailUrl ?? (short.provider === 'YOUTUBE' ? `https://i.ytimg.com/vi/${short.externalId}/hqdefault.jpg` : null),
    playback: playbackFor(short, hlsBase()),
    progress: progress ? { watchedMs: progress.watchedMs, completed: progress.completed, liked: progress.liked, saved: progress.saved, bestSpeakScore: progress.bestSpeakScore } : null,
  };
}

function detailDto(short: ShortWithLines, progress?: ProgressRow | null) {
  return {
    ...summaryDto(short, progress),
    lines: short.lines.map(line => ({
      id: line.id, idx: line.idx, startMs: line.startMs, endMs: line.endMs,
      jp: line.jp, kana: line.kana, romaji: line.romaji, uz: line.uz, furigana: line.furigana, shadowing: line.shadowing,
      words: line.words.map(w => ({ surface: w.surface, charStart: w.charStart, charEnd: w.charEnd, word: w.word })),
    })),
    // The correct answer travels with the question: the quiz is practice,
    // checked on the phone, and nothing is awarded for it on the server.
    question: short.question ? { prompt: short.question.prompt, choices: short.question.choices, correctIdx: short.question.correctIdx } : null,
  };
}

// ── Learner ─────────────────────────────────────────────────────────────────

/**
 * Published shorts, unfinished ones first, newest first. Vertical shorts come
 * with their lines so the feed can play without a second request.
 */
export async function feed(userId: string, query: { format?: string; level?: string; page: number; limit: number }) {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT s.id FROM short_videos s
    LEFT JOIN short_progress p ON p.short_id = s.id AND p.user_id = ${userId}
    WHERE s.status = 'PUBLISHED'
      ${query.format ? Prisma.sql`AND s.format = ${query.format}` : Prisma.empty}
      ${query.level ? Prisma.sql`AND s.jlpt_level = ${query.level}` : Prisma.empty}
    ORDER BY COALESCE(p.completed, false) ASC, s.published_at DESC NULLS LAST, s.id ASC
    LIMIT ${query.limit + 1} OFFSET ${(query.page - 1) * query.limit}`;
  const ids = rows.slice(0, query.limit).map(r => r.id);
  const [shorts, progress] = await Promise.all([
    prisma.shortVideo.findMany({ where: { id: { in: ids } }, include: detailInclude }),
    prisma.shortProgress.findMany({ where: { userId, shortId: { in: ids } } }),
  ]);
  const byId = new Map(shorts.map(s => [s.id, s]));
  const progressById = new Map(progress.map(p => [p.shortId, p]));
  const items = ids.flatMap(id => {
    const short = byId.get(id);
    if (!short) return [];
    return [short.format === 'VERTICAL' ? detailDto(short, progressById.get(id)) : summaryDto(short, progressById.get(id))];
  }).filter(item => item.playback);
  return { items, page: query.page, hasMore: rows.length > query.limit };
}

export async function getShort(userId: string, id: string) {
  const short = await prisma.shortVideo.findFirst({ where: { id, status: 'PUBLISHED' }, include: detailInclude });
  if (!short) throw createError('Video topilmadi.', 404);
  const progress = await prisma.shortProgress.findUnique({ where: { userId_shortId: { userId, shortId: id } } });
  return detailDto(short, progress);
}

async function publishedShort(id: string) {
  const short = await prisma.shortVideo.findFirst({ where: { id, status: 'PUBLISHED' }, select: { id: true, durationSec: true } });
  if (!short) throw createError('Video topilmadi.', 404);
  return short;
}

/** Keeps the furthest position; "completed" never goes back to false. */
export async function saveProgress(userId: string, id: string, input: { watchedMs: number; completed?: boolean }) {
  const short = await publishedShort(id);
  const watchedMs = short.durationSec > 0 ? Math.min(input.watchedMs, short.durationSec * 1000) : input.watchedMs;
  const completed = Boolean(input.completed) || reachedCompletion(watchedMs, short.durationSec);
  const existing = await prisma.shortProgress.findUnique({ where: { userId_shortId: { userId, shortId: id } } });
  const row = await prisma.shortProgress.upsert({
    where: { userId_shortId: { userId, shortId: id } },
    create: { userId, shortId: id, watchedMs, completed },
    update: { watchedMs: Math.max(existing?.watchedMs ?? 0, watchedMs), completed: (existing?.completed ?? false) || completed },
  });
  return { watchedMs: row.watchedMs, completed: row.completed };
}

export async function setReaction(userId: string, id: string, input: { liked?: boolean; saved?: boolean }) {
  await publishedShort(id);
  const data = { ...(input.liked !== undefined && { liked: input.liked }), ...(input.saved !== undefined && { saved: input.saved }) };
  const row = await prisma.shortProgress.upsert({
    where: { userId_shortId: { userId, shortId: id } },
    create: { userId, shortId: id, ...data },
    update: data,
  });
  return { liked: row.liked, saved: row.saved };
}

/**
 * Stores the best on-device speech score. It is reported by the phone, so it
 * only feeds the learner's own stats, never leagues or rewards.
 */
export async function recordSpeak(userId: string, id: string, score: number) {
  await publishedShort(id);
  const existing = await prisma.shortProgress.findUnique({ where: { userId_shortId: { userId, shortId: id } } });
  const best = Math.max(existing?.bestSpeakScore ?? 0, score);
  await prisma.shortProgress.upsert({
    where: { userId_shortId: { userId, shortId: id } },
    create: { userId, shortId: id, bestSpeakScore: score },
    update: { bestSpeakScore: best },
  });
  return { bestSpeakScore: best };
}

export async function savedShorts(userId: string) {
  const rows = await prisma.shortProgress.findMany({
    where: { userId, saved: true, short: { status: 'PUBLISHED' } },
    orderBy: { updatedAt: 'desc' }, take: 100, include: { short: true },
  });
  return { items: rows.map(r => summaryDto(r.short, r)).filter(item => item.playback) };
}

// ── Admin ───────────────────────────────────────────────────────────────────

export async function youtubePreview(source: string) {
  const videoId = parseYoutubeId(source);
  if (!videoId) throw createError('YouTube havolasi yoki video ID noto‘g‘ri.', 400);
  return { videoId, ...(await checkYoutube(videoId)) };
}

export async function adminList(query: { status?: string; page: number; limit: number }) {
  const where = query.status ? { status: query.status } : {};
  const [items, total] = await Promise.all([
    prisma.shortVideo.findMany({
      where, orderBy: { updatedAt: 'desc' }, skip: (query.page - 1) * query.limit, take: query.limit,
      include: { _count: { select: { lines: true } } },
    }),
    prisma.shortVideo.count({ where }),
  ]);
  return {
    items: items.map(s => ({ ...summaryDto(s), externalId: s.externalId, status: s.status, brokenReason: s.brokenReason, checkedAt: s.checkedAt, publishedAt: s.publishedAt, updatedAt: s.updatedAt, lineCount: s._count.lines })),
    total, page: query.page,
  };
}

export async function adminGet(id: string) {
  const short = await prisma.shortVideo.findUnique({ where: { id }, include: detailInclude });
  if (!short) throw createError('Video topilmadi.', 404);
  return { ...detailDto(short), externalId: short.externalId, startSec: short.startSec, endSec: short.endSec, status: short.status, brokenReason: short.brokenReason, checkedAt: short.checkedAt, publishedAt: short.publishedAt };
}

async function prepare(input: ShortInput, currentId?: string) {
  const { externalId, problems } = shortInputProblems(input);
  if (!externalId || problems.length) throw createError(problems.slice(0, 3).join(' '), 400);
  const duplicate = await prisma.shortVideo.findFirst({
    where: { provider: input.provider, externalId, startSec: input.startSec ?? null, ...(currentId && { id: { not: currentId } }) },
    select: { id: true },
  });
  if (duplicate) throw createError('Bu video (shu bo‘lagi bilan) allaqachon qo‘shilgan.', 409);
  const wordIds = [...new Set(input.lines.flatMap(l => l.words.map(w => w.wordId)))];
  if (wordIds.length) {
    const found = await prisma.word.count({ where: { id: { in: wordIds } } });
    if (found !== wordIds.length) throw createError('Bog‘langan so‘zlardan biri lug‘at bazasida topilmadi.', 400);
  }
  let channelName = input.channelName ?? null;
  let thumbnailUrl = input.thumbnailUrl ?? null;
  if (input.provider === 'YOUTUBE') {
    const check = await checkYoutube(externalId);
    if (!check.ok && check.reason !== 'UNREACHABLE') throw createError(check.message, 400);
    if (check.ok) { channelName ??= check.channelName; thumbnailUrl ??= check.thumbnailUrl; }
  }
  return { externalId, channelName, thumbnailUrl };
}

function linesCreate(input: ShortInput) {
  return input.lines.map((line, idx) => ({
    idx, startMs: line.startMs, endMs: line.endMs, jp: line.jp, kana: line.kana, romaji: line.romaji ?? null, uz: line.uz,
    furigana: line.furigana?.length ? line.furigana : Prisma.DbNull, shadowing: line.shadowing,
    words: { create: line.words.map(w => ({ wordId: w.wordId, surface: w.surface, charStart: w.charStart, charEnd: w.charEnd })) },
  }));
}

function metaData(input: ShortInput, resolved: { externalId: string; channelName: string | null; thumbnailUrl: string | null }) {
  return {
    provider: input.provider, externalId: resolved.externalId, format: input.format, title: input.title,
    jlptLevel: input.jlptLevel ?? null, topic: input.topic ?? null,
    startSec: input.provider === 'YOUTUBE' ? input.startSec ?? null : null,
    endSec: input.provider === 'YOUTUBE' ? input.endSec ?? null : null,
    durationSec: input.durationSec, channelName: resolved.channelName, thumbnailUrl: resolved.thumbnailUrl,
  };
}

export async function adminCreate(userId: string, input: ShortInput) {
  const resolved = await prepare(input);
  const short = await prisma.shortVideo.create({
    data: {
      ...metaData(input, resolved), createdById: userId, checkedAt: input.provider === 'YOUTUBE' ? new Date() : null,
      lines: { create: linesCreate(input) },
      ...(input.question && { question: { create: input.question } }),
    },
  });
  return adminGet(short.id);
}

/** Replaces metadata, lines, words and the question in one transaction. */
export async function adminUpdate(id: string, input: ShortInput) {
  const current = await prisma.shortVideo.findUnique({ where: { id }, select: { status: true } });
  if (!current) throw createError('Video topilmadi.', 404);
  if (current.status === 'PUBLISHED' && !input.lines.length) throw createError('Nashr qilingan videoda kamida bitta gap bo‘lsin.', 400);
  const resolved = await prepare(input, id);
  await prisma.$transaction(async tx => {
    await tx.shortLine.deleteMany({ where: { shortId: id } });
    await tx.shortQuestion.deleteMany({ where: { shortId: id } });
    await tx.shortVideo.update({
      where: { id },
      data: {
        ...metaData(input, resolved),
        lines: { create: linesCreate(input) },
        ...(input.question && { question: { create: input.question } }),
      },
    });
  });
  return adminGet(id);
}

export async function adminPublish(id: string) {
  const short = await prisma.shortVideo.findUnique({ where: { id }, include: { _count: { select: { lines: true } } } });
  if (!short) throw createError('Video topilmadi.', 404);
  if (!short._count.lines) throw createError('Nashrdan oldin kamida bitta subtitr gapini qo‘shing.', 400);
  if (!playbackFor(short, hlsBase())) throw createError('R2 manzili sozlanmagan: serverda SHORTS_HLS_BASE ni kiriting.', 400);
  if (short.provider === 'YOUTUBE') {
    const check = await checkYoutube(short.externalId);
    if (!check.ok) throw createError(check.message, 400);
  }
  await prisma.shortVideo.update({ where: { id }, data: { status: 'PUBLISHED', brokenReason: null, checkedAt: new Date(), publishedAt: short.publishedAt ?? new Date() } });
  return adminGet(id);
}

export async function adminUnpublish(id: string) {
  const short = await prisma.shortVideo.findUnique({ where: { id }, select: { id: true } });
  if (!short) throw createError('Video topilmadi.', 404);
  await prisma.shortVideo.update({ where: { id }, data: { status: 'DRAFT' } });
  return adminGet(id);
}

export async function adminDelete(id: string) {
  const deleted = await prisma.shortVideo.deleteMany({ where: { id } });
  if (!deleted.count) throw createError('Video topilmadi.', 404);
  return { deleted: true };
}

const AUTO = 'AUTO:';

/**
 * Nightly: hides published YouTube shorts that stopped being embeddable and
 * brings back the ones this check hid earlier once they work again. A network
 * failure changes nothing.
 */
export async function recheckYoutubeShorts(pauseMs = 300) {
  const shorts = await prisma.shortVideo.findMany({
    where: { provider: 'YOUTUBE', OR: [{ status: 'PUBLISHED' }, { status: 'BROKEN', brokenReason: { startsWith: AUTO } }] },
    select: { id: true, externalId: true, status: true },
  });
  let broken = 0, restored = 0;
  for (const short of shorts) {
    const check = await checkYoutube(short.externalId);
    if (check.ok) {
      if (short.status === 'BROKEN') { restored++; await prisma.shortVideo.update({ where: { id: short.id }, data: { status: 'PUBLISHED', brokenReason: null, checkedAt: new Date() } }); }
      else await prisma.shortVideo.update({ where: { id: short.id }, data: { checkedAt: new Date() } });
    } else if (check.reason !== 'UNREACHABLE' && short.status === 'PUBLISHED') {
      broken++;
      await prisma.shortVideo.update({ where: { id: short.id }, data: { status: 'BROKEN', brokenReason: `${AUTO}${check.reason}`, checkedAt: new Date() } });
    }
    if (pauseMs) await new Promise(resolve => setTimeout(resolve, pauseMs));
  }
  return { checked: shorts.length, broken, restored };
}
