/** Staff-only gateway to an independent learner backend and database.
 * The learner services are reused unchanged; no preview writes use the main DB.
 */
import { createHmac, randomUUID } from 'crypto';
import { Prisma, PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { assertLoginSession } from '../services/single-session.service';
import { assertCourseStaff, validateReferences } from './service';
import { lessonContentSchema } from './content';
import { cleanupStaffPreview } from './preview-cleanup';

type Actor = { id: string; sessionId?: string };
const claimsSchema = z.object({ id: z.string(), sid: z.string(), sourceUid: z.string(), sourceSid: z.string(), courseId: z.string(), purpose: z.enum(['access', 'refresh']) });
export type PreviewClaims = z.infer<typeof claimsSchema>;
let previewDb: PrismaClient | undefined;
export function previewDatabase() {
  const raw = process.env.COURSE_PREVIEW_DATABASE_URL;
  if (!raw) throw createError('Admin sinov muhiti hali sozlanmagan.', 503);
  const url = new URL(raw), live = new URL(process.env.DATABASE_URL!);
  if (url.pathname !== '/edujp_course_preview' || url.username !== 'edujp_preview' || !['127.0.0.1', 'localhost'].includes(url.hostname) || url.href === live.href) throw createError('Sinov bazasi alohida bo‘lishi shart.', 503);
  return previewDb ??= new PrismaClient({ datasources: { db: { url: raw } } });
}
export function previewSecret(purpose: 'gateway' | 'inner' | 'refresh' | 'media') {
  const secret = process.env.COURSE_PREVIEW_SECRET;
  if (!secret || secret.length < 48) throw createError('Admin sinov muhiti kaliti sozlanmagan.', 503);
  return createHmac('sha256', secret).update(`edujp-course-preview:${purpose}`).digest('hex');
}
export function previewTokens(claims: Omit<PreviewClaims, 'purpose'>) {
  const sign = (purpose: PreviewClaims['purpose'], expiresIn: number) => jwt.sign({ ...claims, purpose }, previewSecret('gateway'), { algorithm: 'HS256', audience: 'edujp-staff-preview', issuer: 'edujp', expiresIn });
  return { accessToken: sign('access', 15 * 60), refreshToken: sign('refresh', 2 * 60 * 60) };
}
export async function authorizePreview(value: string, purpose: PreviewClaims['purpose'] = 'access') {
  let claims: PreviewClaims;
  try { claims = claimsSchema.parse(jwt.verify(value, previewSecret('gateway'), { algorithms: ['HS256'], audience: 'edujp-staff-preview', issuer: 'edujp' })); }
  catch { throw createError('Admin sinov sessiyasi tugagan. Sinovni qayta oching.', 401); }
  if (claims.purpose !== purpose) throw createError('Sinov ruxsati mos emas.', 401);
  await assertLoginSession(claims.sourceUid, claims.sourceSid);
  await assertCourseStaff(claims.courseId, claims.sourceUid, 'edit');
  const session = await previewDatabase().loginSession.findUnique({ where: { id: claims.sid } });
  if (!session || session.userId !== claims.id || session.revokedAt || session.expiresAt <= new Date()) throw createError('Sinov sessiyasi yopilgan.', 401);
  const binding = z.object({ sourceUid: z.string(), sourceSid: z.string(), courseId: z.string() }).parse(JSON.parse(session.userAgent!));
  if (binding.sourceUid !== claims.sourceUid || binding.sourceSid !== claims.sourceSid || binding.courseId !== claims.courseId) throw createError('Sinov sessiyasi mos emas.', 401);
  return claims;
}
export function innerPreviewToken(claims: Pick<PreviewClaims, 'id' | 'sid'>) {
  return jwt.sign({ id: claims.id, sid: claims.sid, role: 'USER' }, previewSecret('inner'), { algorithm: 'HS256', expiresIn: 120 });
}
export async function authorizePreviewFile(ticket: string) {
  let proof: { sub: string; sid: string; courseId: string; purpose: string };
  try { proof = z.object({ sub: z.string(), sid: z.string(), courseId: z.string(), purpose: z.literal('COURSE_FILE') }).parse(jwt.verify(ticket, previewSecret('media'), { algorithms: ['HS256'], audience: 'edujp-course-media', issuer: 'edujp' })); }
  catch { throw createError('Sinov fayli ruxsati tugagan.', 401); }
  const session = await previewDatabase().loginSession.findUnique({ where: { id: proof.sid } });
  if (!session || session.userId !== proof.sub || session.revokedAt || session.expiresAt <= new Date()) throw createError('Sinov sessiyasi yopilgan.', 401);
  const binding = JSON.parse(session.userAgent!) as { sourceUid: string; sourceSid: string; courseId: string };
  if (binding.courseId !== proof.courseId) throw createError('Fayl sinov kursiga tegishli emas.', 403);
  await assertLoginSession(binding.sourceUid, binding.sourceSid);
  await assertCourseStaff(binding.courseId, binding.sourceUid, 'edit');
}
const absoluteImage = (url: string | null) => url?.startsWith('/') ? `https://edujp.uz${url}` : url;
export async function startStaffPreview(actor: Actor, courseId: string) {
  await assertCourseStaff(courseId, actor.id, 'edit');
  await assertLoginSession(actor.id, actor.sessionId);
  const source = await prisma.course.findUniqueOrThrow({ where: { id: courseId }, include: { chapters: true, lessons: { orderBy: { position: 'asc' } }, media: true } });
  if (source.slug !== 'n5' || source.archivedAt) throw createError('Faqat faol N5 kursini sinash mumkin.', 400);
  const lessons: (typeof source.lessons)[number][] = [], excluded: { position: number; reason: string }[] = [];
  for (const lesson of source.lessons) {
    try { await validateReferences(prisma, courseId, lessonContentSchema.parse(lesson.draft)); lessons.push(lesson); }
    catch (error) { excluded.push({ position: lesson.position, reason: (error as Error).message }); }
  }
  if (!lessons.length) throw createError('Sinov uchun kamida bitta to‘liq dars kerak: uchta tayyor video, lug‘at mavzusi va imtihon savollari.', 422);
  const topicIds = [...new Set(lessons.flatMap(lesson => lessonContentSchema.parse(lesson.draft).topicIds))];
  const topics = await prisma.topic.findMany({ where: { id: { in: topicIds } }, include: { wordTopics: { include: { word: true } } } });
  const books = await prisma.book.findMany({ where: { id: { in: topics.flatMap(topic => topic.bookId ? [topic.bookId] : []) } } });
  const words = [...new Map(topics.flatMap(topic => topic.wordTopics.map(link => [link.wordId, link.word] as const))).values()];
  const shadow = previewDatabase(), id = `preview_${randomUUID()}`, sid = randomUUID(), now = new Date(), expiresAt = new Date(now.getTime() + 2 * 3600_000);
  await cleanupStaffPreview(shadow, { sourceUid: actor.id, courseId });
  await shadow.$transaction(async db => {
    await db.$executeRaw`SELECT pg_advisory_xact_lock(78432152)`;
    const { chapters: _chapters, lessons: _lessons, media: _media, ...course } = source;
    await db.course.upsert({ where: { id: courseId }, create: { ...course, publishedAt: now, releaseVersion: 1 }, update: { title: source.title, publishedAt: now, requireWordLevel2: source.requireWordLevel2 } });
    for (const book of books) await db.book.upsert({ where: { id: book.id }, create: { ...book, authorId: null, imageUrl: absoluteImage(book.imageUrl) }, update: { title: book.title, authorId: null, imageUrl: absoluteImage(book.imageUrl) } });
    for (const topic of topics) { const { wordTopics: _links, ...data } = topic; await db.topic.upsert({ where: { id: topic.id }, create: { ...data, authorId: null }, update: { ...data, authorId: null } }); }
    for (const word of words) {
      const data = { ...word, authorId: null, imageUrl: absoluteImage(word.imageUrl), kanjiInfo: word.kanjiInfo ?? Prisma.DbNull, additionalExamples: word.additionalExamples ?? Prisma.DbNull, compounds: word.compounds ?? Prisma.DbNull, homonyms: word.homonyms ?? Prisma.DbNull } as Prisma.WordUncheckedCreateInput;
      await db.word.upsert({ where: { id: word.id }, create: data, update: data });
    }
    for (const topic of topics) for (const link of topic.wordTopics) await db.wordTopic.upsert({ where: { wordId_topicId: { wordId: link.wordId, topicId: topic.id } }, create: { wordId: link.wordId, topicId: topic.id }, update: {} });
    for (const chapter of source.chapters) await db.courseChapter.upsert({ where: { id: chapter.id }, create: chapter, update: { title: chapter.title, position: chapter.position } });
    for (const asset of source.media) await db.courseMediaAsset.upsert({ where: { id: asset.id }, create: asset, update: asset });
    // Only full drafts are present in the simulated published map.
    const removed = { courseId, id: { notIn: lessons.map(lesson => lesson.id) } };
    const removedLessons = await db.courseLesson.findMany({ where: removed, select: { id: true } });
    const removedIds = removedLessons.map(lesson => lesson.id);
    if (removedIds.length) {
      await db.courseMixedSession.deleteMany({ where: { lessonId: { in: removedIds } } }); await db.courseExamAttempt.deleteMany({ where: { lessonId: { in: removedIds } } });
      await db.courseLessonProgress.deleteMany({ where: { lessonId: { in: removedIds } } }); await db.courseLessonRevision.deleteMany({ where: { lessonId: { in: removedIds } } }); await db.courseLesson.deleteMany({ where: removed });
    }
    for (const lesson of lessons) await db.courseLesson.upsert({ where: { id: lesson.id }, create: { ...lesson, draft: lesson.draft as Prisma.InputJsonValue, lastEditorId: null, published: lesson.draft as Prisma.InputJsonValue, publishedVersion: lesson.draftVersion }, update: { draft: lesson.draft as Prisma.InputJsonValue, draftVersion: lesson.draftVersion, published: lesson.draft as Prisma.InputJsonValue, publishedVersion: lesson.draftVersion, chapterId: lesson.chapterId, position: lesson.position } });
    await db.user.create({ data: { id, username: `Sinov_${id.slice(-12)}`, role: 'USER', tier: 'PREMIUM', premiumUntil: null, profile: { create: { onboardingCompletedAt: now, firstLessonCompletedAt: now } } } });
    await db.loginSession.create({ data: { id: sid, userId: id, expiresAt, userAgent: JSON.stringify({ sourceUid: actor.id, sourceSid: actor.sessionId!, courseId }) } });
    await db.courseEnrollment.create({ data: { courseId, userId: id, startsAt: now, expiresAt, source: 'STAFF_PREVIEW' } });
  }, { timeout: 60_000 });
  const claims = { id, sid, sourceUid: actor.id, sourceSid: actor.sessionId!, courseId };
  const response = await fetch('http://127.0.0.1:7510/api/auth/me', { headers: { Authorization: `Bearer ${innerPreviewToken(claims)}` }, signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw createError('Sinov ilovasiga ulanib bo‘lmadi.', 503);
  const { user } = await response.json() as { user: unknown };
  return { ...previewTokens(claims), user, lessonCount: lessons.length, excluded, expiresAt, appUrl: '/api/course-preview/app/' };
}
