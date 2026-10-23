import { Prisma, type CourseExamAttempt } from '@prisma/client';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { assertLoginSession, singleSessionEnabled } from '../services/single-session.service';
import { courseExamContentSchema, lessonContentSchema, publicationProblems, studentQuestion } from './content';
import { completionFromProgress, studentMap } from './service';
import { examAvailable, examDayWindow, EXAM_HEARTBEAT_GRACE_MS, orderedChoices, scorePasses } from './policy';

const snapshotSchema = z.object({ lessonTitle: z.string(), lessonVersion: z.number().int(), sessionId: z.string().nullable(), requestId: z.string(), exam: courseExamContentSchema });
type Snapshot = z.infer<typeof snapshotSchema>;
export const examAnswersSchema = z.record(z.string().min(1).max(80), z.string().min(1).max(80).nullable()).refine(value => Object.keys(value).length <= 300, 'Javoblar juda ko‘p.');
type Answers = z.infer<typeof examAnswersSchema>;
type DB = Prisma.TransactionClient;
type Actor = { id: string; sessionId?: string };
async function lockStudent(db: DB, userId: string) { await db.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE`; }
async function accessStillActive(db: DB, userId: string, courseId: string) {
  const now = new Date();
  const entry = await db.courseEnrollment.findUnique({ where: { courseId_userId: { courseId, userId } } });
  const course = await db.course.findUnique({ where: { id: courseId }, select: { publishedAt: true, archivedAt: true } });
  if (!entry || entry.revokedAt || entry.startsAt > now || entry.expiresAt <= now || !course?.publishedAt || course.archivedAt) throw createError('Kursga faol kirish huquqi kerak.', 403);
}
function validateAnswers(snapshot: Snapshot, answers: Answers) {
  for (const [questionId, choiceId] of Object.entries(answers)) {
    const question = snapshot.exam.questions.find(question => question.id === questionId);
    if (!question || (choiceId !== null && !question.choices.some(choice => choice.id === choiceId))) throw createError('Savol yoki variant shu urinishga tegishli emas.', 400);
  }
}
function summary(attempt: CourseExamAttempt) {
  return { id: attempt.id, lessonId: attempt.lessonId, state: attempt.state, number: attempt.number, correct: attempt.correct, total: attempt.total, percent: attempt.total ? Math.round((attempt.correct ?? 0) / attempt.total * 100) : 0, passed: attempt.state === 'PASSED', reason: attempt.reason, startedAt: attempt.startedAt, deadlineAt: attempt.deadlineAt, finishedAt: attempt.finishedAt, serverNow: new Date() };
}
function deadlineCause(attempt: CourseExamAttempt, now: Date): { reason: 'NETWORK' | 'TIMEOUT'; at: Date } | null {
  const disconnectAt = new Date(attempt.heartbeatAt.getTime() + EXAM_HEARTBEAT_GRACE_MS);
  if (disconnectAt <= now && disconnectAt < attempt.deadlineAt) return { reason: 'NETWORK', at: disconnectAt };
  if (attempt.deadlineAt <= now) return { reason: 'TIMEOUT', at: attempt.deadlineAt };
  return null;
}
async function finish(db: DB, attempt: CourseExamAttempt, reason: string, finishedAt: Date, finalAnswers?: Answers) {
  if (attempt.state !== 'ACTIVE') return attempt;
  const snapshot = snapshotSchema.parse(attempt.snapshot);
  const interrupted = ['NETWORK', 'BACKGROUND', 'SESSION_REPLACED'].includes(reason);
  const answers = examAnswersSchema.parse(attempt.answers);
  if (finalAnswers && !interrupted && reason !== 'TIMEOUT') { validateAnswers(snapshot, finalAnswers); Object.assign(answers, finalAnswers); }
  const total = snapshot.exam.questions.length;
  const correct = interrupted ? 0 : snapshot.exam.questions.filter(question => question.choices.some(choice => choice.correct && choice.id === answers[question.id])).length;
  const passed = !interrupted && scorePasses(correct, total, 80);
  const updated = await db.courseExamAttempt.update({ where: { id: attempt.id }, data: { state: interrupted ? 'INTERRUPTED' : passed ? 'PASSED' : 'FAILED', answers, total, correct, finishedAt, reason } });
  if (passed) {
    const progress = await db.courseLessonProgress.findUnique({ where: { lessonId_userId: { lessonId: attempt.lessonId, userId: attempt.userId } } });
    if (!progress?.examAt) await db.courseLessonProgress.upsert({ where: { lessonId_userId: { lessonId: attempt.lessonId, userId: attempt.userId } }, create: { lessonId: attempt.lessonId, userId: attempt.userId, examAt: finishedAt }, update: { examAt: finishedAt } });
  }
  return updated;
}
async function failures(db: DB, userId: string, lessonId: string, now: Date) {
  const window = examDayWindow(now);
  const failed = await db.courseExamAttempt.count({ where: { userId, lessonId, state: { in: ['FAILED', 'INTERRUPTED'] }, finishedAt: { gte: window.start, lt: window.end } } });
  return { failed, remaining: Math.max(0, 5 - failed), allowed: failed < 5, unlockAt: failed >= 5 ? window.end : null, serverNow: now };
}

export async function examInfo(userId: string, slug: string, lessonId: string) {
  const map = await studentMap(userId, slug); const access = map.lessons.find(lesson => lesson.id === lessonId);
  if (!access?.unlocked) throw createError('Dars qulflangan.', 403);
  const lesson = await prisma.courseLesson.findFirstOrThrow({ where: { id: lessonId, courseId: map.id } });
  const content = lessonContentSchema.parse(lesson.published);
  return { title: content.exam.title, lessonTitle: content.title, minutes: content.exam.minutes, questionCount: content.exam.questions.length, available: access.examAvailable, passPercent: 80, ...await failures(prisma, userId, lessonId, new Date()) };
}
export async function startExam(actor: Actor, slug: string, lessonId: string, requestId: string) {
  const map = await studentMap(actor.id, slug); const access = map.lessons.find(lesson => lesson.id === lessonId);
  if (!access?.unlocked || !access.examAvailable) throw createError('Avval uchta dars bo‘limini tugating.', 403);
  return prisma.$transaction(async db => {
    await lockStudent(db, actor.id);
    if (singleSessionEnabled()) await assertLoginSession(actor.id, actor.sessionId, db);
    await accessStillActive(db, actor.id, map.id);
    const now = new Date();
    const active = await db.courseExamAttempt.findFirst({ where: { lessonId, userId: actor.id, state: 'ACTIVE' } });
    if (active) {
      const snapshot = snapshotSchema.parse(active.snapshot);
      const cause = deadlineCause(active, now);
      if (cause) await finish(db, active, cause.reason, cause.at);
      else if (snapshot.sessionId !== (actor.sessionId ?? null)) await finish(db, active, 'SESSION_REPLACED', now);
      else {
        if (snapshot.requestId === requestId) return paperResponse(active);
        throw createError('Faol imtihon bor. Uni qayta boshlash mumkin emas.', 409);
      }
    }
    const prior = await db.courseExamAttempt.findFirst({ where: { lessonId, userId: actor.id, snapshot: { path: ['requestId'], equals: requestId } } });
    if (prior) return prior.state === 'ACTIVE' ? paperResponse(prior) : { attempt: summary(prior) };
    const policy = await failures(db, actor.id, lessonId, now);
    if (!policy.allowed) return { locked: true, ...policy };
    const progress = await db.courseLessonProgress.findUnique({ where: { lessonId_userId: { lessonId, userId: actor.id } } });
    if (!examAvailable(completionFromProgress(progress ?? undefined))) throw createError('Avval uchta dars bo‘limini tugating.', 403);
    const lesson = await db.courseLesson.findFirstOrThrow({ where: { id: lessonId, courseId: map.id } });
    const content = lessonContentSchema.parse(lesson.published);
    if (publicationProblems(content).length) throw createError('Imtihon kontenti to‘liq emas.', 422);
    const number = await db.courseExamAttempt.count({ where: { lessonId, userId: actor.id } }) + 1;
    const snapshot: Snapshot = { lessonTitle: content.title, lessonVersion: lesson.publishedVersion!, requestId, sessionId: actor.sessionId ?? null, exam: { ...content.exam, questions: content.exam.questions.map(question => ({ ...question, choices: orderedChoices(question.choices, number) })) } };
    const attempt = await db.courseExamAttempt.create({ data: { lessonId, userId: actor.id, number, snapshot, startedAt: now, heartbeatAt: now, deadlineAt: new Date(now.getTime() + content.exam.minutes * 60_000) } });
    return paperResponse(attempt);
  });
}
function paperResponse(attempt: CourseExamAttempt) {
  const snapshot = snapshotSchema.parse(attempt.snapshot);
  return { attempt: summary(attempt), answers: attempt.answers, paper: { title: snapshot.exam.title, lessonTitle: snapshot.lessonTitle, questions: snapshot.exam.questions.map(studentQuestion) } };
}
async function withAttempt(actor: Actor, id: string, operation: 'read' | 'answers' | 'heartbeat' | 'finish' | 'background', input?: Answers) {
  return prisma.$transaction(async db => {
    await lockStudent(db, actor.id);
    if (singleSessionEnabled()) await assertLoginSession(actor.id, actor.sessionId, db);
    const attempt = await db.courseExamAttempt.findFirst({ where: { id, userId: actor.id }, include: { lesson: { select: { courseId: true } } } });
    if (!attempt) throw createError('Urinish topilmadi.', 404);
    await accessStillActive(db, actor.id, attempt.lesson.courseId);
    const now = new Date(); const snapshot = snapshotSchema.parse(attempt.snapshot);
    if (attempt.state !== 'ACTIVE') return { attempt: summary(attempt), ...await failures(db, actor.id, attempt.lessonId, now) };
    const cause = deadlineCause(attempt, now);
    const replaced = snapshot.sessionId !== (actor.sessionId ?? null);
    if (cause || replaced || operation === 'background') {
      const ended = await finish(db, attempt, cause?.reason ?? (replaced ? 'SESSION_REPLACED' : 'BACKGROUND'), cause?.at ?? now);
      return { attempt: summary(ended), ...await failures(db, actor.id, attempt.lessonId, now) };
    }
    if (operation === 'finish') {
      const ended = await finish(db, attempt, 'SUBMITTED', now, input);
      return { attempt: summary(ended), ...await failures(db, actor.id, attempt.lessonId, now) };
    }
    if (input) validateAnswers(snapshot, input);
    const answers = input ? { ...examAnswersSchema.parse(attempt.answers), ...input } : attempt.answers;
    const updated = await db.courseExamAttempt.update({ where: { id }, data: { ...(operation !== 'read' ? { heartbeatAt: now } : {}), ...(input ? { answers: answers as Prisma.InputJsonValue } : {}) } });
    return paperResponse(updated);
  });
}
export const getExamAttempt = (actor: Actor, id: string) => withAttempt(actor, id, 'read');
export const saveExamAnswers = (actor: Actor, id: string, answers: Answers) => withAttempt(actor, id, 'answers', answers);
export const heartbeatExam = (actor: Actor, id: string) => withAttempt(actor, id, 'heartbeat');
export const finishExam = (actor: Actor, id: string, answers: Answers) => withAttempt(actor, id, 'finish', answers);
export const interruptExam = (actor: Actor, id: string) => withAttempt(actor, id, 'background');
export async function reviewExam(actor: Actor, id: string) {
  const result = await getExamAttempt(actor, id);
  if (result.attempt.state === 'ACTIVE') throw createError('Javob kaliti imtihon yakunlangach ochiladi.', 403);
  const attempt = await prisma.courseExamAttempt.findFirstOrThrow({ where: { id, userId: actor.id } });
  const snapshot = snapshotSchema.parse(attempt.snapshot); const answers = examAnswersSchema.parse(attempt.answers);
  return { ...result, title: snapshot.exam.title, questions: snapshot.exam.questions.map(question => ({ ...question, chosen: answers[question.id] ?? null, correctChoiceId: question.choices.find(choice => choice.correct)!.id, isCorrect: attempt.state !== 'INTERRUPTED' && question.choices.some(choice => choice.correct && choice.id === answers[question.id]) })) };
}
export async function sweepCourseExams() {
  const now = new Date();
  const stale = await prisma.courseExamAttempt.findMany({ where: { state: 'ACTIVE', OR: [{ deadlineAt: { lte: now } }, { heartbeatAt: { lte: new Date(now.getTime() - EXAM_HEARTBEAT_GRACE_MS) } }] }, select: { id: true, userId: true }, take: 100 });
  for (const item of stale) await prisma.$transaction(async db => {
    await lockStudent(db, item.userId);
    const attempt = await db.courseExamAttempt.findUniqueOrThrow({ where: { id: item.id } });
    const cause = deadlineCause(attempt, new Date());
    if (attempt.state === 'ACTIVE' && cause) await finish(db, attempt, cause.reason, cause.at);
  });
  return stale.length;
}
