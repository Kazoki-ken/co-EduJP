import { mkdir, rename, unlink, writeFile } from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import sharp from 'sharp';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { assertLoginSession, singleSessionEnabled } from '../services/single-session.service';
import { assertCourseStaff, studentLesson, studentMap } from './service';
import { courseExamContentSchema, lessonContentSchema } from './content';
import { bunnyHlsUrl, bunnyPlaybackHeaders, bunnyRequest, bunnyUploadCredentials, bunnyVideoReadiness } from './bunny';
import { videoReachedCompletion } from './policy';

type Actor = { id: string; sessionId?: string };
export const privateMediaRoot = () => path.resolve(process.env.COURSE_PRIVATE_MEDIA_ROOT ?? path.join(process.cwd(), 'private-course-media'));
const proofSchema = z.object({ purpose: z.enum(['COURSE_FILE', 'COURSE_PLAYBACK']), sub: z.string(), sid: z.string().nullable(), courseId: z.string(), assetId: z.string(), scope: z.enum(['STAFF', 'LESSON', 'EXAM']), lessonId: z.string().optional(), section: z.enum(['vocabulary', 'grammar', 'examples']).optional(), version: z.number().optional(), attemptId: z.string().optional() });
type Proof = z.infer<typeof proofSchema>;
function key() { const secret = process.env.COURSE_MEDIA_TOKEN_SECRET; if (!secret || secret.length < 32) throw createError('Kurs fayllari xavfsizlik kaliti sozlanmagan.', 503); return secret; }
function token(proof: Proof, seconds: number) { return jwt.sign(proof, key(), { algorithm: 'HS256', expiresIn: seconds, audience: 'edujp-course-media', issuer: 'edujp' }); }
function decode(value: string, purpose: Proof['purpose']) {
  try { const proof = proofSchema.parse(jwt.verify(value, key(), { algorithms: ['HS256'], audience: 'edujp-course-media', issuer: 'edujp' })); if (proof.purpose !== purpose) throw new Error('purpose'); return proof; }
  catch { throw createError('Faylga kirish muddati tugagan. Darsni qayta oching.', 401); }
}
function publicApi() {
  const value = process.env.COURSE_PUBLIC_API_URL;
  if (!value) throw createError('Kurs fayllari API manzili sozlanmagan.', 503);
  const url = new URL(value);
  if (url.username || url.password || url.search || url.hash || (!['https:'].includes(url.protocol) && !(url.protocol === 'http:' && process.env.NODE_ENV !== 'production'))) throw createError('Kurs API manzili noto‘g‘ri.', 503);
  return value.replace(/\/$/, '');
}
export async function listMedia(actorId: string, courseId: string) {
  await assertCourseStaff(courseId, actorId, 'edit');
  return prisma.courseMediaAsset.findMany({ where: { courseId }, orderBy: { createdAt: 'desc' }, take: 500, select: { id: true, title: true, kind: true, status: true, durationSeconds: true, createdAt: true } });
}
export async function createVideoUpload(actorId: string, courseId: string, title: string) {
  await assertCourseStaff(courseId, actorId, 'edit');
  const video = await bunnyRequest(undefined, title);
  const asset = await prisma.courseMediaAsset.create({ data: { courseId, title, kind: 'VIDEO', provider: 'BUNNY', providerId: video.guid } });
  await prisma.courseAudit.create({ data: { courseId, actorId, action: 'VIDEO_CREATE', targetId: asset.id, reason: title } });
  return { assetId: asset.id, ...bunnyUploadCredentials(video.guid) };
}
export async function resignVideoUpload(actorId: string, courseId: string, assetId: string) {
  await assertCourseStaff(courseId, actorId, 'edit');
  const asset = await prisma.courseMediaAsset.findFirst({ where: { id: assetId, courseId, provider: 'BUNNY', kind: 'VIDEO' } });
  if (!asset?.providerId) throw createError('Yuklanadigan video topilmadi.', 404);
  if (asset.status === 'READY') return { assetId, completed: true as const };
  return { assetId, ...bunnyUploadCredentials(asset.providerId) };
}
export async function refreshVideoAsset(assetId: string) {
  const asset = await prisma.courseMediaAsset.findUnique({ where: { id: assetId } });
  if (!asset?.providerId || asset.provider !== 'BUNNY') throw createError('Video topilmadi.', 404);
  const video = await bunnyRequest(asset.providerId);
  const status = bunnyVideoReadiness(video.status, video.length);
  // Fetch authoritative current provider state: old/replayed webhooks cannot downgrade a ready video.
  return prisma.courseMediaAsset.update({ where: { id: assetId }, data: { status, durationSeconds: video.length && video.length > 0 ? video.length : null }, select: { id: true, status: true, durationSeconds: true } });
}
export async function staffVideoPreview(actorId: string, courseId: string, assetId: string) {
  await assertCourseStaff(courseId, actorId, 'edit');
  const asset = await prisma.courseMediaAsset.findFirst({ where: { id: assetId, courseId, kind: 'VIDEO', status: 'READY', provider: 'BUNNY' } });
  if (!asset?.providerId) throw createError('Video strimingga tayyor emas.', 503);
  const expires = Math.floor(Date.now() / 1000) + 600;
  return { url: bunnyHlsUrl(asset.providerId, expires), headers: bunnyPlaybackHeaders(), expiresAt: new Date(expires * 1000), watermark: `KitsuGO · xodim ${actorId}` };
}
function audioFormat(bytes: Buffer) {
  if (bytes.subarray(0, 3).toString() === 'ID3' || (bytes.length > 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) return ['mp3', 'audio/mpeg'];
  if (bytes.subarray(0, 4).toString() === 'OggS') return ['ogg', 'audio/ogg'];
  if (bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WAVE') return ['wav', 'audio/wav'];
  if (bytes.subarray(4, 8).toString() === 'ftyp' && bytes.subarray(8, 24).toString().includes('M4A')) return ['m4a', 'audio/mp4'];
  throw createError('MP3, M4A, OGG yoki WAV audio kerak.', 400);
}
export async function uploadPrivateFile(actorId: string, courseId: string, kind: 'IMAGE' | 'PDF' | 'AUDIO', bytes: Buffer, originalName = '') {
  await assertCourseStaff(courseId, actorId, 'edit');
  const limit = kind === 'IMAGE' ? 10 : 30;
  if (!bytes.length || bytes.length > limit * 1024 * 1024) throw createError(`Fayl ${limit} MB dan oshmasin.`, 400);
  let extension: string;
  if (kind === 'IMAGE') {
    try { const image = sharp(bytes, { limitInputPixels: 24_000_000, animated: false }); const meta = await image.metadata(); if (!['jpeg', 'png', 'webp'].includes(meta.format ?? '')) throw new Error('format'); bytes = await image.rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).webp({ quality: 88 }).toBuffer(); extension = 'webp'; }
    catch { throw createError('PNG, JPG yoki WebP rasm kerak.', 400); }
  } else if (kind === 'PDF') { if (bytes.subarray(0, 5).toString() !== '%PDF-') throw createError('Haqiqiy PDF fayli kerak.', 400); extension = 'pdf'; }
  else [extension] = audioFormat(bytes);
  const storageKey = `${randomUUID()}.${extension}`, root = privateMediaRoot(), target = path.join(root, storageKey), temporary = `${target}.part`;
  await mkdir(root, { recursive: true }); await writeFile(temporary, bytes, { flag: 'wx' }); await rename(temporary, target);
  try {
    return await prisma.$transaction(async db => {
      await assertCourseStaff(courseId, actorId, 'edit', db);
      const title = originalName.replace(/[\u0000-\u001f\u007f]/g, '').split(/[\\/]/).pop()!.slice(0, 160);
      const asset = await db.courseMediaAsset.create({ data: { courseId, title, kind, provider: 'PRIVATE_LOCAL', storageKey, status: 'READY' } });
      await db.courseAudit.create({ data: { courseId, actorId, action: 'FILE_UPLOAD', targetId: asset.id, reason: `${kind} fayli yuklandi.`, details: { bytes: bytes.length } } });
      return { id: asset.id, kind: asset.kind, status: asset.status };
    });
  } catch (error) { await unlink(target).catch(() => {}); throw error; }
}
async function validateProof(proof: Proof) {
  if (singleSessionEnabled()) await assertLoginSession(proof.sub, proof.sid ?? undefined);
  if (proof.scope === 'STAFF') { await assertCourseStaff(proof.courseId, proof.sub, 'edit'); return; }
  const course = await prisma.course.findUnique({ where: { id: proof.courseId }, select: { slug: true } });
  if (!course) throw createError('Kurs topilmadi.', 404);
  const lesson = await studentLesson(proof.sub, course.slug, proof.lessonId!);
  if (proof.scope === 'LESSON') {
    const content = lesson.content;
    const section = proof.section ? content.sections[proof.section] : null;
    if (proof.purpose === 'COURSE_PLAYBACK') {
      if (!section || section.videoAssetId !== proof.assetId || lesson.version !== proof.version) throw createError('Video dars nusxasi o‘zgargan. Qayta oching.', 409);
    } else if (!Object.values(content.sections).some(section => section.blocks.some(block => 'assetId' in block && block.enabled && block.assetId === proof.assetId))) throw createError('Fayl darsga biriktirilmagan.', 403);
  } else {
    const attempt = await prisma.courseExamAttempt.findFirst({ where: { id: proof.attemptId, userId: proof.sub, lessonId: proof.lessonId } });
    if (!attempt) throw createError('Imtihon topilmadi.', 404);
    const snapshot = z.object({ exam: courseExamContentSchema }).parse(attempt.snapshot);
    if (!snapshot.exam.questions.some(question => question.imageAssetId === proof.assetId || question.audioAssetId === proof.assetId)) throw createError('Fayl imtihonga tegishli emas.', 403);
  }
}
async function readyAsset(courseId: string, assetId: string) {
  const asset = await prisma.courseMediaAsset.findFirst({ where: { id: assetId, courseId, status: 'READY' } });
  if (!asset) throw createError('Fayl tayyor emas yoki topilmadi.', 404); return asset;
}
export async function fileAccess(actor: Actor, courseId: string, assetId: string, scope: Proof['scope'], lessonId?: string, attemptId?: string) {
  const proof: Proof = { purpose: 'COURSE_FILE', sub: actor.id, sid: actor.sessionId ?? null, courseId, assetId, scope, lessonId, attemptId };
  await validateProof(proof); const asset = await readyAsset(courseId, assetId);
  if (asset.provider !== 'PRIVATE_LOCAL') throw createError('Bu yuklangan fayl emas.', 400);
  const expiresAt = new Date(Date.now() + 300_000);
  return { url: `${publicApi()}/courses/files/${assetId}?ticket=${token(proof, 300)}`, expiresAt, kind: asset.kind };
}
export async function resolvePrivateFile(assetId: string, ticket: string) {
  const proof = decode(ticket, 'COURSE_FILE'); if (proof.assetId !== assetId) throw createError('Fayl ruxsati mos emas.', 403);
  await validateProof(proof); const asset = await readyAsset(proof.courseId, assetId);
  if (asset.provider !== 'PRIVATE_LOCAL' || !asset.storageKey || !/^[0-9a-f-]{36}\.(webp|pdf|mp3|m4a|wav|ogg)$/.test(asset.storageKey)) throw createError('Fayl yo‘li noto‘g‘ri.', 404);
  const extension = asset.storageKey.split('.').pop()!;
  return { path: path.join(privateMediaRoot(), asset.storageKey), mime: ({ webp: 'image/webp', pdf: 'application/pdf', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg' } as Record<string, string>)[extension] };
}
export async function playback(actor: Actor, slug: string, lessonId: string, section: 'vocabulary' | 'grammar' | 'examples') {
  const lesson = await studentLesson(actor.id, slug, lessonId), map = await studentMap(actor.id, slug);
  const assetId = lesson.content.sections[section].videoAssetId!;
  const asset = await readyAsset(map.id, assetId);
  if (asset.provider !== 'BUNNY' || !asset.providerId || !asset.durationSeconds) throw createError('Video hali strimingga tayyor emas.', 503);
  const expires = Math.floor(Date.now() / 1000) + 600;
  const proof: Proof = { purpose: 'COURSE_PLAYBACK', sub: actor.id, sid: actor.sessionId ?? null, courseId: map.id, assetId, scope: 'LESSON', lessonId, section, version: lesson.version };
  await validateProof(proof);
  const progress = await prisma.courseLessonProgress.findUnique({ where: { lessonId_userId: { lessonId, userId: actor.id } }, select: { playback: true } });
  const saved = progress?.playback as Record<string, { position?: number }> | undefined;
  return { url: bunnyHlsUrl(asset.providerId, expires), headers: bunnyPlaybackHeaders(), lease: token(proof, 900), expiresAt: new Date(expires * 1000), duration: asset.durationSeconds, position: Math.min(saved?.[section]?.position ?? 0, asset.durationSeconds), watermark: `KitsuGO · ${actor.id}` };
}
export async function playbackProgress(actor: Actor, lease: string, position: number) {
  const proof = decode(lease, 'COURSE_PLAYBACK');
  if (proof.sub !== actor.id || proof.sid !== (actor.sessionId ?? null)) throw createError('Video ruxsati shu sessiyaga tegishli emas.', 403);
  await validateProof(proof); const asset = await readyAsset(proof.courseId, proof.assetId);
  if (!Number.isFinite(position) || position < 0 || !asset.durationSeconds || position > asset.durationSeconds + 1) throw createError('Video holati noto‘g‘ri.', 400);
  const safePosition = Math.min(position, asset.durationSeconds), section = proof.section!;
  const completed = section !== 'vocabulary' && videoReachedCompletion(safePosition, asset.durationSeconds);
  return prisma.$transaction(async db => {
    await db.$queryRaw`SELECT "id" FROM "courses" WHERE "id" = ${proof.courseId} FOR SHARE`;
    await db.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${actor.id} FOR UPDATE`;
    if (singleSessionEnabled()) await assertLoginSession(actor.id, actor.sessionId, db);
    const now = new Date();
    const [course, enrollment, lesson, currentAsset] = await Promise.all([
      db.course.findUnique({ where: { id: proof.courseId }, select: { publishedAt: true, archivedAt: true } }),
      db.courseEnrollment.findUnique({ where: { courseId_userId: { courseId: proof.courseId, userId: actor.id } } }),
      db.courseLesson.findFirst({ where: { id: proof.lessonId, courseId: proof.courseId }, select: { published: true, publishedVersion: true } }),
      db.courseMediaAsset.findFirst({ where: { id: proof.assetId, courseId: proof.courseId, status: 'READY' }, select: { id: true } }),
    ]);
    if (!course?.publishedAt || course.archivedAt || !enrollment || enrollment.revokedAt || enrollment.startsAt > now || enrollment.expiresAt <= now) throw createError('Kursga kirish huquqi tugagan.', 403);
    if (!lesson?.published || lesson.publishedVersion !== proof.version || !currentAsset || lessonContentSchema.parse(lesson.published).sections[section].videoAssetId !== proof.assetId) throw createError('Video dars nusxasi o‘zgargan. Qayta oching.', 409);
    const current = await db.courseLessonProgress.findUnique({ where: { lessonId_userId: { lessonId: proof.lessonId!, userId: actor.id } } });
    const states = (current?.playback ?? {}) as Prisma.JsonObject;
    const data = { playback: { ...states, [section]: { position: safePosition, assetId: asset.id, version: proof.version!, updatedAt: new Date().toISOString() } }, ...(completed && section === 'grammar' && !current?.grammarAt ? { grammarAt: new Date() } : {}), ...(completed && section === 'examples' && !current?.examplesAt ? { examplesAt: new Date() } : {}) };
    await db.courseLessonProgress.upsert({ where: { lessonId_userId: { lessonId: proof.lessonId!, userId: actor.id } }, create: { lessonId: proof.lessonId!, userId: actor.id, ...data }, update: data });
    return { saved: true, completed, section };
  });
}
