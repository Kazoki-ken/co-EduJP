import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate, optionalAuth } from '../middleware/auth.middleware';
import {
  ttsHandler,
  getPublicConfigHandler,
} from '../controllers/utility.controller';

const router = Router();

// ─── TTS Rate Limiter ─────────────────────────────────────────────────────────
/**
 * TTS results are cached, so this mainly guards against cache-busting attacks.
 * 120 requests per 15 minutes per user.
 */
const ttsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Talaffuz so‘rovlari juda ko‘p. Biroz kuting.' },
});

// ─── Routes ───────────────────────────────────────────────────────────────────

// Older clients get an explicit retirement response.
router.post('/chat', authenticate, (_req, res) => {
  res.status(410).json({ error: 'Eski AI yopildi. Ilovani yangilang va yangi Sensei AI suhbatini oching.' });
});

/**
 * GET /api/tts?text=...&voice=ja-JP-NanamiNeural
 *
 * Returns a raw MP3 audio buffer for the given text.
 * Authentication optional — public endpoint for word pronunciation.
 *
 * Query params:
 *   text  (required, max 400 chars)
 *   voice (optional) — voice short-name, e.g. "ja-JP-KeitaNeural"
 *   lang  (optional) — locale alias, e.g. "ja-JP"
 */
// optionalAuth, not authenticate: the dictionary is public, so anonymous
// visitors keep working — they simply fall under the IP limiter instead of a
// per-account daily quota.
router.get('/tts', optionalAuth, ttsLimiter, ttsHandler);

/**
 * GET /api/config/public
 *
 * Returns safe public site configurations (e.g., site_name)
 */
router.get('/config/public', getPublicConfigHandler);

export default router;
