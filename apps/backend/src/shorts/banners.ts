import { z } from 'zod';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';

/** The rotating banner at the top of the app's Darslar tab. */

export const bannerSchema = z.object({
  eyebrow: z.string().trim().max(40).optional().nullable(),
  title: z.string().trim().min(1).max(80),
  detail: z.string().trim().max(120).optional().nullable(),
  imageUrl: z.string().trim().url().max(500).optional().nullable(),
  shortId: z.string().min(1).max(64).optional().nullable(),
  sortOrder: z.number().int().min(0).max(1000).default(0),
  active: z.boolean().default(true),
  startsAt: z.coerce.date().optional().nullable(),
  endsAt: z.coerce.date().optional().nullable(),
}).refine(b => !b.startsAt || !b.endsAt || b.endsAt > b.startsAt, { message: 'Tugash sanasi boshlanishdan keyin bo‘lsin.' });
export type BannerInput = z.infer<typeof bannerSchema>;

/** Live banners only: active, inside their dates, and pointing at a published video (or none). */
export async function liveBanners(now = new Date()) {
  const rows = await prisma.shortBanner.findMany({
    where: {
      active: true,
      AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }],
      OR: [{ shortId: null }, { short: { status: 'PUBLISHED' } }],
    },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    take: 8,
    include: { short: { select: { format: true, difficulty: true, durationSec: true, thumbnailUrl: true, externalId: true } } },
  });
  // The video behind the banner: its picture, level and length are drawn on the card.
  return {
    items: rows.map(b => ({
      id: b.id, eyebrow: b.eyebrow, title: b.title, detail: b.detail, imageUrl: b.imageUrl, shortId: b.shortId,
      short: b.short ? { format: b.short.format, difficulty: b.short.difficulty, durationSec: b.short.durationSec, thumbnailUrl: b.short.thumbnailUrl ?? `https://i.ytimg.com/vi/${b.short.externalId}/hqdefault.jpg` } : null,
    })),
  };
}

export async function adminBanners() {
  const rows = await prisma.shortBanner.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }], include: { short: { select: { id: true, title: true, status: true, thumbnailUrl: true, externalId: true } } } });
  // The picture the app shows: the banner's own, else the video's thumbnail.
  return { items: rows.map(({ short, ...b }) => ({ ...b, short: short ? { id: short.id, title: short.title, status: short.status, thumbnailUrl: short.thumbnailUrl ?? `https://i.ytimg.com/vi/${short.externalId}/hqdefault.jpg` } : null })) };
}

async function checkTarget(shortId?: string | null) {
  if (!shortId) return;
  const short = await prisma.shortVideo.findUnique({ where: { id: shortId }, select: { id: true } });
  if (!short) throw createError('Banner ochadigan video topilmadi.', 400);
}

export async function createBanner(input: BannerInput) {
  await checkTarget(input.shortId);
  return prisma.shortBanner.create({ data: { ...input, shortId: input.shortId ?? null } });
}

export async function updateBanner(id: string, input: BannerInput) {
  await checkTarget(input.shortId);
  const updated = await prisma.shortBanner.updateMany({ where: { id }, data: { ...input, shortId: input.shortId ?? null } });
  if (!updated.count) throw createError('Banner topilmadi.', 404);
  return prisma.shortBanner.findUnique({ where: { id } });
}

export async function deleteBanner(id: string) {
  const deleted = await prisma.shortBanner.deleteMany({ where: { id } });
  if (!deleted.count) throw createError('Banner topilmadi.', 404);
  return { deleted: true };
}
