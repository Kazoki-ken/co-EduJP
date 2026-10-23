import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { assertLoginSession } from '../services/single-session.service';
import { assertCourseStaff } from './service';

type Actor = { id: string; sessionId?: string };
const expoToken = z.string().regex(/^(ExpoPushToken|ExponentPushToken)\[[A-Za-z0-9_-]{10,200}\]$/);
const ticketSchema = z.object({ data: z.array(z.object({ status: z.enum(['ok', 'error']), id: z.string().optional(), details: z.object({ error: z.string().optional() }).optional() })).optional() });
const receiptSchema = z.object({ data: z.record(z.object({ status: z.enum(['ok', 'error']), details: z.object({ error: z.string().optional() }).optional() })).optional() });
export function pushEnabled() { return process.env.COURSE_PUSH_ENABLED === 'true' && process.env.COURSES_ENABLED === 'true' && process.env.AUTH_SINGLE_SESSION_ENABLED === 'true'; }
function validTimeZone(zone: string) { try { new Intl.DateTimeFormat('en-US', { timeZone: zone }).format(); return true; } catch { return false; } }
export function localPushTime(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const get = (part: string) => parts.find(item => item.type === part)?.value ?? '';
  return { day: `${get('year')}-${get('month')}-${get('day')}`, minute: Number(get('hour')) * 60 + Number(get('minute')) };
}
async function courseWithAccess(userId: string, slug: string) {
  const course = await prisma.course.findUnique({ where: { slug }, select: { id: true, publishedAt: true, archivedAt: true } });
  if (!course?.publishedAt || course.archivedAt) throw createError('Kurs hali mavjud emas.', 404);
  const enrollment = await prisma.courseEnrollment.findUnique({ where: { courseId_userId: { courseId: course.id, userId } } });
  const now = new Date();
  return { course, enrolled: !!enrollment && !enrollment.revokedAt && enrollment.startsAt <= now && enrollment.expiresAt > now };
}
export async function getReminderPreference(actor: Actor, slug: string) {
  const { course, enrolled } = await courseWithAccess(actor.id, slug);
  const preference = await prisma.courseReminderPreference.findUnique({ where: { courseId_userId: { courseId: course.id, userId: actor.id } } });
  return { enabled: !!preference?.enabled, minuteOfDay: preference?.minuteOfDay ?? 1140, timeZone: preference?.timeZone ?? 'Asia/Tashkent', enrolled, needsDeviceRegistration: !!preference?.enabled && preference.loginSessionId !== actor.sessionId };
}
export async function updateReminderPreference(actor: Actor, slug: string, data: { enabled: boolean; minuteOfDay: number; timeZone: string; expoToken?: string }) {
  if (!Number.isInteger(data.minuteOfDay) || data.minuteOfDay < 0 || data.minuteOfDay > 1439 || !validTimeZone(data.timeZone) || data.timeZone.length > 80) throw createError('Eslatma vaqti yoki mintaqasi noto‘g‘ri.', 400);
  if (data.enabled && (!actor.sessionId || !data.expoToken || !expoToken.safeParse(data.expoToken).success)) throw createError('Eslatma uchun shu qurilmaning Expo push tokeni kerak.', 400);
  const { course, enrolled } = await courseWithAccess(actor.id, slug);
  if (data.enabled && !enrolled) throw createError('Eslatma uchun faol kursga kirish kerak.', 403);
  await assertLoginSession(actor.id, actor.sessionId);
  await prisma.courseReminderPreference.upsert({ where: { courseId_userId: { courseId: course.id, userId: actor.id } }, create: { courseId: course.id, userId: actor.id, enabled: data.enabled, minuteOfDay: data.minuteOfDay, timeZone: data.timeZone, expoToken: data.enabled ? data.expoToken : null, loginSessionId: data.enabled ? actor.sessionId : null }, update: { enabled: data.enabled, minuteOfDay: data.minuteOfDay, timeZone: data.timeZone, expoToken: data.enabled ? data.expoToken : null, loginSessionId: data.enabled ? actor.sessionId : null } });
  return getReminderPreference(actor, slug);
}
async function stillEligible(courseId: string, userId: string, sessionId: string | null) {
  if (!sessionId) return false;
  const now = new Date();
  const [access, session, preference, course] = await Promise.all([
    prisma.courseEnrollment.findUnique({ where: { courseId_userId: { courseId, userId } } }),
    prisma.loginSession.findUnique({ where: { id: sessionId } }),
    prisma.courseReminderPreference.findUnique({ where: { courseId_userId: { courseId, userId } } }),
    prisma.course.findUnique({ where: { id: courseId }, select: { publishedAt: true, archivedAt: true } }),
  ]);
  return !!course?.publishedAt && !course.archivedAt && !!access && !access.revokedAt && access.startsAt <= now && access.expiresAt > now && !!session && session.userId === userId && !session.revokedAt && session.expiresAt > now && !!preference?.enabled && preference.loginSessionId === sessionId && !!preference.expoToken;
}
export async function queueDailyReminders(now = new Date()) {
  if (!pushEnabled()) return 0;
  const preferences = await prisma.courseReminderPreference.findMany({ where: { enabled: true, expoToken: { not: null } }, select: { courseId: true, userId: true, minuteOfDay: true, timeZone: true, loginSessionId: true } });
  let count = 0;
  for (const pref of preferences) {
    const local = localPushTime(now, pref.timeZone);
    if (local.minute < pref.minuteOfDay || local.minute >= pref.minuteOfDay + 5 || !await stillEligible(pref.courseId, pref.userId, pref.loginSessionId)) continue;
    const courseLessons = await prisma.courseLesson.count({ where: { courseId: pref.courseId } });
    if (!courseLessons || await prisma.courseLessonProgress.count({ where: { userId: pref.userId, lesson: { courseId: pref.courseId }, examAt: { not: null } } }) >= courseLessons) continue;
    const created = await prisma.courseNotification.createMany({ data: [{ courseId: pref.courseId, userId: pref.userId, kind: 'REMINDER', dedupeKey: local.day }], skipDuplicates: true });
    count += created.count;
  }
  return count;
}
export async function queueReleaseNotice(actorId: string, courseId: string, releaseVersion: number, reason: string) {
  if (!pushEnabled()) throw createError('Push xizmati hali ishga tushirilmagan.', 503);
  await assertCourseStaff(courseId, actorId, 'manageStaff');
  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { releaseVersion: true, publishedAt: true, archivedAt: true } });
  if (!course?.publishedAt || course.archivedAt || course.releaseVersion !== releaseVersion) throw createError('Nashr versiyasi mos emas.', 409);
  const prefs = await prisma.courseReminderPreference.findMany({ where: { courseId, enabled: true, expoToken: { not: null } }, select: { userId: true, loginSessionId: true } });
  const eligible: string[] = [];
  for (const pref of prefs) if (await stillEligible(courseId, pref.userId, pref.loginSessionId)) eligible.push(pref.userId);
  return prisma.$transaction(async db => {
    await db.$queryRaw`SELECT "id" FROM "courses" WHERE "id" = ${courseId} FOR SHARE`;
    const current = await db.course.findUnique({ where: { id: courseId }, select: { releaseVersion: true, publishedAt: true, archivedAt: true } });
    if (!current?.publishedAt || current.archivedAt || current.releaseVersion !== releaseVersion) throw createError('Nashr versiyasi o‘zgargan.', 409);
    const result = await db.courseNotification.createMany({ data: eligible.map(userId => ({ courseId, userId, kind: 'RELEASE', dedupeKey: String(releaseVersion) })), skipDuplicates: true });
    await db.courseAudit.create({ data: { courseId, actorId, action: 'QUEUE_RELEASE_PUSH', targetId: courseId, reason, details: { releaseVersion, queued: result.count } as Prisma.InputJsonValue } });
    return { queued: result.count, releaseVersion };
  });
}
async function expoPost(endpoint: 'send' | 'getReceipts', body: unknown) {
  const response = await fetch(`https://exp.host/--/api/v2/push/${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(process.env.EXPO_PUSH_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_PUSH_ACCESS_TOKEN}` } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Expo push ${endpoint}: HTTP ${response.status}`);
  return response.json() as Promise<unknown>;
}
/** Claim one row at a time. An uncertain transport result stays UNKNOWN to avoid a duplicate notification. */
export async function deliverCourseNotifications(limit = 50) {
  if (!pushEnabled()) return 0;
  // A worker can stop after claiming a row, including after Expo accepted it.
  // Mark old claims uncertain instead of retrying and potentially sending twice.
  await prisma.courseNotification.updateMany({ where: { state: 'SENDING', retryAt: { lt: new Date(Date.now() - 15 * 60_000) } }, data: { state: 'UNKNOWN', errorCode: 'WORKER_INTERRUPTED' } });
  const pending = await prisma.courseNotification.findMany({ where: { state: 'PENDING', retryAt: { lte: new Date() } }, orderBy: { createdAt: 'asc' }, take: Math.min(limit, 50) });
  let processed = 0;
  const accepted: { notice: typeof pending[number]; token: string }[] = [];
  for (const notice of pending) {
    const claim = await prisma.courseNotification.updateMany({ where: { id: notice.id, state: 'PENDING' }, data: { state: 'SENDING', attempts: { increment: 1 } } });
    if (!claim.count) continue;
    processed++;
    const pref = await prisma.courseReminderPreference.findUnique({ where: { courseId_userId: { courseId: notice.courseId, userId: notice.userId } } });
    if (!pref?.expoToken || !await stillEligible(notice.courseId, notice.userId, pref.loginSessionId)) { await prisma.courseNotification.update({ where: { id: notice.id }, data: { state: 'SKIPPED', errorCode: 'INELIGIBLE' } }); continue; }
    accepted.push({ notice, token: pref.expoToken });
  }
  if (!accepted.length) return processed;
  try {
    const payloads = accepted.map(({ notice, token }) => ({ to: token, title: notice.kind === 'RELEASE' ? 'Yangi darslar tayyor' : 'Darsni davom ettiring', body: notice.kind === 'RELEASE' ? 'KitsuGO’dagi yangilangan N5 darslarini ko‘ring.' : 'Bugun yana bir bosqichni bosib o‘ting.', data: { route: '/lessons' }, sound: 'default', channelId: 'course-reminders' }));
    const tickets = ticketSchema.parse(await expoPost('send', payloads)).data;
    if (!tickets || tickets.length !== accepted.length) throw new Error('Expo ticket count mismatch');
    for (const [index, { notice, token }] of accepted.entries()) {
      const ticket = tickets[index], sentTokenHash = createHash('sha256').update(token).digest('hex');
      await prisma.courseNotification.update({ where: { id: notice.id }, data: ticket.status === 'ok' && ticket.id ? { state: 'SENT', sentAt: new Date(), providerTicketId: ticket.id, sentTokenHash } : { state: 'FAILED', errorCode: ticket.details?.error ?? 'NO_TICKET', sentTokenHash } });
      if (ticket.details?.error === 'DeviceNotRegistered') await prisma.courseReminderPreference.updateMany({ where: { courseId: notice.courseId, userId: notice.userId, expoToken: token }, data: { enabled: false, expoToken: null, loginSessionId: null } });
    }
  } catch { await prisma.courseNotification.updateMany({ where: { id: { in: accepted.map(item => item.notice.id) }, state: 'SENDING' }, data: { state: 'UNKNOWN', errorCode: 'TRANSPORT_UNCERTAIN' } }); }
  return processed;
}
export async function checkCoursePushReceipts() {
  if (!pushEnabled()) return 0;
  const now = Date.now();
  const sent = await prisma.courseNotification.findMany({ where: { state: 'SENT', providerTicketId: { not: null }, sentAt: { lte: new Date(now - 15 * 60_000) } }, take: 50 });
  if (!sent.length) return 0;
  try {
    const result = receiptSchema.parse(await expoPost('getReceipts', { ids: sent.map(item => item.providerTicketId) }));
    for (const notice of sent) {
      const receipt = result.data?.[notice.providerTicketId!];
      if (!receipt) { if (notice.sentAt && now - notice.sentAt.getTime() > 24 * 60 * 60_000) await prisma.courseNotification.update({ where: { id: notice.id }, data: { state: 'UNKNOWN', errorCode: 'NO_RECEIPT' } }); continue; }
      await prisma.courseNotification.update({ where: { id: notice.id }, data: { state: receipt.status === 'ok' ? 'DELIVERED' : 'FAILED', errorCode: receipt.details?.error ?? null } });
      if (receipt.details?.error === 'DeviceNotRegistered') {
        const current = await prisma.courseReminderPreference.findUnique({ where: { courseId_userId: { courseId: notice.courseId, userId: notice.userId } } });
        if (current?.expoToken && createHash('sha256').update(current.expoToken).digest('hex') === notice.sentTokenHash) await prisma.courseReminderPreference.updateMany({ where: { courseId: notice.courseId, userId: notice.userId, expoToken: current.expoToken }, data: { enabled: false, expoToken: null, loginSessionId: null } });
      }
    }
    return sent.length;
  } catch { return 0; }
}
