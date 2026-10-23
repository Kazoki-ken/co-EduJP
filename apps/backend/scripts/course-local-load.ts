/** 150 separate authenticated students against an isolated restored database; no CDN traffic. */
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import type { Server } from 'http';

const url = process.env.COURSE_LOCAL_LOAD_DATABASE_URL;
const parsed = url ? new URL(url) : null;
if (!parsed || parsed.hostname !== '127.0.0.1' || parsed.port !== '5439' || !/^\/course_restore_\d{8}_\d{6}$/.test(parsed.pathname)) throw new Error('Only an explicit isolated localhost:5439/course_restore_* database is allowed.');
process.env.DATABASE_URL = url;
process.env.NODE_ENV = 'test';
process.env.COURSES_ENABLED = 'true'; process.env.AUTH_SINGLE_SESSION_ENABLED = 'true';
process.env.JWT_ACCESS_SECRET = 'isolated-load-access-never-production';
process.env.COURSE_MEDIA_TOKEN_SECRET = 'isolated-load-media-secret-never-production';
process.env.BUNNY_STREAM_CDN_HOST = 'isolated-load.b-cdn.net'; process.env.BUNNY_STREAM_TOKEN_KEY = 'isolated-load-token';
const db = new PrismaClient({ datasources: { db: { url } } });
const tag = `local_load_${Date.now()}`;
const students = Array.from({ length: 150 }, (_, index) => ({ id: `${tag}_${index}`, sid: randomUUID(), username: `${tag}_${index}` }));
const metrics: { phase: string; ms: number; status: number }[] = [];
const errors: { phase: string; status: number; error: string }[] = [];
let server: Server | undefined;
let changedAsset: { id: string; provider: string; providerId: string | null } | undefined;
async function main() {
  const course = await db.course.findUniqueOrThrow({ where: { slug: 'n5' } });
  const lesson = await db.courseLesson.findFirstOrThrow({ where: { courseId: course.id, position: 1 } });
  const { lessonContentSchema } = await import('../src/course/content');
  const content = lessonContentSchema.parse(lesson.published);
  const asset = await db.courseMediaAsset.findUniqueOrThrow({ where: { id: content.sections.grammar.videoAssetId! } });
  changedAsset = { id: asset.id, provider: asset.provider, providerId: asset.providerId };
  await db.courseMediaAsset.update({ where: { id: asset.id }, data: { provider: 'BUNNY', providerId: randomUUID() } });
  const expiresAt = new Date(Date.now() + 3600_000);
  await db.user.createMany({ data: students.map(user => ({ id: user.id, username: user.username })) });
  await db.loginSession.createMany({ data: students.map(user => ({ id: user.sid, userId: user.id, expiresAt })) });
  await db.courseEnrollment.createMany({ data: students.map(user => ({ courseId: course.id, userId: user.id, source: 'LOCAL_LOAD_FIXTURE', expiresAt })) });
  const express = (await import('express')).default;
  const app = express(); app.use(express.json());
  app.use('/api/courses', (await import('../src/course/routes')).default);
  app.use((await import('../src/middleware/error.middleware')).errorHandler);
  server = app.listen(0, '127.0.0.1'); await new Promise<void>(resolve => server!.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/courses`;
  const token = (student: typeof students[number]) => jwt.sign({ id: student.id, username: student.username, role: 'USER', sid: student.sid }, process.env.JWT_ACCESS_SECRET!, { expiresIn: '1h', algorithm: 'HS256' });
  async function request(phase: string, accessToken: string, route: string, body?: unknown) {
    const started = performance.now();
    try {
      const response = await fetch(base + route, { method: body === undefined ? 'GET' : 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(90_000) });
      const data = await response.json() as any;
      metrics.push({ phase, ms: performance.now() - started, status: response.status });
      if (!response.ok) { errors.push({ phase, status: response.status, error: String(data.error ?? 'Request failed') }); return null; }
      return data;
    } catch (error) { metrics.push({ phase, ms: performance.now() - started, status: 0 }); errors.push({ phase, status: 0, error: String(error) }); return null; }
  }
  const startedAt = Date.now();
  await Promise.all(students.map(async student => {
    const access = token(student);
    await request('map', access, '/n5/map');
    await request('lesson', access, `/n5/lessons/${lesson.id}`);
    const lease = await request('playback', access, `/n5/lessons/${lesson.id}/playback/grammar`, {});
    if (lease?.lease) await request('progress', access, '/playback/progress', { lease: lease.lease, position: 108 });
  }));
  process.stdout.write(`Video API phase finished: ${metrics.length} requests, ${errors.length} errors.\n`);
  await db.courseLessonProgress.updateMany({ where: { lessonId: lesson.id, userId: { in: students.map(user => user.id) } }, data: { vocabularyAt: new Date(), grammarAt: new Date(), examplesAt: new Date() } });
  const answers = Object.fromEntries(content.exam.questions.map(question => [question.id, question.choices.find(choice => choice.correct)!.id]));
  await Promise.all(students.map(async student => {
    const access = token(student);
    const attempt = await request('exam-start', access, `/n5/lessons/${lesson.id}/exam/start`, { requestId: randomUUID() });
    if (!attempt?.attempt?.id) return;
    await request('exam-heartbeat', access, `/attempts/${attempt.attempt.id}/heartbeat`, {});
    const result = await request('exam-finish', access, `/attempts/${attempt.attempt.id}/finish`, { answers });
    if (result && !result.attempt?.passed) errors.push({ phase: 'exam-outcome', status: 200, error: 'Expected fixture answers to pass within the heartbeat window.' });
  }));
  const phases = Object.fromEntries([...new Set(metrics.map(item => item.phase))].map(phase => {
    const values = metrics.filter(item => item.phase === phase).map(item => item.ms).sort((a, b) => a - b);
    return [phase, { requests: values.length, p50ms: Math.round(values[Math.floor(values.length * .5)]), p95ms: Math.round(values[Math.min(values.length - 1, Math.floor(values.length * .95))]), maxMs: Math.round(values[values.length - 1]) }];
  }));
  const report = { passed: errors.length === 0, testedAt: new Date().toISOString(), students: students.length, requests: metrics.length, wallMs: Date.now() - startedAt, database: parsed!.pathname.slice(1), phases, errors, scope: 'Local authenticated API smoke test with 150 fixture students; signed HLS URLs are generated but never downloaded. This is not a production capacity or native-player benchmark.' };
  const target = path.resolve('../../artifacts/course-platform/load/latest-result.json'); await mkdir(path.dirname(target), { recursive: true }); await writeFile(target, JSON.stringify(report, null, 2));
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  if (errors.length) process.exitCode = 1;
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
  await db.courseExamAttempt.deleteMany({ where: { userId: { in: students.map(user => user.id) } } });
  await db.courseLessonProgress.deleteMany({ where: { userId: { in: students.map(user => user.id) } } });
  await db.user.deleteMany({ where: { id: { in: students.map(user => user.id) } } });
  if (changedAsset) await db.courseMediaAsset.update({ where: { id: changedAsset.id }, data: { provider: changedAsset.provider, providerId: changedAsset.providerId } });
  await db.$disconnect();
});
