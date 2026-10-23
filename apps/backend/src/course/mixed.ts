import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { generateSession, submitSession, type SubmitSessionDto } from '../services/game.service';
import { assertLoginSession, singleSessionEnabled } from '../services/single-session.service';
import { lessonContentSchema } from './content';
import { studentMap } from './service';
import { scorePasses } from './policy';
type Actor = { id: string; sessionId?: string };

export async function startCourseMixed(actor: Actor, slug: string, lessonId: string, timezoneOffset: number) {
  const map = await studentMap(actor.id, slug);
  if (!map.lessons.some(lesson => lesson.id === lessonId && lesson.unlocked)) throw createError('Dars qulflangan.', 403);
  const lesson = await prisma.courseLesson.findFirstOrThrow({ where: { id: lessonId, courseId: map.id } });
  const topicIds = lessonContentSchema.parse(lesson.published).topicIds;
  const links = await prisma.wordTopic.findMany({ where: { topicId: { in: topicIds } }, select: { wordId: true } });
  const allowedWordIds = [...new Set(links.map(link => link.wordId))];
  const session = await generateSession({ userId: actor.id, gameType: 'MIXED', allowedWordIds, timezoneOffset });
  await prisma.$transaction(async db => {
    await db.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${actor.id} FOR UPDATE`;
    if (singleSessionEnabled()) await assertLoginSession(actor.id, actor.sessionId, db);
    await db.courseMixedSession.create({ data: { sessionId: session.sessionId, lessonId, userId: actor.id } });
  });
  return { ...session, courseLessonId: lessonId, passPercent: 60 };
}
export async function finishCourseMixed(actor: Actor, input: SubmitSessionDto, timezoneOffset: number) {
  const linked = await prisma.courseMixedSession.findUnique({ where: { sessionId: input.sessionId }, include: { lesson: { include: { course: { select: { slug: true } } } } } });
  if (!linked || linked.userId !== actor.id) throw createError('Bu sessiya sizning kurs darsingizga tegishli emas.', 403);
  const map = await studentMap(actor.id, linked.lesson.course.slug);
  if (!map.lessons.some(lesson => lesson.id === linked.lessonId && lesson.unlocked)) throw createError('Dars qulflangan.', 403);
  const result = await submitSession(actor.id, input, timezoneOffset);
  const passed = scorePasses(result.totalCorrect, result.totalQuestions, 60);
  await prisma.$transaction(async db => {
    await db.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${actor.id} FOR UPDATE`;
    if (singleSessionEnabled()) await assertLoginSession(actor.id, actor.sessionId, db);
    const session = await db.gameSession.findUniqueOrThrow({ where: { id: input.sessionId } });
    if (!session.completed || session.userId !== actor.id || session.gameType !== 'MIXED') throw createError('Yakunlangan aralashma sessiyasi kerak.', 409);
    if (passed) {
      const current = await db.courseLessonProgress.findUnique({ where: { lessonId_userId: { lessonId: linked.lessonId, userId: actor.id } } });
      if (!current?.vocabularyAt) await db.courseLessonProgress.upsert({ where: { lessonId_userId: { lessonId: linked.lessonId, userId: actor.id } }, create: { lessonId: linked.lessonId, userId: actor.id, vocabularyAt: new Date() }, update: { vocabularyAt: new Date() } });
    }
    if (!linked.completedAt) await db.courseMixedSession.update({ where: { sessionId: input.sessionId }, data: { completedAt: new Date() } });
  });
  return { ...result, coursePassed: passed, courseLessonId: linked.lessonId };
}
