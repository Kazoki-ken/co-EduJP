import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.middleware';
import { createError } from '../middleware/error.middleware';
import { appleAccount, handleAppleNotification, syncApplePurchase } from './subscriptions';
const router = Router();
const limiter = rateLimit({ windowMs: 60000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'So‘rovlar juda ko‘p. Birozdan keyin urinib ko‘ring.' } });
router.post('/notifications', limiter, async (req, res) => {
  const body = z.object({ signedPayload: z.string().min(20).max(100000) }).strict().safeParse(req.body);
  if (!body.success) throw createError('Apple bildirishnomasi noto‘g‘ri.', 400);
  await handleAppleNotification(body.data.signedPayload); res.json({ ok: true });
});
router.use(authenticate, limiter);
router.get('/account', async (req: AuthenticatedRequest, res) => { res.setHeader('Cache-Control', 'no-store'); res.json(await appleAccount(req.user!.id)); });
router.post('/verify', async (req: AuthenticatedRequest, res) => {
  const body = z.object({ transactionId: z.string().regex(/^\d{1,40}$/), environment: z.enum(['Production', 'Sandbox']).optional() }).strict().safeParse(req.body);
  if (!body.success) throw createError('Apple xarid raqami noto‘g‘ri.', 400);
  res.json(await syncApplePurchase(req.user!.id, body.data.transactionId, body.data.environment));
});
export default router;
