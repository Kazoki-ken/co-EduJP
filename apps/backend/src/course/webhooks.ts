import { Router, raw } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { validBunnyWebhook } from './bunny';
import { refreshVideoAsset } from './media';

const router = Router();
router.post('/bunny', rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }), raw({ type: 'application/json', limit: '8kb' }), (req, res, next) => {
  void (async () => {
    if (process.env.COURSES_ENABLED !== 'true') throw createError('Kurslar hali yoqilmagan.', 503);
    if (!Buffer.isBuffer(req.body) || !validBunnyWebhook(req.body, req.headers['x-bunnystream-signature'], req.headers['x-bunnystream-signature-version'], req.headers['x-bunnystream-signature-algorithm'])) throw createError('Webhook imzosi noto‘g‘ri.', 401);
    let body: { VideoLibraryId: number; VideoGuid: string; Status: number };
    try { body = z.object({ VideoLibraryId: z.number().int(), VideoGuid: z.string().uuid(), Status: z.number().int() }).parse(JSON.parse(req.body.toString('utf8'))); }
    catch { throw createError('Webhook ma’lumoti noto‘g‘ri.', 400); }
    if (String(body.VideoLibraryId) !== process.env.BUNNY_STREAM_LIBRARY_ID) throw createError('Boshqa video kutubxonasi.', 403);
    const asset = await prisma.courseMediaAsset.findFirst({ where: { provider: 'BUNNY', providerId: body.VideoGuid } });
    if (asset) await refreshVideoAsset(asset.id);
    res.json({ received: true });
  })().catch(next);
});
export default router;
