import { Router } from 'express';
import {
  login,
  refresh,
  logout,
  me,
  googleLogin,
  setUsername,
  startPhoneAuth,
  checkPhoneAuthStatus,
  checkPhoneExists,
} from '../controllers/auth.controller';
import {
  getOnboardingFirstLesson,
  getOnboardingSectionTours,
  postOnboardingFirstLesson,
  postOnboardingSectionTourComplete,
  postOnboardingTourComplete,
  putOnboarding,
} from '../controllers/onboarding.controller';
import { authenticate } from '../middleware/auth.middleware';
import {
  authLimiter,
  pollingLimiter,
  refreshLimiter,
} from '../middleware/rateLimiter.middleware';

const router = Router();
router.get('/session', authenticate, (req, res) => res.json({ active: true, userId: (req as import('../middleware/auth.middleware').AuthenticatedRequest).user!.id }));

/**
 * POST /api/auth/login
 * Login and receive access + refresh tokens
 */
router.post('/login', authLimiter, login);

/**
 * POST /api/auth/refresh
 * Exchange refresh token (httpOnly cookie or request body) for a new access token
 */
router.post('/refresh', refreshLimiter, refresh);

/**
 * POST /api/auth/logout
 * Revoke the refresh token and clear the cookie
 */
router.post('/logout', logout);

/**
 * GET /api/auth/me
 * Get current authenticated user profile
 */
router.get('/me', authenticate, me);

/** Persist pre-registration learning preferences and serve the first mini lesson. */
router.put('/onboarding', authenticate, putOnboarding);
router.get('/onboarding/first-lesson', authenticate, getOnboardingFirstLesson);
router.post('/onboarding/first-lesson/complete', authenticate, postOnboardingFirstLesson);
router.post('/onboarding/tour/complete', authenticate, postOnboardingTourComplete);
router.get('/onboarding/section-tours', authenticate, getOnboardingSectionTours);
router.post('/onboarding/section-tours/:tour/complete', authenticate, postOnboardingSectionTourComplete);

/**
 * POST /api/auth/google
 * Sign in or register with Google OAuth (main app)
 */
router.post('/google', authLimiter, googleLogin);

/**
 * PATCH /api/auth/set-username
 * Set username for new social login users (first-time setup)
 */
router.patch('/set-username', authenticate, setUsername);

/**
 * POST /api/auth/phone/start
 * Bepul Telegram bot orqali nomer bilan kirishni boshlash (AuthSession yaratish)
 *
 * POST /api/auth/phone/check
 * Raqam bazada bor-yo'qligini tekshirish
 */
router.post('/phone/start', authLimiter, startPhoneAuth);
router.post('/phone/check', authLimiter, checkPhoneExists);

/**
 * GET /api/auth/phone/status/:token
 * Frontend botdan tasdiqlashni kutadi — har 3 soniyada so'raladi, shuning uchun
 * qat'iy authLimiter emas, yumshoqroq pollingLimiter ishlatiladi.
 */
router.get('/phone/status/:token', pollingLimiter, checkPhoneAuthStatus);

export default router;
