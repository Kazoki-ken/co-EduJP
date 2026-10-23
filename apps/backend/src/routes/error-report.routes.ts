import { Router, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { AuthenticatedRequest, optionalAuth } from '../middleware/auth.middleware';
import { recordError } from '../services/error-report.service';

const router = Router();

// A crash loop on one device must not fill the table.
const limiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'So‘rovlar juda ko‘p.' },
});

const ClientErrorSchema = z.object({
  source: z.enum(['WEB', 'APP']),
  platform: z.string().max(20).optional().nullable(),
  message: z.string().min(1).max(2000),
  stack: z.string().max(8000).optional().nullable(),
  location: z.string().max(500).optional().nullable(),
  appVersion: z.string().max(40).optional().nullable(),
});

/**
 * POST /api/client-errors
 * The web and mobile apps report crashes here. Anonymous visitors too — a
 * crash on the landing page matters as much as one inside the app.
 */
router.post('/', limiter, optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = ClientErrorSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }
  await recordError({ ...parsed.data, userAgent: req.headers['user-agent'] ?? null, userId: req.user?.id ?? null });
  res.status(204).send();
});

export default router;
