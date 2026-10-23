import { Router } from 'express';
import {
  register,
  login,
  refresh,
  logout,
  me,
  googleLogin,
  setUsername,
  setPassword,
  changePassword,
  startPhoneAuth,
  checkPhoneAuthStatus,
  checkPhoneExists,
  startPhoneReset,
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
 * POST /api/auth/register
 * Create a new user account
 */
router.post('/register', authLimiter, register);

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
 * PATCH /api/auth/set-password
 * Set password for social login users (optional, post-setup step)
 */
router.patch('/set-password', authLimiter, authenticate, setPassword);

/** Change an existing password after checking the current one. */
router.patch('/change-password', authLimiter, authenticate, changePassword);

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
 * POST /api/auth/phone/reset/start
 * Parolni Telegram bot orqali tiklashni boshlash (raqamda hisob bo'lishi shart)
 */
router.post('/phone/reset/start', authLimiter, startPhoneReset);

/**
 * GET /api/auth/phone/status/:token
 * Frontend botdan tasdiqlashni kutadi — har 3 soniyada so'raladi, shuning uchun
 * qat'iy authLimiter emas, yumshoqroq pollingLimiter ishlatiladi.
 */
router.get('/phone/status/:token', pollingLimiter, checkPhoneAuthStatus);

export default router;
