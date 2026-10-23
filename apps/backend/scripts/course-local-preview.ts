/** Explicitly isolated, opt-in local fixtures for UI review. Never point this at a live database. */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { readFile } from 'fs/promises';
import dotenv from 'dotenv';

const url = process.env.COURSE_LOCAL_PREVIEW_DATABASE_URL;
const parsed = url ? new URL(url) : null;
if (!parsed || parsed.hostname !== '127.0.0.1' || parsed.port !== '5439' || !parsed.pathname.startsWith('/course_preview_')) {
  throw new Error('Set COURSE_LOCAL_PREVIEW_DATABASE_URL to the explicit 127.0.0.1:5439/course_preview_* database.');
}
process.env.DATABASE_URL = url;
process.env.NODE_ENV = 'test';
process.env.COURSES_ENABLED = 'true';
process.env.AUTH_SINGLE_SESSION_ENABLED = 'true';
process.env.JWT_ACCESS_SECRET = 'isolated-preview-access-secret-never-for-production';
process.env.JWT_REFRESH_SECRET = 'isolated-preview-refresh-secret-never-for-production';
process.env.COURSE_MEDIA_TOKEN_SECRET = 'isolated-preview-file-secret-never-for-production';
process.env.COURSE_PUBLIC_API_URL = 'http://127.0.0.1:9051/api';
process.env.COURSE_PRIVATE_MEDIA_ROOT = 'D:/loyiha/co/.tmp/course-preview-private-files';
process.env.FRONTEND_URL = 'http://127.0.0.1:9051';
process.env.BUNNY_STREAM_CDN_HOST = 'isolated-preview.b-cdn.net';
process.env.BUNNY_STREAM_TOKEN_KEY = 'isolated-preview-cdn-key';

