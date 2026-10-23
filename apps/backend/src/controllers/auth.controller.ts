import { Request, Response } from 'express';
import { timezoneOffsetOf } from '../utils/timezone';
import { z } from 'zod';
import {
  registerUser,
  loginUser,
  refreshTokens,
  revokeRefreshToken,
  getMe,
  googleAuth,
  setUsernameService,
  setPasswordService,
  changePasswordService,
  startPhoneAuthService,
  startPhoneResetService,
  checkPhoneAuthStatusService,
  checkPhoneExistsService,
} from '../services/auth.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { createError } from '../middleware/error.middleware';

// ─── Validation Schemas ───────────────────────────────────────────────────────

const RegisterSchema = z.object({
  username: z
    .string()
    .min(3, 'Login kamida 3 ta belgidan iborat bo‘lsin.')
    .max(30, 'Login ko‘pi bilan 30 ta belgi bo‘lsin.')
    .regex(/^[a-zA-Z0-9_]+$/, 'Login faqat lotin harflari, raqam va pastki chiziqdan (_) iborat bo‘lsin.'),
  email: z.string().email('Invalid email address'),
  password: z
    .string()
    .min(8, 'Parol kamida 8 ta belgidan iborat bo‘lsin.')
    .max(100, 'Parol juda uzun.'),
});

const LoginSchema = z.object({
  email: z.string().min(1, 'Login yoki telefon raqamni kiriting'),
  password: z.string().min(1, 'Parolni kiriting'),
});

// ─── Cookie Helper ────────────────────────────────────────────────────────────

const setRefreshCookie = (res: Response, token: string): void => {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/api/auth',
  });
};

// ─── Controllers ─────────────────────────────────────────────────────────────

export const register = async (req: Request, res: Response): Promise<void> => {
  // Email sign-up is closed; new accounts come through Telegram, Google or Apple.
  if (process.env.ALLOW_EMAIL_SIGNUP !== 'true') {
    res.status(410).json({ error: "Email orqali ro'yxatdan o'tish yopilgan. Telefon (Telegram), Google yoki Apple bilan ro'yxatdan o'ting." });
    return;
  }
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }

  const { user, tokens } = await registerUser(parsed.data);
  setRefreshCookie(res, tokens.refreshToken);

  res.status(201).json({
    message: 'Ro‘yxatdan o‘tildi.',
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    user,
  });
};

export const login = async (req: Request, res: Response): Promise<void> => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }

  const timezoneOffset = req.headers['x-timezone-offset']
    ? parseInt(req.headers['x-timezone-offset'] as string, 10)
    : 0;

  const { user, tokens } = await loginUser(parsed.data, timezoneOffset);
  setRefreshCookie(res, tokens.refreshToken);

  res.json({
    message: 'Kirish muvaffaqiyatli.',
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    user,
  });
};

export const refresh = async (req: Request, res: Response): Promise<void> => {
  // Accept refresh token from request body (mobile) or cookies (web). The body
  // wins: iOS keeps cookies from older responses and sends them on its own, so
  // after an Apple sign-in (which sets no cookie) a stale cookie ended the new
  // session on the next app start.
  const token = (req.body?.refreshToken as string | undefined)
    ?? (req.cookies?.refreshToken as string | undefined);
  if (!token) {
    // The web app asks once on page load whether this browser is signed in.
    // For a guest that is an expected "no", not an error — answering 401 put
    // a red line in every visitor's console. Other callers keep the 401.
    if (req.headers['x-auth-probe'] === '1') {
      res.json({ accessToken: null });
      return;
    }
    throw createError('Sessiya topilmadi. Qayta kiring.', 401);
  }

  const tokens = await refreshTokens(token, req.headers['user-agent']);
  setRefreshCookie(res, tokens.refreshToken);

  // Mobile clients keep the refresh token in SecureStore, so they need the
  // rotated value back. Web clients ignore it and use the cookie.
  res.json({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken });
};

export const logout = async (req: Request, res: Response): Promise<void> => {
  // Revoke the token server-side so it cannot be replayed if it was stolen.
  const token = (req.body?.refreshToken as string | undefined)
    ?? (req.cookies?.refreshToken as string | undefined);

  if (token) {
    await revokeRefreshToken(token);
  }

  res.clearCookie('refreshToken', { path: '/api/auth' });
  res.json({ message: 'Tizimdan chiqildi.' });
};

export const me = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  if (!req.user) {
    throw createError('Avval tizimga kiring.', 401);
  }
  const timezoneOffset = req.headers['x-timezone-offset']
    ? parseInt(req.headers['x-timezone-offset'] as string, 10)
    : 0;
  const user = await getMe(req.user.id, timezoneOffset);
  res.json({ user });
};

// ─── Google OAuth Controller ───────────────────────────────────────────

const GoogleLoginSchema = z.object({
  idToken: z.string().min(1).optional(),
  accessToken: z.string().min(1).optional(),
}).refine(data => data.idToken || data.accessToken, {
  message: 'Google tokeni kerak.',
});

