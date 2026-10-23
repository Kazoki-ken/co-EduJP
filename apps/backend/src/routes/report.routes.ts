import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.middleware';
import { postReport } from '../controllers/report.controller';

const router = Router();

// Enough for honest use; stops one account from flooding the admin's queue.
const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req as AuthenticatedRequest).user!.id,
  message: { error: 'Bir soatda 20 tadan ortiq shikoyat yuborib bo‘lmaydi.' },
});

/**
 * POST /api/reports
 * Body: { targetType: TOPIC | BOOK | USER | AI_TURN, targetId, reason, details? }
 */
router.post('/', authenticate, reportLimiter, postReport);

export default router;