const db = new PrismaClient({ datasources: { db: { url } } });
const ownerId = 'course_preview_owner_20261015';
const studentId = 'course_preview_student_20261015';
const studentNewId = 'course_preview_new_student_20261015';
const topicId = 'course_preview_topic_20261015';
const words = Array.from({ length: 4 }, (_, i) => `course_preview_word_${i + 1}`);
async function seed() {
  const { initializeN5, saveDraft, submitLesson, reviewLesson, releaseCourse } = await import('../src/course/service');
  const { grantTrial } = await import('../src/course/enrollment');
  const { emptyLessonContent } = await import('../src/course/content');
  const passwordHash = await bcrypt.hash('EdujpPreview2026!', 10);
  for (const [id, username, role] of [[ownerId, 'preview_owner', 'ADMIN'], [studentId, 'preview_student', 'USER'], [studentNewId, 'preview_new', 'USER']] as const) {
    await db.user.upsert({ where: { id }, create: { id, username, email: `${username}@example.invalid`, passwordHash, role }, update: { passwordHash } });
    await db.profile.upsert({ where: { userId: id }, create: { userId: id }, update: {} });
  }
  const { courseId } = await initializeN5(ownerId);
  await db.topic.upsert({ where: { id: topicId }, create: { id: topicId, name: 'Mahalliy N5 sinov mavzusi', authorId: null }, update: {} });
  for (const [index, id] of words.entries()) {
    await db.word.upsert({ where: { id }, create: { id, japaneseWord: ['こんにちは', 'ありがとう', 'はい', 'いいえ'][index], meaning: ['Salom', 'Rahmat', 'Ha', 'Yo‘q'][index] }, update: {} });
    await db.wordTopic.upsert({ where: { wordId_topicId: { wordId: id, topicId } }, create: { wordId: id, topicId }, update: {} });
  }
  const videos: string[] = [];
  for (const section of ['vocabulary', 'grammar', 'examples']) {
    const providerId = `course_preview_${section}_20261015`;
    const asset = await db.courseMediaAsset.upsert({ where: { providerId }, create: { courseId, kind: 'VIDEO', provider: 'TEST_FIXTURE', providerId, status: 'READY', durationSeconds: 120 }, update: {} });
    videos.push(asset.id);
  }
  const lessons = await db.courseLesson.findMany({ where: { courseId }, orderBy: { position: 'asc' } });
  const course = await db.course.findUniqueOrThrow({ where: { id: courseId } });
  if (course.releaseVersion === 0) {
    for (const lesson of lessons) {
      const content = emptyLessonContent(lesson.position);
      content.title = lesson.position === 1 ? 'Birinchi qadam' : `${lesson.position}-dars`;
      content.subtitle = 'N5 uchun mashg‘ulot';
      content.topicIds = [topicId];
      Object.values(content.sections).forEach((section, index) => {
        section.videoAssetId = videos[index];
        section.description = `${section.title} bo‘limi uchun mahalliy ko‘rinish. Haqiqiy video kontent keyin yuklanadi.`;
        section.blocks.push({ id: randomUUID(), type: 'text', enabled: true, title: 'O‘rganamiz', text: 'Bu darsda so‘z va grammatikani misollar bilan mashq qilamiz.' });
      });
      content.exam.questions = [{ id: `preview_q_${lesson.position}`, stem: '「こんにちは」 qanday tarjima qilinadi?', explanation: 'こんにちは — salomlashish iborasi.', choices: ['Salom', 'Rahmat', 'Ha', 'Yo‘q'].map((text, index) => ({ id: `preview_${index}`, text, correct: index === 0 })) }];
      const saved = await saveDraft(ownerId, courseId, lesson.id, lesson.draftVersion, content);
      await submitLesson(ownerId, courseId, lesson.id, saved.draftVersion);
      await reviewLesson(ownerId, courseId, lesson.id, saved.draftVersion, true, 'Mahalliy preview kontenti');
    }
    await releaseCourse(ownerId, courseId, 0, 'Mahalliy UI preview nashri');
  }
  await grantTrial(ownerId, courseId, studentId, 14, 'e85d2ed5-cc97-485e-bd91-fb29aa176b70', 'Mahalliy UI sinovi uchun kirish');
  const first = lessons[0];
  const ready = await db.courseLessonProgress.findUnique({ where: { lessonId_userId: { lessonId: first.id, userId: studentId } } });
  if (!ready?.examplesAt) await db.courseLessonProgress.upsert({ where: { lessonId_userId: { lessonId: first.id, userId: studentId } }, create: { lessonId: first.id, userId: studentId, vocabularyAt: new Date(), grammarAt: new Date(), examplesAt: new Date(), unlockedAt: new Date() }, update: { vocabularyAt: new Date(), grammarAt: new Date(), examplesAt: new Date() } });
  process.stdout.write(`Isolated preview seeded: ${courseId}, ${lessons.length} lessons.\nAccounts: preview_owner@example.invalid / preview_student@example.invalid / preview_new@example.invalid; local password EdujpPreview2026!\n`);
}
async function serve() {
  await import('express-async-errors');
  const express = (await import('express')).default;
  const cookieParser = (await import('cookie-parser')).default;
  const cors = (await import('cors')).default;
  const app = express();
  app.use(cors({ origin: ['http://127.0.0.1:8091', 'http://localhost:8091', 'http://127.0.0.1:9051'], credentials: true }));
  app.use(cookieParser());
  app.use('/api/course-webhooks', (await import('../src/course/webhooks')).default);
  app.use(express.json({ limit: '10mb' }));
  app.use('/api/auth', (await import('../src/routes/auth.routes')).default);
  app.use('/api/courses', (await import('../src/course/routes')).default);
  app.use('/api', (await import('../src/routes/vocabulary.routes')).default);
  app.get('/api/config/public', (_req, res) => res.json({ site_name: 'EduJP', maintenance_mode: 'off' }));
  app.use((await import('../src/middleware/error.middleware')).errorHandler);
  const port = 7505;
  app.listen(port, '127.0.0.1', () => process.stdout.write(`Isolated course API on http://127.0.0.1:${port}/api\n`));
}
async function loadLiveBunny() {
  const local = dotenv.parse(await readFile('.env.course.local'));
  for (const name of ['BUNNY_STREAM_LIBRARY_ID', 'BUNNY_STREAM_API_KEY', 'BUNNY_STREAM_READ_ONLY_KEY', 'BUNNY_STREAM_CDN_HOST', 'BUNNY_STREAM_TOKEN_KEY']) {
    if (!local[name]) throw new Error(`Missing local ${name}; no live preview started.`);
    process.env[name] = local[name];
  }
}
async function seedLiveBunny() {
  await loadLiveBunny();
  const response = await fetch(`https://video.bunnycdn.com/library/${process.env.BUNNY_STREAM_LIBRARY_ID}/videos?page=1&itemsPerPage=1`, { headers: { AccessKey: process.env.BUNNY_STREAM_READ_ONLY_KEY!, Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Bunny metadata HTTP ${response.status}`);
  const result = await response.json() as { items?: { guid?: string }[] };
  if (!result.items?.[0]?.guid) throw new Error('No Bunny video available for preview.');
  const { bunnyRequest, bunnyVideoReadiness } = await import('../src/course/bunny');
  const video = await bunnyRequest(result.items[0].guid);
  if (bunnyVideoReadiness(video.status, video.length) !== 'READY') throw new Error('Bunny fixture video is not ready.');
  const course = await db.course.findUniqueOrThrow({ where: { slug: 'n5' } });
  const asset = await db.courseMediaAsset.upsert({ where: { providerId: video.guid }, create: { courseId: course.id, title: 'Bunny texnik sinov videosi', kind: 'VIDEO', provider: 'BUNNY', providerId: video.guid, status: 'READY', durationSeconds: video.length }, update: { status: 'READY', durationSeconds: video.length } });
  const lesson = await db.courseLesson.findFirstOrThrow({ where: { courseId: course.id, position: 1 } });
  const { assignVideoAssets } = await import('../src/course/service');
  const content = (await import('../src/course/content')).lessonContentSchema.parse(lesson.draft);
  if (content.sections.grammar.videoAssetId !== asset.id) await assignVideoAssets(ownerId, course.id, [{ lessonId: lesson.id, expectedVersion: lesson.draftVersion, assetId: asset.id, section: 'grammar' }], 'Only isolated local preview: connect existing Bunny video');
  process.stdout.write('Existing Bunny video attached only to the isolated preview draft. No provider data was changed.\n');
}
const mode = process.argv[2];
if (mode === 'seed') seed().then(() => db.$disconnect(), async error => { console.error(error); await db.$disconnect(); process.exitCode = 1; });
else if (mode === 'serve') serve().catch(async error => { console.error(error); await db.$disconnect(); process.exitCode = 1; });
else if (mode === 'seed-live') seedLiveBunny().then(() => db.$disconnect(), async error => { console.error(error); await db.$disconnect(); process.exitCode = 1; });
else if (mode === 'serve-live') loadLiveBunny().then(serve).catch(async error => { console.error(error); await db.$disconnect(); process.exitCode = 1; });
else throw new Error('Use seed, serve, seed-live or serve-live.');