export const googleLogin = async (req: Request, res: Response): Promise<void> => {
  const parsed = GoogleLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }

  const { user, tokens, isNewUser, needsUsername } = await googleAuth(
    parsed.data.idToken,
    parsed.data.accessToken,
    timezoneOffsetOf(req),
  );
  setRefreshCookie(res, tokens.refreshToken);

  res.status(isNewUser ? 201 : 200).json({
    message: isNewUser ? 'Account created via Google' : 'Login successful via Google',
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    isNewUser,
    needsUsername,
    user,
  });
};

// ─── Set Username Controller (social login, birinchi kirish) ─────────────

const SetUsernameSchema = z.object({
  username: z
    .string()
    .min(3, 'Login kamida 3 ta belgidan iborat bo‘lsin.')
    .max(30, 'Login ko‘pi bilan 30 ta belgi bo‘lsin.')
    .regex(/^[a-zA-Z0-9_]+$/, 'Login faqat lotin harflari, raqam va pastki chiziqdan (_) iborat bo‘lsin.'),
});

export const setUsername = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  if (!req.user) throw createError('Avval tizimga kiring.', 401);

  const parsed = SetUsernameSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }

  const user = await setUsernameService(req.user.id, parsed.data.username);
  res.json({ message: 'Login saqlandi.', user });
};

// ─── Set Password Controller (Google login users) ────────────────────────

const SetPasswordSchema = z.object({
  password: z
    .string()
    .min(8, 'Parol kamida 8 ta belgidan iborat bo‘lsin.')
    .max(100, 'Parol juda uzun.'),
  refreshToken: z.string().min(1).optional(),
});

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Joriy parolni kiriting').max(100),
  newPassword: z
    .string()
    .min(8, 'Yangi parol kamida 8 ta belgidan iborat bo‘lishi kerak')
    .max(100, 'Parol juda uzun.'),
  refreshToken: z.string().min(1).optional(),
});

export const setPassword = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  if (!req.user) throw createError('Avval tizimga kiring.', 401);

  const parsed = SetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }

  const currentRefreshToken = parsed.data.refreshToken
    ?? (req.cookies?.refreshToken as string | undefined);
  const user = await setPasswordService(
    req.user.id,
    parsed.data.password,
    currentRefreshToken,
  );
  res.json({ message: 'Parol o‘rnatildi.', user });
};

export const changePassword = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  if (!req.user) throw createError('Avval tizimga kiring.', 401);

  const parsed = ChangePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }

  const currentRefreshToken = parsed.data.refreshToken
    ?? (req.cookies?.refreshToken as string | undefined);
  const user = await changePasswordService(
    req.user.id,
    parsed.data.currentPassword,
    parsed.data.newPassword,
    currentRefreshToken,
  );
  res.json({ message: 'Parol yangilandi.', user });
};

// ─── Google Login Only (card game uchun — yangi hisob yaratilmaydi) ──────────

// ─── Telegram Phone Auth ───────────────────────────────────────────

const StartPhoneAuthSchema = z.object({
  phone: z.string().min(9, 'Telefon raqam kiritilishi shart'),
});

export const startPhoneAuth = async (req: Request, res: Response): Promise<void> => {
  const parsed = StartPhoneAuthSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }

  const session = await startPhoneAuthService(parsed.data.phone);

  res.status(200).json({
    message: 'Sessiya yaratildi',
    token: session.token,
    botUsername: process.env.TELEGRAM_BOT_USERNAME || 'edujp_auth_bot', // Yoki env dan
  });
};

export const startPhoneReset = async (req: Request, res: Response): Promise<void> => {
  const parsed = StartPhoneAuthSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }
  const session = await startPhoneResetService(parsed.data.phone);
  res.status(200).json({
    token: session.token,
    botUsername: process.env.TELEGRAM_BOT_USERNAME || 'edujp_auth_bot',
  });
};

export const checkPhoneAuthStatus = async (req: Request, res: Response): Promise<void> => {
  const token = req.params.token;
  if (!token) {
    res.status(400).json({ error: 'Token kerak.' });
    return;
  }

  const result = await checkPhoneAuthStatusService(token, timezoneOffsetOf(req));

  if (result.status === 'PENDING') {
    res.status(202).json({ status: 'PENDING', message: 'Kutilmoqda...' });
    return;
  }

  if (result.status === 'VERIFIED') {
    if (result.tokens) {
      setRefreshCookie(res, result.tokens.refreshToken);
    }

    res.status(result.isNewUser ? 201 : 200).json({
      status: 'VERIFIED',
      message: result.isNewUser ? 'Account created' : 'Kirish muvaffaqiyatli.',
      accessToken: result.tokens?.accessToken,
      refreshToken: result.tokens?.refreshToken,
      isNewUser: result.isNewUser,
      user: result.user,
    });
    return;
  }
};

const CheckPhoneSchema = z.object({
  phone: z.string().min(9, 'Telefon raqam kiritilishi shart'),
});

export const checkPhoneExists = async (req: Request, res: Response): Promise<void> => {
  const parsed = CheckPhoneSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }

  const exists = await checkPhoneExistsService(parsed.data.phone);
  res.status(200).json({ exists });
};
