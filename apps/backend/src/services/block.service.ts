import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';

/**
 * Blocking another learner (Apple guideline 1.2).
 *
 * The app has no messages or comments, so a block means "stop showing me this
 * person": their public profile, shared books and topics, author-list entry and
 * leaderboard row disappear for the blocker. It is one-way and silent — the
 * blocked learner is not told. Blocking is separate from reporting; the app
 * offers both from the same menu.
 */

/** Ids of the learners this viewer has blocked (empty for a signed-out viewer). */
export const blockedIdsFor = async (viewerId?: string): Promise<string[]> => {
  if (!viewerId) return [];
  const rows = await prisma.userBlock.findMany({ where: { blockerId: viewerId }, select: { blockedId: true } });
  return rows.map((row) => row.blockedId);
};

export const isBlockedBy = async (viewerId: string | undefined, userId: string): Promise<boolean> =>
  !!viewerId && !!(await prisma.userBlock.findUnique({ where: { blockerId_blockedId: { blockerId: viewerId, blockedId: userId } } }));

export const blockUser = async (blockerId: string, username: string) => {
  const target = await prisma.user.findUnique({ where: { username }, select: { id: true, username: true } });
  if (!target) throw createError('Foydalanuvchi topilmadi', 404);
  if (target.id === blockerId) throw createError('O‘zingizni bloklab bo‘lmaydi.', 400);
  await prisma.userBlock.upsert({
    where: { blockerId_blockedId: { blockerId, blockedId: target.id } },
    create: { blockerId, blockedId: target.id },
    update: {},
  });
  return { blocked: true, username: target.username };
};

export const unblockUser = async (blockerId: string, username: string) => {
  const target = await prisma.user.findUnique({ where: { username }, select: { id: true, username: true } });
  if (!target) throw createError('Foydalanuvchi topilmadi', 404);
  await prisma.userBlock.deleteMany({ where: { blockerId, blockedId: target.id } });
  return { blocked: false, username: target.username };
};

/** The blocker's list, newest first, for the "Bloklanganlar" screen. */
export const listBlocked = async (blockerId: string) => {
  const rows = await prisma.userBlock.findMany({
    where: { blockerId },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true, blocked: { select: { id: true, username: true, avatarUrl: true } } },
  });
  return rows.map((row) => ({ ...row.blocked, blockedAt: row.createdAt }));
};
