import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { removeOwnedProfileImage } from './profile-image.service';

export async function setProfileGifPermission(userId: string, adminId: string, enabled: boolean, note?: string) {
  const result = await prisma.$transaction(async tx => {
    const admin = await tx.user.findUnique({ where: { id: adminId }, select: { role: true } });
    if (admin?.role !== 'ADMIN') throw createError('Admin ruxsati kerak.', 403);
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
    const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true, username: true, profileGifEnabled: true, avatarUrl: true, coverUrl: true } });
    if (!user) throw createError('Foydalanuvchi topilmadi.', 404);
    const removed = !enabled ? [user.avatarUrl, user.coverUrl].filter((url): url is string => !!url?.startsWith(`/api/profile/media/${userId}/`) && url.endsWith('.gif')) : [];
    const updated = await tx.user.update({ where: { id: userId }, data: {
      profileGifEnabled: enabled,
      ...(!enabled && user.avatarUrl?.endsWith('.gif') ? { avatarUrl: null } : {}),
      ...(!enabled && user.coverUrl?.endsWith('.gif') ? { coverUrl: null } : {}),
    }, select: { id: true, username: true, profileGifEnabled: true } });
    if (user.profileGifEnabled !== enabled) await tx.profileGifPermissionChange.create({ data: { userId, enabled, changedById: adminId, note: note?.trim() || null } });
    return { user: updated, removed };
  });
  for (const url of result.removed) await removeOwnedProfileImage(userId, url);
  return result.user;
}

export const profileGifHistory = (userId: string) => prisma.profileGifPermissionChange.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 30, include: { changedBy: { select: { username: true } } } });
