import { Prisma } from '@prisma/client';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { assertCourseStaff } from './service';
import { courseExpiry } from './policy';

/** Future verified Click callbacks call this inside their payment transaction. */
export async function grantPaidCourseInTransaction(db: Prisma.TransactionClient, opts: { courseId: string; userId: string; months: number; externalId: string; actorId?: string; now?: Date }) {
  const now = opts.now ?? new Date();
  if (!Number.isInteger(opts.months) || opts.months < 1 || opts.months > 24 || !opts.externalId.trim()) throw createError('Kurs muddati yoki tranzaksiya IDsi noto‘g‘ri.', 400);
  const reference = `course-paid:${opts.courseId}:${opts.externalId}`;
  // A caller must verify the provider signature/amount before calling this.
  await db.$queryRaw`SELECT "id" FROM "courses" WHERE "id" = ${opts.courseId} FOR UPDATE`;
  await db.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${opts.userId} FOR UPDATE`;
  const previousGrant = await db.premiumGrant.findUnique({ where: { externalId: reference } });
  if (previousGrant) {
    if (previousGrant.userId !== opts.userId) throw createError('Tranzaksiya boshqa akkauntga tegishli.', 409);
    return { duplicate: true, expiresAt: previousGrant.expiresAt };
  }
  const course = await db.course.findUnique({ where: { id: opts.courseId } });
  if (!course || course.archivedAt) throw createError('Kurs mavjud emas.', 404);
  const previous = await db.courseEnrollment.findUnique({ where: { courseId_userId: { courseId: opts.courseId, userId: opts.userId } } });
  const base = previous && !previous.revokedAt && previous.expiresAt > now ? previous.expiresAt : now;
  const expiresAt = courseExpiry(base, opts.months);
  await writeAccessAndPremium(db, { ...opts, now, expiresAt, reference, source: 'PAID', note: `${opts.months} oylik kurs va KitsuGO Premium` });
  return { duplicate: false, expiresAt };
}

async function writeAccessAndPremium(db: Prisma.TransactionClient, opts: { courseId: string; userId: string; expiresAt: Date; reference: string; actorId?: string; now: Date; source: string; note: string }) {
  const user = await db.user.findUnique({ where: { id: opts.userId }, select: { id: true, tier: true, premiumUntil: true } });
  if (!user) throw createError('O‘quvchi topilmadi.', 404);
  const lifetime = user.tier !== 'FREE' && user.premiumUntil === null;
  const effectiveUntil = lifetime ? null : user.premiumUntil && user.premiumUntil > opts.expiresAt ? user.premiumUntil : opts.expiresAt;
  await db.user.update({ where: { id: user.id }, data: { tier: 'PREMIUM', premiumUntil: effectiveUntil } });
  await db.premiumGrant.create({ data: { userId: user.id, expiresAt: opts.expiresAt, source: opts.reference.startsWith('course-paid:') ? 'CLICK' : 'ADMIN', externalId: opts.reference, grantedById: opts.actorId ?? null, note: opts.note } });
  await db.courseEnrollment.upsert({ where: { courseId_userId: { courseId: opts.courseId, userId: user.id } }, create: { courseId: opts.courseId, userId: user.id, startsAt: opts.now, expiresAt: opts.expiresAt, externalId: opts.reference, source: opts.source }, update: { expiresAt: opts.expiresAt, startsAt: opts.now, revokedAt: null, externalId: opts.reference, source: opts.source } });
  await db.courseAudit.create({ data: { courseId: opts.courseId, actorId: opts.actorId ?? null, action: 'GRANT_ACCESS', targetId: user.id, reason: opts.note, details: { source: opts.source, expiresAt: opts.expiresAt.toISOString(), externalId: opts.reference } } });
}

export async function grantTrial(actorId: string, courseId: string, studentId: string, days: number, requestId: string, reason: string) {
  if (!Number.isInteger(days) || days < 1 || days > 14) throw createError('Sinov muddati 1–14 kun bo‘lishi kerak.', 400);
  return prisma.$transaction(async db => {
    await db.$queryRaw`SELECT "id" FROM "courses" WHERE "id" = ${courseId} FOR UPDATE`;
    await assertCourseStaff(courseId, actorId, 'trial', db);
    await db.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${studentId} FOR UPDATE`;
    const reference = `course-trial:${courseId}:${requestId}`;
    const prior = await db.premiumGrant.findUnique({ where: { externalId: reference } });
    if (prior) {
      if (prior.userId !== studentId) throw createError('So‘rov boshqa o‘quvchiga tegishli.', 409);
      return { duplicate: true, expiresAt: prior.expiresAt };
    }
    const now = new Date();
    const previous = await db.courseEnrollment.findUnique({ where: { courseId_userId: { courseId, userId: studentId } } });
    const trialExpiry = new Date(now.getTime() + days * 86_400_000);
    const expiresAt = previous && !previous.revokedAt && previous.expiresAt > trialExpiry ? previous.expiresAt : trialExpiry;
    await writeAccessAndPremium(db, { courseId, userId: studentId, actorId, expiresAt, reference, source: previous && !previous.revokedAt && previous.expiresAt > now ? previous.source : 'TRIAL', now, note: reason });
    return { duplicate: false, expiresAt };
  });
}
