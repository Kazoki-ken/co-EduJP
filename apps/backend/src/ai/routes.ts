import { Router, type RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.middleware';
import { requireAdmin } from '../middleware/admin.middleware';
import { createError } from '../middleware/error.middleware';
import { configSchema, DEFAULT_CONFIG, getAiConfig, periodStart, TTS_PROVIDERS } from './config';
import { PROVIDER_KEYS } from './voices';
import { MAX_CARD_UPLOAD_BYTES } from '../services/card-image.service';
import {
  adminList, characterSample, characterSchema, chooseCharacter, companionsMe, previewVoice, createCharacter, createTopic, deleteCharacter, deleteTopic,
  reorder, setFavorite, setTopicImage, startTopicSession, topicSchema, updateCharacter, updateTopic,
} from './companions';
import { audioMime, consent, deleteSession, getMe, getSession, greet, sendTurn, speechFor, speechPart, startSession, streamTurn, turnForRequest, usageFor, type PhoneVoice } from './service';
import { speechStreamByTicket } from './speech-stream';
import { listDeviceVoices, saveDeviceVoices } from './device-voices';
import { isLiveUnavailable, liveAudio, liveClose, liveEnd, liveGreet, liveStart } from './live';
import { supertonicFile, supertonicModel } from './tts-model';

const router = Router();
const uid = (req: AuthenticatedRequest) => req.user!.id;
const validate = <T extends z.ZodTypeAny>(schema: T, body: unknown): z.output<T> => {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw createError(parsed.error.issues[0]?.message || 'So‘rov noto‘g‘ri.', 400);
  return parsed.data;
};
const limiter = rateLimit({ windowMs: 60000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false, keyGenerator: req => uid(req), message: { error: 'Juda ko‘p so‘rov. Bir oz kuting.' } });
// A reply's voice stream, found by the one-time ticket the reply returned.
// Before authenticate: native and web audio players cannot send the token header.
router.get('/stream/:ticket', (req, res) => {
  const stream = speechStreamByTicket(String(req.params.ticket));
  if (!stream) { res.status(404).json({ error: 'Ovoz topilmadi yoki eskirgan.' }); return; }
  stream.pipe(res);
});
router.use(authenticate);
router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
router.get('/me', async (req, res) => { res.json(await getMe(uid(req))); });
// The Supertonic model the app downloads once: whether it is on, then each file.
router.get('/tts-model', async (_req, res) => { res.json(await supertonicModel()); });
router.get('/tts-model/:file', (req, res, next) => {
  res.setHeader('Cache-Control', 'private, max-age=86400');
  res.sendFile(supertonicFile(String(req.params.file)), { dotfiles: 'deny' }, error => { if (error && !res.headersSent) next(createError('Model fayli topilmadi.', 404)); });
});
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
// Apps that play the reply sentence by sentence say so; older ones get one whole file.
const wantsParts = (req: AuthenticatedRequest) => req.get('x-speech-parts') === '1';
// Apps that can play a growing audio stream say so; the admin decides whether they get one.
// An app that cannot do Live yet gets the stream engine instead.
// A Live app only records (POST /audio) after Live failed to open, so it gets the stream engine too.
const wantsStream = async (req: AuthenticatedRequest) => { const { engine } = await getAiConfig(); return req.get('x-speech-stream') === '1' && (engine === 'stream' || engine === 'live'); };
const wantsLive = async (req: AuthenticatedRequest) => req.get('x-speech-live') === '1' && (await getAiConfig()).engine === 'live';
// Apps that can voice a reply themselves say so: with the phone's own voices (admin
// «Telefon ovozi»), or with the Supertonic model once it is downloaded (admin «Supertonic»).
// A Live call speaks with Gemini's own voice, so it is not affected.
const phoneVoice = async (req: AuthenticatedRequest): Promise<PhoneVoice> => {
  const { ttsProvider } = await getAiConfig();
  if (ttsProvider === 'supertonic' && req.get('x-speech-supertonic') === '1') return 'supertonic';
  if (ttsProvider === 'device' && req.get('x-speech-device') === '1') return 'device';
  return false;
};
router.post('/sessions/:id/greeting', limiter, async (req, res) => {
  if (await wantsLive(req)) {
    try { res.json(await liveGreet(uid(req), req.params.id)); return; }
    // Google's Live service did not open (limit, outage, model): the call goes on with the stream engine.
    catch (error) { if (!isLiveUnavailable(error)) throw error; console.warn(`[Live] ochilmadi, Oqimli rejim: ${error.message}`); }
  }
  res.json(await greet(uid(req), req.params.id, wantsParts(req), await wantsStream(req), await phoneVoice(req)));
});
// ─── Live engine: the microphone streams in while the learner speaks ─────────
// The pieces come several times a second, so they have their own, wider limit.
const liveLimiter = rateLimit({ windowMs: 60000, limit: 1200, standardHeaders: 'draft-7', legacyHeaders: false, keyGenerator: req => uid(req), message: { error: 'Juda ko‘p so‘rov. Bir oz kuting.' } });
const liveRequest = z.object({ requestId: z.string().uuid() }).strict();
router.post('/sessions/:id/live/start', limiter, async (req, res) => { res.json(await liveStart(uid(req), req.params.id, validate(liveRequest, req.body).requestId)); });
router.post('/sessions/:id/live/audio', liveLimiter, async (req, res) => {
  const body = validate(z.object({ requestId: z.string().uuid(), audio: z.string().min(4).max(1024 * 1024), rate: z.number().int().min(8000).max(48000) }).strict(), req.body);
  liveAudio(uid(req), req.params.id, body.requestId, body.audio, body.rate); res.json({ ok: true });
});
router.post('/sessions/:id/live/end', limiter, async (req, res) => { res.json(liveEnd(uid(req), req.params.id, validate(liveRequest, req.body).requestId)); });
router.delete('/sessions/:id/live', async (req, res) => { liveClose(uid(req), req.params.id); res.json({ ok: true }); });
// Two ways in: a multipart file (web), or JSON with base64 audio (the phone
// app: React Native's multipart file upload never left iOS devices).
const jsonAudio = z.object({ requestId: z.string().uuid(), audio: z.string().min(16).max(11 * 1024 * 1024) }).strict();
router.post('/sessions/:id/audio', limiter, (req, res, next) => req.is('application/json') ? next() : audioUpload(req, res, next), async (req, res) => {
  let requestId: string, buffer: Buffer | undefined;
  if (req.is('application/json')) {
    const body = validate(jsonAudio, req.body);
    requestId = body.requestId; buffer = Buffer.from(body.audio, 'base64');
    if (buffer.length > 8 * 1024 * 1024) throw createError('Ovoz 8 MB dan oshmasin.', 400);
  } else {
    requestId = validate(z.object({ requestId: z.string().uuid() }).strict(), req.body).requestId; buffer = req.file?.buffer;
  }
  if (!buffer?.length) throw createError('Ovoz yozuvi kerak.', 400);
  const mimeType = audioMime(buffer);
  const phone = await phoneVoice(req);
  res.json(phone
    ? await sendTurn(uid(req), req.params.id, requestId, undefined, { buffer, mimeType }, false, phone)
    : await wantsStream(req)
    ? await streamTurn(uid(req), req.params.id, requestId, undefined, { buffer, mimeType })
    : await sendTurn(uid(req), req.params.id, requestId, undefined, { buffer, mimeType }, wantsParts(req)));
});
// One sentence of a reply, found by the app's own request id: it may be asked
// for before the reply itself has come back, and waits until it is spoken.
router.get('/sessions/:id/speech/:requestId/:part', async (req, res) => {
  const requestId = validate(z.union([z.string().uuid(), z.literal('greeting')]), req.params.requestId);
  const part = validate(z.coerce.number().int().min(0).max(9), req.params.part);
  const turnId = await turnForRequest(uid(req), req.params.id, requestId);
  const audio = await speechPart(uid(req), turnId, part);
  res.set({ 'X-Speech-Parts': String(audio.count), 'X-Turn-Id': turnId, 'Access-Control-Expose-Headers': 'X-Speech-Parts, X-Turn-Id' });
  res.type(audio.mimeType).send(audio.buffer);
});
// The phone's voices (Japanese, Uzbek, Turkish), so the admin can see what «Telefon ovozi» has to work with.
const deviceVoices = z.object({
  platform: z.enum(['ios', 'android', 'web']), os: z.string().max(40), model: z.string().max(80).optional(),
  voices: z.array(z.object({ identifier: z.string().max(200), name: z.string().max(120), language: z.string().max(20), quality: z.string().max(20) }).strict()).max(200),
}).strict();
router.post('/device-voices', limiter, async (req, res) => { await saveDeviceVoices(uid(req), validate(deviceVoices, req.body)); res.json({ ok: true }); });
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
// The picker's voice preview: a stored file, so the browser/app may keep it a while.
router.get('/companions/characters/:id/sample', async (req, res) => {
  const sample = await characterSample(validate(idParam, req.params.id));
  if (sample.buffer) { res.setHeader('Cache-Control', 'no-store'); res.type(sample.mimeType).send(sample.buffer); return; }
  res.setHeader('Cache-Control', 'private, max-age=2592000');
  res.type(sample.mimeType).sendFile(sample.file);
});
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
router.post('/admin/tts-preview', limiter, async (req, res) => {
  // `provider`: the service picked on the page, so it can be heard before saving.
  const body = validate(z.object({ voice: z.enum(['Kore', 'Puck', 'Charon', 'Fenrir', 'Aoede']), provider: z.enum(TTS_PROVIDERS).optional() }).strict(), req.body);
  const audio = await previewVoice(body.voice, body.provider);
  res.type(audio.mimeType).send(audio.buffer);
});
router.put('/admin/companions/order', async (req, res) => {
  const body = validate(z.object({ model: z.enum(['topics', 'characters']), ids: z.array(idParam).max(500) }).strict(), req.body);
  await reorder(body.model, body.ids); res.json({ ok: true });
});
// Only whether each key exists is sent back, never the key itself.
const KEY_ROWS = { gemini: ['gemini_api_key', 'GEMINI_API_KEY'], azure: [PROVIDER_KEYS.azure, 'AZURE_SPEECH_KEY'], openai: [PROVIDER_KEYS.openai, 'OPENAI_API_KEY'], elevenlabs: [PROVIDER_KEYS.elevenlabs, 'ELEVENLABS_API_KEY'] } as const;
router.get('/admin/config', async (_req, res) => {
  const rows = await prisma.siteConfiguration.findMany({ where: { key: { in: Object.values(KEY_ROWS).map(([row]) => row) } } });
  const has = (name: keyof typeof KEY_ROWS) => !!(rows.find(r => r.key === KEY_ROWS[name][0])?.value.trim() || process.env[KEY_ROWS[name][1]]?.trim());
  res.json({ config: await getAiConfig(), defaults: DEFAULT_CONFIG, keyConfigured: has('gemini'), keys: { gemini: has('gemini'), azure: has('azure'), openai: has('openai'), elevenlabs: has('elevenlabs') } });
});
router.put('/admin/config', async (req, res) => {
  const key = z.string().trim().min(20).max(300).optional();
  const body = validate(z.object({ config: configSchema, apiKey: key, azureKey: key, openaiKey: key, elevenlabsKey: key }).strict(), req.body);
  await prisma.$transaction(async tx => {
    await tx.siteConfiguration.upsert({ where: { key: 'sensei_ai_v2' }, create: { key: 'sensei_ai_v2', value: JSON.stringify(body.config) }, update: { value: JSON.stringify(body.config) } });
    for (const [row, value] of [[KEY_ROWS.gemini[0], body.apiKey], [KEY_ROWS.azure[0], body.azureKey], [KEY_ROWS.openai[0], body.openaiKey], [KEY_ROWS.elevenlabs[0], body.elevenlabsKey]] as const) {
      if (value) await tx.siteConfiguration.upsert({ where: { key: row }, create: { key: row, value }, update: { value } });
    }
  });
  res.json({ ok: true });
});
router.get('/admin/device-voices', async (_req, res) => { res.json(await listDeviceVoices()); });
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
