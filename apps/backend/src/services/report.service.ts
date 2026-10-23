import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { changeProfileImage } from './profile-image.service';

/** AI_TURN is one Sensei AI reply, reported by the learner it was said to. */
export const REPORT_TARGETS = ['TOPIC', 'BOOK', 'USER', 'AI_TURN'] as const;
export const REPORT_REASONS = ['SPAM', 'OFFENSIVE', 'INAPPROPRIATE_IMAGE', 'WRONG_CONTENT', 'OTHER'] as const;
export const REPORT_STATUSES = ['OPEN', 'RESOLVED', 'DISMISSED'] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];
export type ReportReason = (typeof REPORT_REASONS)[number];
export type ReportStatus = (typeof REPORT_STATUSES)[number];

/**
 * What an admin can do while closing a report:
 *   HIDE         — take the topic or book out of public view (it stays with its author);
 *   CLEAR_IMAGES — remove a profile's photo and cover.
 * Deleting the whole account stays on the Users page, where it already lives.
 */
export type ReportAction = 'NONE' | 'HIDE' | 'CLEAR_IMAGES';

interface TargetOwner { authorId: string | null; snapshot?: string }

/** The reported thing must be something the reporter could actually see. */
async function findTarget(type: ReportTarget, id: string, reporterId: string): Promise<TargetOwner | null> {
  if (type === 'AI_TURN') {
    // Only the learner's own conversation; the reply text is kept with the
    // report because deleting the conversation later erases it.
    const turn = await prisma.aiTurn.findFirst({
      where: { id, status: 'DONE', session: { userId: reporterId } },
      select: { reply: true, session: { select: { personaId: true, adult: true } } },
    });
    return turn ? { authorId: null, snapshot: `[${turn.session.personaId}${turn.session.adult ? ', 18+' : ''}] ${turn.reply}`.slice(0, 1500) } : null;
  }
  if (type === 'TOPIC') {
    const topic = await prisma.topic.findUnique({ where: { id }, select: { authorId: true, isPublic: true } });
    return topic && (topic.isPublic || topic.authorId === null) ? { authorId: topic.authorId } : null;
  }
  if (type === 'BOOK') {
    const book = await prisma.book.findUnique({ where: { id }, select: { authorId: true, isPublic: true } });
    return book && (book.isPublic || book.authorId === null) ? { authorId: book.authorId } : null;
  }
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  return user ? { authorId: user.id } : null;
}

export async function createReport(
  reporterId: string,
  input: { targetType: ReportTarget; targetId: string; reason: ReportReason; details?: string | null },
) {
  const target = await findTarget(input.targetType, input.targetId, reporterId);
  if (!target) throw createError('Shikoyat qilinayotgan kontent topilmadi.', 404);
  if (target.authorId === reporterId) throw createError('O‘z kontentingizga shikoyat qilib bo‘lmaydi.', 400);

  const note = input.details?.trim() || null;
  const details = target.snapshot ? `Sensei javobi: «${target.snapshot}»${note ? `\n\nIzoh: ${note}` : ''}` : note;
  // One open report per learner per item: a second tap updates it instead of
  // piling up duplicates in the admin's queue.
  const existing = await prisma.contentReport.findFirst({
    where: { reporterId, targetType: input.targetType, targetId: input.targetId, status: 'OPEN' },
    select: { id: true },
  });
  if (existing) {
    await prisma.contentReport.update({ where: { id: existing.id }, data: { reason: input.reason, details } });
    return { id: existing.id, updated: true };
  }
  const report = await prisma.contentReport.create({
    data: { reporterId, targetType: input.targetType, targetId: input.targetId, reason: input.reason, details },
    select: { id: true },
  });
  return { id: report.id, updated: false };
}

