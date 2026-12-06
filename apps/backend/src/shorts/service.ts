import { Prisma, type ShortProgress, type ShortVideo } from '@prisma/client';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { parseYoutubeId, playbackFor, reachedCompletion, shortInputProblems, type ShortInput } from './policy';
import { checkYoutube } from './youtube';


const detailInclude = Prisma.validator<Prisma.ShortVideoInclude>()({
  lines: {
    orderBy: { idx: 'asc' },
    include: {
      words: {
        orderBy: { charStart: 'asc' },
        include: {
          word: { select: { id: true, japaneseWord: true, hiragana: true, meaning: true, jlptLevel: true, partOfSpeech: true } },
          candidate: { select: { id: true, japaneseWord: true, hiragana: true, meaning: true, status: true } },
        },
      },
    },
  },
  questions: { orderBy: { idx: 'asc' } },
});

type ShortWithLines = Prisma.ShortVideoGetPayload<{ include: typeof detailInclude }>;
type ShortRow = ShortVideo;
type ProgressRow = ShortProgress;

function summaryDto(short: ShortRow, progress?: ProgressRow | null, extra: { likeCount?: number; viewCount?: number; previewJp?: string | null } = {}) {
  return {
    likeCount: extra.likeCount ?? 0,
    // Learners who started the video (one per person), shown with an eye icon.
    viewCount: extra.viewCount ?? 0,
    // The first spoken line, written over the video card on the Darslar screen.
    previewJp: extra.previewJp ?? null,
    id: short.id,
    provider: short.provider,
    format: short.format,
    title: short.title,
    difficulty: short.difficulty,
    topic: short.topic,
    durationSec: short.durationSec,
    channelName: short.channelName,
    thumbnailUrl: short.thumbnailUrl ?? `https://i.ytimg.com/vi/${short.externalId}/hqdefault.jpg`,
    playback: playbackFor(short),
    progress: progress ? { watchedMs: progress.watchedMs, completed: progress.completed, liked: progress.liked, saved: progress.saved, bestSpeakScore: progress.bestSpeakScore } : null,
  };
}

function detailDto(short: ShortWithLines, progress?: ProgressRow | null, likeCount = 0, viewCount = 0) {
  return {
    ...summaryDto(short, progress, { likeCount, viewCount, previewJp: short.lines[0]?.jp ?? null }),
    lines: short.lines.map(line => ({
      id: line.id, idx: line.idx, startMs: line.startMs, endMs: line.endMs,
      jp: line.jp, kana: line.kana, romaji: line.romaji, uz: line.uz, furigana: line.furigana, grammar: line.grammar, shadowing: line.shadowing,
      // A word still under review shows as tappable text only: it cannot be
      // saved until the admin approves it into the dictionary. A piece with
      // only a note (は, a name) opens the note; with neither it is timing only.
      words: line.words.map(w => ({
        surface: w.surface, charStart: w.charStart, charEnd: w.charEnd, formNote: w.formNote,
        startMs: w.startMs, endMs: w.endMs, note: w.note, word: w.word, pending: Boolean(w.candidateId),
      })),
    })),
    // Correct answers travel with the questions: the quiz is practice,
    // checked on the phone, and nothing is awarded for it on the server.
    questions: short.questions.map(q => ({ prompt: q.prompt, choices: q.choices, correctIdx: q.correctIdx, lineIdx: q.lineIdx })),
  };
}

/** Admin view: also the candidate behind each word under review. */
function adminDetailDto(short: ShortWithLines) {
  const dto = detailDto(short);
  return {
    ...dto,
    lines: dto.lines.map((line, i) => ({
      ...line,
      words: line.words.map((w, j) => ({ ...w, candidate: short.lines[i].words[j].candidate })),
    })),
  };
}

// ── Learner ─────────────────────────────────────────────────────────────────

/**
 * Published shorts, unfinished ones first, newest first. Vertical shorts come
 * with their lines so the feed can play without a second request.
 */
