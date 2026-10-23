import { Router, type RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.middleware';
import { requireAdmin } from '../middleware/admin.middleware';
import { createError } from '../middleware/error.middleware';
import { configSchema, DEFAULT_CONFIG, getAiConfig, periodStart } from './config';
import { MAX_CARD_UPLOAD_BYTES } from '../services/card-image.service';
import {
  adminList, characterSchema, chooseCharacter, companionsMe, createCharacter, createTopic, deleteCharacter, deleteTopic,
  reorder, setFavorite, setTopicImage, startTopicSession, topicSchema, updateCharacter, updateTopic,
} from './companions';
import { audioMime, consent, deleteSession, getMe, getSession, sendTurn, speechFor, startSession, usageFor } from './service';

const router = Router();
const uid = (req: AuthenticatedRequest) => req.user!.id;
const validate = <T extends z.ZodTypeAny>(schema: T, body: unknown): z.output<T> => {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw createError(parsed.error.issues[0]?.message || 'So‘rov noto‘g‘ri.', 400);
  return parsed.data;
};
const limiter = rateLimit({ windowMs: 60000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false, keyGenerator: req => uid(req), message: { error: 'Juda ko‘p so‘rov. Bir oz kuting.' } });
router.use(authenticate);
router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
router.get('/me', async (req, res) => { res.json(await getMe(uid(req))); });
router.post('/consent', async (req, res) => {
  const value = validate(z.object({ version: z.string(), accepted: z.literal(true), adult: z.boolean() }).strict(), req.body);
  res.json(await consent(uid(req), value.version, value.adult));
});
router.post('/sessions', limiter, async (req, res) => {
  const body = validate(z.object({ personaId: z.string().max(40), adult: z.boolean().default(false) }).strict(), req.body);
  res.status(201).json(await startSession(uid(req), body.personaId, body.adult ?? false));
});
router.get('/sessions/:id', async (req, res) => { res.json(await getSession(uid(req), req.params.id)); });
router.delete('/sessions/:id', async (req, res) => { await deleteSession(uid(req), req.params.id); res.json({ ok: true }); });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 1, fieldSize: 100 } }).single('audio');
const audioUpload: RequestHandler = (req, res, next) => {
  upload(req, res, error => error ? next(createError(error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE' ? 'Ovoz 8 MB dan oshmasin.' : 'Ovoz yuklanmadi.', 400)) : next());
};
router.post('/sessions/:id/audio', limiter, audioUpload, async (req, res) => {
  const { requestId } = validate(z.object({ requestId: z.string().uuid() }).strict(), req.body);
  if (!req.file?.buffer.length) throw createError('Ovoz yozuvi kerak.', 400);
  const mimeType = audioMime(req.file.buffer);
  res.json(await sendTurn(uid(req), req.params.id, requestId, undefined, { buffer: req.file.buffer, mimeType }));
});
router.get('/turns/:id/speech', limiter, async (req, res) => {
  const audio = await speechFor(uid(req), req.params.id);
  res.type(audio.mimeType).send(audio.buffer);
});

// ─── Topic companions (the app's "Suhbat" tab) ───────────────────────────────
const idParam = z.string().min(1).max(40);
router.get('/companions', async (req, res) => { res.json(await companionsMe(uid(req))); });
router.put('/companions/character', async (req, res) => {
  const { characterId } = validate(z.object({ characterId: idParam }).strict(), req.body);
  res.json(await chooseCharacter(uid(req), characterId));
});
router.put('/companions/favorites/:topicId', async (req, res) => { res.json(await setFavorite(uid(req), validate(idParam, req.params.topicId), true)); });
router.delete('/companions/favorites/:topicId', async (req, res) => { res.json(await setFavorite(uid(req), validate(idParam, req.params.topicId), false)); });
router.post('/companions/sessions', limiter, async (req, res) => {
  const { topicId } = validate(z.object({ topicId: idParam }).strict(), req.body);
  res.status(201).json(await startTopicSession(uid(req), topicId));
});

// Settings, prompt text and credentials are never sent by the student routes.
router.use('/admin', requireAdmin);
router.get('/admin/companions', async (_req, res) => { res.json(await adminList()); });
router.post('/admin/companions/topics', async (req, res) => { res.status(201).json(await createTopic(validate(topicSchema, req.body))); });
router.put('/admin/companions/topics/:id', async (req, res) => { res.json(await updateTopic(req.params.id, validate(topicSchema, req.body))); });
router.delete('/admin/companions/topics/:id', async (req, res) => { await deleteTopic(req.params.id); res.json({ ok: true }); });
const imageUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_CARD_UPLOAD_BYTES, files: 1, fields: 0 } }).single('image');
router.post('/admin/companions/topics/:id/image', (req, res, next) => {
  imageUpload(req, res, error => error ? next(createError(error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE' ? 'Rasm 10 MB dan oshmasin.' : 'Rasm yuklanmadi.', 400)) : next());
}, async (req, res) => {
  if (!req.file?.buffer.length) throw createError('Rasm tanlang.', 400);
  res.json(await setTopicImage(req.params.id, req.file));
});
router.delete('/admin/companions/topics/:id/image', async (req, res) => { res.json(await setTopicImage(req.params.id, null)); });
router.post('/admin/companions/characters', async (req, res) => { res.status(201).json(await createCharacter(validate(characterSchema, req.body))); });
router.put('/admin/companions/characters/:id', async (req, res) => { res.json(await updateCharacter(req.params.id, validate(characterSchema, req.body))); });
router.delete('/admin/companions/characters/:id', async (req, res) => { await deleteCharacter(req.params.id); res.json({ ok: true }); });
router.put('/admin/companions/order', async (req, res) => {
  const body = validate(z.object({ model: z.enum(['topics', 'characters']), ids: z.array(idParam).max(500) }).strict(), req.body);
  await reorder(body.model, body.ids); res.json({ ok: true });
});
router.get('/admin/config', async (_req, res) => {
  const key = await prisma.siteConfiguration.findUnique({ where: { key: 'gemini_api_key' } });
  res.json({ config: await getAiConfig(), defaults: DEFAULT_CONFIG, keyConfigured: !!(key?.value.trim() || process.env.GEMINI_API_KEY?.trim()) });
});
router.put('/admin/config', async (req, res) => {
  const body = validate(z.object({ config: configSchema, apiKey: z.string().trim().min(20).max(300).optional() }).strict(), req.body);
  await prisma.$transaction(async tx => {
    await tx.siteConfiguration.upsert({ where: { key: 'sensei_ai_v2' }, create: { key: 'sensei_ai_v2', value: JSON.stringify(body.config) }, update: { value: JSON.stringify(body.config) } });
    if (body.apiKey) await tx.siteConfiguration.upsert({ where: { key: 'gemini_api_key' }, create: { key: 'gemini_api_key', value: body.apiKey }, update: { value: body.apiKey } });
  });
  res.json({ ok: true });
});
router.get('/admin/usage', async (req, res) => {
  const config = await getAiConfig();
  const page = Math.max(1, Math.min(10000, Number(req.query.page) || 1));
  const q = String(req.query.q || '').trim().slice(0, 80);
  const where = q ? { username: { contains: q, mode: 'insensitive' as const } } : {};
  const [users, count, total] = await Promise.all([
    prisma.user.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * 25, take: 25, select: { id: true, username: true, aiProfile: true } }),
    prisma.user.count({ where }),
    prisma.aiTurn.aggregate({ where: { status: 'DONE', createdAt: { gte: periodStart(config.resetPeriod) } }, _count: true, _sum: { inputTokens: true, outputTokens: true, totalTokens: true, cost: true, ttsTokens: true, ttsCost: true } }),
  ]);
  const data = await Promise.all(users.map(async user => ({ id: user.id, username: user.username, tokenLimit: user.aiProfile?.tokenLimit ?? null, adultAt: user.aiProfile?.adultAt, ...await usageFor(user.id, config) })));
  res.json({ data, count, page, total });
});
router.put('/admin/users/:id/limit', async (req, res) => {
  const { tokenLimit } = validate(z.object({ tokenLimit: z.number().int().min(0).max(100000000).nullable() }).strict(), req.body);
  const user = await prisma.user.findUnique({ where: { id: req.params.id }, select: { id: true } });
  if (!user) throw createError('Foydalanuvchi topilmadi.', 404);
  await prisma.aiProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, tokenLimit }, update: { tokenLimit } });
  res.json({ ok: true });
});
export default router;