/** Admin queue, newest first, with a readable summary of each reported item. */
export async function listReports(status: ReportStatus | 'ALL', page: number, limit: number) {
  const where = status === 'ALL' ? {} : { status };
  const [reports, total, openCount] = await Promise.all([
    prisma.contentReport.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: { reporter: { select: { id: true, username: true } } },
    }),
    prisma.contentReport.count({ where }),
    prisma.contentReport.count({ where: { status: 'OPEN' } }),
  ]);

  const ids = (type: ReportTarget) => [...new Set(reports.filter((r) => r.targetType === type).map((r) => r.targetId))];
  const [topics, books, users, turns, openPerTarget] = await Promise.all([
    prisma.topic.findMany({
      where: { id: { in: ids('TOPIC') } },
      select: { id: true, name: true, isPublic: true, author: { select: { id: true, username: true } } },
    }),
    prisma.book.findMany({
      where: { id: { in: ids('BOOK') } },
      select: { id: true, title: true, isPublic: true, author: { select: { id: true, username: true } } },
    }),
    prisma.user.findMany({
      where: { id: { in: ids('USER') } },
      select: { id: true, username: true, avatarUrl: true, coverUrl: true },
    }),
    prisma.aiTurn.findMany({
      where: { id: { in: ids('AI_TURN') } },
      select: { id: true, session: { select: { personaId: true, user: { select: { username: true } } } } },
    }),
    prisma.contentReport.groupBy({
      by: ['targetType', 'targetId'],
      where: { status: 'OPEN', targetId: { in: reports.map((r) => r.targetId) } },
      _count: { _all: true },
    }),
  ]);
  const topicMap = new Map(topics.map((t) => [t.id, t]));
  const bookMap = new Map(books.map((b) => [b.id, b]));
  const userMap = new Map(users.map((u) => [u.id, u]));
  const turnMap = new Map(turns.map((t) => [t.id, t]));
  const openMap = new Map(openPerTarget.map((g) => [`${g.targetType}:${g.targetId}`, g._count._all]));

  const data = reports.map((report) => {
    let target: { title: string; author: string | null; isPublic: boolean | null; avatarUrl?: string | null; coverUrl?: string | null } | null = null;
    if (report.targetType === 'TOPIC') {
      const t = topicMap.get(report.targetId);
      if (t) target = { title: t.name, author: t.author?.username ?? null, isPublic: t.isPublic };
    } else if (report.targetType === 'BOOK') {
      const b = bookMap.get(report.targetId);
      if (b) target = { title: b.title, author: b.author?.username ?? null, isPublic: b.isPublic };
    } else if (report.targetType === 'AI_TURN') {
      const t = turnMap.get(report.targetId);
      if (t) target = { title: `Sensei AI javobi · ${t.session.personaId}`, author: null, isPublic: null };
    } else {
      const u = userMap.get(report.targetId);
      if (u) target = { title: u.username, author: u.username, isPublic: null, avatarUrl: u.avatarUrl, coverUrl: u.coverUrl };
    }
    return {
      id: report.id,
      targetType: report.targetType,
      targetId: report.targetId,
      reason: report.reason,
      details: report.details,
      status: report.status,
      adminNote: report.adminNote,
      createdAt: report.createdAt,
      resolvedAt: report.resolvedAt,
      reporter: report.reporter,
      target,
      openReportsForTarget: openMap.get(`${report.targetType}:${report.targetId}`) ?? 0,
    };
  });

  return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit), openCount } };
}

export async function resolveReport(
  adminId: string,
  reportId: string,
  input: { status: Exclude<ReportStatus, 'OPEN'>; action: ReportAction; adminNote?: string | null },
) {
  const report = await prisma.contentReport.findUnique({ where: { id: reportId } });
  if (!report) throw createError('Shikoyat topilmadi.', 404);

  if (input.action === 'HIDE') {
    if (report.targetType === 'TOPIC') {
      await prisma.topic.updateMany({ where: { id: report.targetId, authorId: { not: null } }, data: { isPublic: false } });
    } else if (report.targetType === 'BOOK') {
      await prisma.book.updateMany({ where: { id: report.targetId, authorId: { not: null } }, data: { isPublic: false } });
    } else {
      throw createError('Profilni yashirib bo‘lmaydi. Rasmlarni olib tashlang yoki hisobni Foydalanuvchilar sahifasidan o‘chiring.', 400);
    }
  } else if (input.action === 'CLEAR_IMAGES') {
    if (report.targetType !== 'USER') throw createError('Rasmlarni faqat profil shikoyatida olib tashlash mumkin.', 400);
    await changeProfileImage(report.targetId, 'avatar', null);
    await changeProfileImage(report.targetId, 'cover', null);
  }

  const data = {
    status: input.status,
    adminNote: input.adminNote?.trim() || null,
    resolvedById: adminId,
    resolvedAt: new Date(),
  };
  // Acting on the content settles every open report about it, not just this one.
  if (input.action !== 'NONE') {
    await prisma.contentReport.updateMany({
      where: { targetType: report.targetType, targetId: report.targetId, status: 'OPEN' },
      data,
    });
  } else {
    await prisma.contentReport.update({ where: { id: reportId }, data });
  }
  return { ok: true };
}