export async function feed(userId: string, query: { format?: string; difficulty?: string; category?: string; saved?: boolean; page: number; limit: number }) {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT s.id FROM short_videos s
    LEFT JOIN short_progress p ON p.short_id = s.id AND p.user_id = ${userId}
    WHERE s.status = 'PUBLISHED'
      ${query.format ? Prisma.sql`AND s.format = ${query.format}` : Prisma.empty}
      ${query.difficulty ? Prisma.sql`AND s.difficulty = ${query.difficulty}` : Prisma.empty}
      ${query.category ? Prisma.sql`AND s.topic = ${query.category}` : Prisma.empty}
      ${query.saved ? Prisma.sql`AND p.saved = true` : Prisma.empty}
    ORDER BY COALESCE(p.completed, false) ASC, s.published_at DESC NULLS LAST, s.id ASC
    LIMIT ${query.limit + 1} OFFSET ${(query.page - 1) * query.limit}`;
  const ids = rows.slice(0, query.limit).map(r => r.id);
  const [shorts, progress, likes, views] = await Promise.all([
    prisma.shortVideo.findMany({ where: { id: { in: ids } }, include: detailInclude }),
    prisma.shortProgress.findMany({ where: { userId, shortId: { in: ids } } }),
    prisma.shortProgress.groupBy({ by: ['shortId'], where: { shortId: { in: ids }, liked: true }, _count: { _all: true } }),
    prisma.shortProgress.groupBy({ by: ['shortId'], where: { shortId: { in: ids }, watchedMs: { gt: 0 } }, _count: { _all: true } }),
  ]);
  const likesById = new Map(likes.map(l => [l.shortId, l._count._all]));
  const viewsById = new Map(views.map(v => [v.shortId, v._count._all]));
  const byId = new Map(shorts.map(s => [s.id, s]));
  const progressById = new Map(progress.map(p => [p.shortId, p]));
  const items = ids.flatMap(id => {
    const short = byId.get(id);
    if (!short) return [];
    const counts = { lineCount: short.lines.length, wordCount: new Set(short.lines.flatMap(l => l.words.flatMap(w => (w.wordId ? [w.wordId] : [])))).size };
    const likeCount = likesById.get(id) ?? 0, viewCount = viewsById.get(id) ?? 0;
    return [{ ...(short.format === 'VERTICAL' ? detailDto(short, progressById.get(id), likeCount, viewCount) : summaryDto(short, progressById.get(id), { likeCount, viewCount, previewJp: short.lines[0]?.jp ?? null })), ...counts }];
  });
  return { items, page: query.page, hasMore: rows.length > query.limit };
}

export async function getShort(userId: string, id: string) {
  const short = await prisma.shortVideo.findFirst({ where: { id, status: 'PUBLISHED' }, include: detailInclude });
  if (!short) throw createError('Video topilmadi.', 404);
  const progress = await prisma.shortProgress.findUnique({ where: { userId_shortId: { userId, shortId: id } } });
  const [likeCount, viewCount] = await Promise.all([
    prisma.shortProgress.count({ where: { shortId: id, liked: true } }),
    prisma.shortProgress.count({ where: { shortId: id, watchedMs: { gt: 0 } } }),
  ]);
  return detailDto(short, progress, likeCount, viewCount);
}

/**
 * The shared-link page on the website (edujp.uz/video/<id>): no sign-in, so
 * only what the page shows — the video and its lines with the translation.
 */
export async function publicShort(id: string) {
  const short = await prisma.shortVideo.findFirst({ where: { id, status: 'PUBLISHED' }, include: detailInclude });
  if (!short) throw createError('Video topilmadi.', 404);
  const { title, format, difficulty, durationSec, channelName, thumbnailUrl, playback } = summaryDto(short);
  return {
    id: short.id, title, format, difficulty, durationSec, channelName, thumbnailUrl, playback,
    lines: short.lines.map(line => ({ idx: line.idx, startMs: line.startMs, endMs: line.endMs, jp: line.jp, romaji: line.romaji, uz: line.uz })),
  };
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
  const [items, total, byStatus, pendingWords] = await Promise.all([
    prisma.shortVideo.findMany({
      where, orderBy: { updatedAt: 'desc' }, skip: (query.page - 1) * query.limit, take: query.limit,
      include: { _count: { select: { lines: true, questions: true } } },
    }),
    prisma.shortVideo.count({ where }),
    prisma.shortVideo.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.wordCandidate.count({ where: { status: 'PENDING' } }),
  ]);
  // Per video: tappable words, words still under review, untranslated lines.
  const counts = items.length ? await prisma.$queryRaw<{ short_id: string; words: number; pending: number; untranslated: number }[]>`
    SELECT l.short_id, (COUNT(w.word_id) + COUNT(w.candidate_id))::int AS words, COUNT(w.candidate_id)::int AS pending,
           COUNT(DISTINCT CASE WHEN l.uz = '' THEN l.id END)::int AS untranslated
    FROM short_lines l LEFT JOIN short_line_words w ON w.line_id = l.id
    WHERE l.short_id IN (${Prisma.join(items.map(s => s.id))})
    GROUP BY l.short_id` : [];
  const countOf = new Map(counts.map(c => [c.short_id, c]));
  const statusCount = (status: string) => byStatus.find(b => b.status === status)?._count._all ?? 0;
  return {
    items: items.map(s => ({
      ...summaryDto(s), externalId: s.externalId, status: s.status, brokenReason: s.brokenReason, checkedAt: s.checkedAt, publishedAt: s.publishedAt, updatedAt: s.updatedAt,
      lineCount: s._count.lines, questionCount: s._count.questions,
      wordCount: countOf.get(s.id)?.words ?? 0, pendingWords: countOf.get(s.id)?.pending ?? 0, untranslated: countOf.get(s.id)?.untranslated ?? 0,
    })),
    total, page: query.page,
    stats: { published: statusCount('PUBLISHED'), draft: statusCount('DRAFT'), broken: statusCount('BROKEN'), pendingWords },
  };
}

export async function adminGet(id: string) {
  const short = await prisma.shortVideo.findUnique({ where: { id }, include: detailInclude });
  if (!short) throw createError('Video topilmadi.', 404);
  return { ...adminDetailDto(short), externalId: short.externalId, startSec: short.startSec, endSec: short.endSec, status: short.status, brokenReason: short.brokenReason, checkedAt: short.checkedAt, publishedAt: short.publishedAt };
}

export async function prepare(input: ShortInput, currentId?: string) {
  const { externalId, problems } = shortInputProblems(input);
  if (!externalId || problems.length) throw createError(problems.slice(0, 3).join(' '), 400);
  const duplicate = await prisma.shortVideo.findFirst({
    where: { provider: input.provider, externalId, startSec: input.startSec ?? null, ...(currentId && { id: { not: currentId } }) },
    select: { id: true },
  });
  if (duplicate) throw createError('Bu video (shu bo‘lagi bilan) allaqachon qo‘shilgan.', 409);
  const wordIds = [...new Set(input.lines.flatMap(l => l.words.flatMap(w => (w.wordId ? [w.wordId] : []))))];
  if (wordIds.length) {
    // Only official dictionary cards: a learner's private card never goes into a video.
    const found = await prisma.word.count({ where: { id: { in: wordIds }, isUserCreated: false } });
    if (found !== wordIds.length) throw createError('Bog‘langan so‘zlardan biri lug‘at bazasida topilmadi.', 400);
  }
  const candidateIds = [...new Set(input.lines.flatMap(l => l.words.flatMap(w => (w.candidateId ? [w.candidateId] : []))))];
  if (candidateIds.length) {
    const found = await prisma.wordCandidate.count({ where: { id: { in: candidateIds }, status: 'PENDING' } });
    if (found !== candidateIds.length) throw createError('Yangi so‘z nomzodlaridan biri topilmadi yoki allaqachon ko‘rib chiqilgan.', 400);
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

/** One piece of a line as stored (shared with the package import). */
export function lineWordData(w: ShortInput['lines'][number]['words'][number]) {
  return {
    wordId: w.wordId ?? null, candidateId: w.candidateId ?? null, surface: w.surface, charStart: w.charStart, charEnd: w.charEnd,
    formNote: w.formNote || null, startMs: w.startMs ?? null, endMs: w.endMs ?? null, note: w.note || null,
  };
}

function linesCreate(input: ShortInput) {
  return input.lines.map((line, idx) => ({
    idx, startMs: line.startMs, endMs: line.endMs, jp: line.jp, kana: line.kana, romaji: line.romaji ?? null, uz: line.uz,
    furigana: line.furigana?.length ? line.furigana : Prisma.DbNull, grammar: line.grammar ?? null, shadowing: line.shadowing,
    words: { create: line.words.map(lineWordData) },
  }));
}

export function questionsCreate(input: ShortInput) {
  return input.questions.map((q, idx) => ({ idx, prompt: q.prompt, choices: q.choices, correctIdx: q.correctIdx, lineIdx: q.lineIdx ?? null }));
}

export function metaData(input: ShortInput, resolved: { externalId: string; channelName: string | null; thumbnailUrl: string | null }) {
  return {
    provider: input.provider, externalId: resolved.externalId, format: input.format, title: input.title,
    difficulty: input.difficulty, topic: input.topic ?? null,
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
      questions: { create: questionsCreate(input) },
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
        questions: { create: questionsCreate(input) },
      },
    });
  });
  return adminGet(id);
}

export async function adminPublish(id: string) {
  const short = await prisma.shortVideo.findUnique({ where: { id }, include: { _count: { select: { lines: true } } } });
  if (!short) throw createError('Video topilmadi.', 404);
  if (!short._count.lines) throw createError('Nashrdan oldin kamida bitta subtitr gapini qo‘shing.', 400);
  const [untranslated, pendingWords] = await Promise.all([
    prisma.shortLine.count({ where: { shortId: id, uz: '' } }),
    prisma.shortLineWord.count({ where: { line: { shortId: id }, candidateId: { not: null } } }),
  ]);
  if (untranslated) throw createError(`${untranslated} ta gapda o‘zbekcha tarjima yo‘q.`, 400);
  if (pendingWords) throw createError(`${pendingWords} ta so‘z hali tasdiqlanmagan: «Yangi so‘zlar» bo‘limida ko‘rib chiqing.`, 400);
  const check = await checkYoutube(short.externalId);
  if (!check.ok) throw createError(check.message, 400);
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
  // New words this video brought in and nobody reviewed yet go with it, unless another video uses them too.
  const pending = await prisma.wordCandidate.findMany({ where: { shortId: id, status: 'PENDING' }, select: { id: true } });
  const deleted = await prisma.$transaction(async tx => {
    const result = await tx.shortVideo.deleteMany({ where: { id } });
    if (result.count && pending.length) await tx.wordCandidate.deleteMany({ where: { id: { in: pending.map(c => c.id) }, status: 'PENDING', links: { none: {} } } });
    return result;
  });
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
