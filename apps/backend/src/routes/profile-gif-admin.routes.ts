import { Router } from 'express';
import { z } from 'zod';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.middleware';
import { requireAdmin } from '../middleware/admin.middleware';
import { profileGifHistory, setProfileGifPermission } from '../services/profile-gif.service';

const router = Router();
const schema = z.object({ enabled: z.boolean(), note: z.string().trim().max(200).optional() }).strict();
router.put('/users/:id/profile-gif', authenticate, requireAdmin, async (req: AuthenticatedRequest, res) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'GIF ruxsati va 200 belgigacha izoh yuboring.' }); return; }
  res.json({ user: await setProfileGifPermission(req.params.id, req.user!.id, parsed.data.enabled, parsed.data.note) });
});
router.get('/users/:id/profile-gif', authenticate, requireAdmin, async (req, res) => { res.json({ data: await profileGifHistory(req.params.id) }); });
export default router;
