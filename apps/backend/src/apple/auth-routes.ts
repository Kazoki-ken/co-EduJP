import { Router } from 'express';
import { z } from 'zod';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.middleware';
import { authLimiter } from '../middleware/rateLimiter.middleware';
import { createAppleChallenge, deleteOwnAccount, linkApple, loginApple } from './auth';
import { createError } from '../middleware/error.middleware';
const router = Router();
const proof = z.object({ identityToken: z.string().min(20).max(20000), authorizationCode: z.string().min(1).max(4096), nonce: z.string().regex(/^[a-f0-9]{64}$/) }).strict();
const parse = <T extends z.ZodTypeAny>(schema: T, data: unknown): z.output<T> => {
  const result = schema.safeParse(data); if (!result.success) throw createError('Apple tasdiqlash ma’lumotlari noto‘g‘ri.', 400); return result.data;
};
const uid = (req: AuthenticatedRequest) => req.user!.id;
router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
router.post('/apple/challenge', authLimiter, async (_req, res) => res.json(await createAppleChallenge('LOGIN')));
router.post('/apple/account-challenge', authLimiter, authenticate, async (req, res) => {
  const body = parse(z.object({ purpose: z.enum(['LINK', 'DELETE']) }).strict(), req.body);
  res.json(await createAppleChallenge(body.purpose, uid(req)));
});
router.post('/apple', authLimiter, async (req, res) => {
  const result = await loginApple(parse(proof, req.body), req.headers['user-agent']);
  res.json(result);
});
router.post('/apple/link', authLimiter, authenticate, async (req, res) => { await linkApple(uid(req), parse(proof, req.body)); res.json({ ok: true }); });
router.delete('/account', authLimiter, authenticate, async (req, res) => {
  const body = parse(z.object({ confirmation: z.string().min(3).max(30), password: z.string().max(100).optional(), appleProof: proof.optional() }).strict(), req.body);
  await deleteOwnAccount(uid(req), body.confirmation, body.password, body.appleProof);
  res.clearCookie('refreshToken', { path: '/api/auth' }); res.json({ ok: true });
});
export default router;
