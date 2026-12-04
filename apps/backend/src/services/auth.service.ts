import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { assertCleanText } from '../lib/moderation';
import jwt from 'jsonwebtoken';
import { Prisma } from '@prisma/client';
import { verifyGoogleIdentity, type GoogleIdentity } from './googleIdentity.service';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { updateStreakOnLogin, syncStreakAndDailyCounts } from './streak.service';
import { getEntitlements } from './entitlement.service';
import { pickAutoUsername, settlePendingUsername } from './auto-username.service';
import { issueSingleSession, logoutSingleSession, refreshSingleSession, singleSessionEnabled } from './single-session.service';

interface RegisterDto {
  username: string;
  email: string;
  password: string;
}

interface LoginDto {
  email: string;
  password: string;
}

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

// ─── Token Helpers ────────────────────────────────────────────────────────────

export const signTokens = (payload: {
  id: string;
  email: string | null;
  username: string;
  role: string;
}): TokenPair => {
  const accessSecret = process.env.JWT_ACCESS_SECRET;
  const refreshSecret = process.env.JWT_REFRESH_SECRET;

  if (!accessSecret || !refreshSecret) {
    throw new Error('JWT secrets are not configured');
  }

  const accessToken = jwt.sign(payload, accessSecret, {
    expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN ?? '15m') as jwt.SignOptions['expiresIn'],
  });

  // `jti` gives every refresh token a unique payload. Without it, two tokens
  // signed for the same user inside the same second are byte-identical (iat has
  // one-second resolution), so rotating right after sign-in produced a
  // duplicate token_hash and the refresh request failed.
  const refreshToken = jwt.sign(
    { id: payload.id, jti: crypto.randomUUID() },
    refreshSecret,
    {
      expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN ?? '7d') as jwt.SignOptions['expiresIn'],
    },
  );

  return { accessToken, refreshToken };
};

export const verifyRefreshToken = (
  token: string,
): { id: string; jti?: string; exp?: number } => {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) throw new Error('JWT_REFRESH_SECRET not configured');
  return jwt.verify(token, secret) as { id: string; jti?: string; exp?: number };
};

// ─── Refresh Token Store ──────────────────────────────────────────────────────
// Refresh tokens are recorded server-side so that logout actually revokes them.
// Only a SHA-256 hash is persisted — the raw token never touches the database.

const hashToken = (token: string): string =>
  crypto.createHash('sha256').update(token).digest('hex');

/**
 * Grace period during which an already-rotated token is still accepted.
 * Two browser tabs (or a retrying mobile client) can refresh at nearly the same
 * moment; without this window the loser of that race would be logged out.
 */
const ROTATION_GRACE_MS = 60 * 1000;

/**
 * Revocation time for a deliberate sign-out (logout, password change, token
 * theft). It is dated just before the grace window, so such a token is never
 * mistaken for one that was merely rotated by a parallel refresh.
 */
const revokedOutsideGrace = (): Date => new Date(Date.now() - ROTATION_GRACE_MS - 1000);

const persistRefreshToken = async (
  userId: string,
  refreshToken: string,
  userAgent?: string,
): Promise<void> => {
  const decoded = jwt.decode(refreshToken) as { exp?: number } | null;
  const expiresAt = decoded?.exp
    ? new Date(decoded.exp * 1000)
    : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await prisma.refreshToken.create({
    select: { id: true },
    data: {
      tokenHash: hashToken(refreshToken),
      userId,
      expiresAt,
      userAgent: userAgent?.slice(0, 255) ?? null,
    },
  });
};

/**
 * Signs an access/refresh pair AND records the refresh token so it can later be
 * revoked. Every sign-in path must use this instead of bare `signTokens`.
 */
export const issueTokens = async (
  payload: { id: string; email: string | null; username: string; role: string },
  userAgent?: string,
): Promise<TokenPair> => {
  if (singleSessionEnabled()) return issueSingleSession(payload, userAgent);
  const tokens = signTokens(payload);
  await persistRefreshToken(payload.id, tokens.refreshToken, userAgent);
  return tokens;
};

/** Revokes a single refresh token (normal logout). Never throws. */
export const revokeRefreshToken = async (refreshToken: string): Promise<void> => {
  try {
    if (singleSessionEnabled()) { await logoutSingleSession(refreshToken); return; }
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: revokedOutsideGrace() },
    });
  } catch {
    // Logout must succeed for the client even if the write fails.
  }
};

/** Revokes every active session for a user (password change, token reuse). */
export const revokeAllUserTokens = async (userId: string): Promise<void> => {
  if (singleSessionEnabled()) await prisma.loginSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: 'REVOKED' } });
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: revokedOutsideGrace() },
  });
};

// ─── Auth Service Methods ─────────────────────────────────────────────────────

export const registerUser = async (dto: RegisterDto) => {
  const existingEmail = await prisma.user.findUnique({
    where: { email: dto.email.toLowerCase() },
  });
  if (existingEmail) {
    throw createError('Bu email allaqachon ishlatilgan.', 409);
  }

  await assertCleanText([dto.username], 'Loginda');
  const existingUsername = await prisma.user.findUnique({
    where: { username: dto.username },
  });
  if (existingUsername) {
    throw createError('Bu login band. Boshqasini tanlang.', 409);
  }

  const passwordHash = await bcrypt.hash(dto.password, 12);

  const user = await prisma.user.create({
    data: {
      username: dto.username,
      email: dto.email.toLowerCase(),
      passwordHash,
      profile: {
        create: {
          streak: 0,
          lastLoginDate: new Date(),
        },
      },
    },
    select: {
      id: true,
      username: true,
      email: true,
      role: true,
      createdAt: true,
      profile: true,
      _count: {
        select: {
          savedWords: true,
          badges: true,
        },
      },
    },
  });

  const tokens = await issueTokens({
    id: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
  });

  return { user: { ...user, hasPassword: true }, tokens };
};

export const loginUser = async (dto: LoginDto, timezoneOffset: number = 0) => {
  const identifier = dto.email.trim();
  if (identifier.includes('@')) {
    throw createError("Email bilan kirish yopilgan. Telefon (Telegram), Google yoki login bilan kiring.", 400);
  }

  let user;
  if (/^(?=.*[a-zA-Z_])[a-zA-Z0-9_]{3,30}$/.test(identifier)) {
    user = await prisma.user.findUnique({
      where: { username: identifier },
      include: {
        profile: true,
        _count: { select: { savedWords: true, badges: true } },
      },
    });
  } else {
    const cleanPhone = identifier.replace(/\D/g, '');
    const phoneToSearch = cleanPhone.startsWith('998') ? `+${cleanPhone}` : `+${cleanPhone}`;
    user = await prisma.user.findUnique({
      where: { phone: phoneToSearch },
      include: {
        profile: true,
        _count: {
          select: {
            savedWords: true,
            badges: true,
          },
        },
      },
    });
  }

  if (!user) {
    throw createError("Login, telefon yoki parol noto'g'ri.", 401);
  }

  if (!user.passwordHash) {
    throw createError('Bu hisobda parol yo\'q. Google yoki Apple bilan kiring.', 401);
  }

  const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
  if (!isPasswordValid) {
    throw createError("Login, telefon yoki parol noto'g'ri.", 401);
  }

  if (user.googleProfilePending) {
    // A phone account from before names were automatic is named now.
    user = { ...user, username: await settlePendingUsername(user.id, user.email), googleProfilePending: false };
  }

  // Update streak and daily reset
  const updatedProfile = await updateStreakOnLogin(user.id, user.profile, timezoneOffset);

  const tokens = await issueTokens({
    id: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
  });

  const { passwordHash: _, ...safeUser } = user;

  return {
    user: { ...safeUser, profile: updatedProfile, hasPassword: true },
    tokens,
  };
};

/**
 * Exchanges a refresh token for a fresh pair, rotating the refresh token.
 *
 * Rules:
 *  - Signature/expiry must be valid.
 *  - The token must exist in the store (i.e. it was issued by us and not purged).
 *  - A revoked token is rejected — unless it was rotated within the grace window,
 *    in which case we return a new access token without rotating again.
 *  - Presenting a long-revoked token is treated as theft: every session for that
 *    user is revoked.
 */
export const refreshTokens = async (
  refreshToken: string,
  userAgent?: string,
): Promise<TokenPair & { rotated: boolean }> => {
  if (singleSessionEnabled()) return refreshSingleSession(refreshToken, userAgent);
  let payload: { id: string };
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw createError('Sessiya muddati tugagan. Qayta kiring.', 401);
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.id },
    select: { id: true, email: true, username: true, role: true },
  });

  if (!user) {
    throw createError('Foydalanuvchi topilmadi.', 401);
  }

  const tokenHash = hashToken(refreshToken);
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash }, select: { id: true, userId: true, expiresAt: true, revokedAt: true } });

  // Every refresh token is recorded when issued. One without a row was either
  // never ours or was purged after revocation — accepting it would let a
  // signed-out token back in.
  if (!stored) {
    throw createError('Sessiya muddati tugagan. Qayta kiring.', 401);
  }

  if (stored.expiresAt < new Date()) {
    throw createError('Sessiya muddati tugagan. Qayta kiring.', 401);
  }

  if (stored.revokedAt) {
    const revokedAgoMs = Date.now() - stored.revokedAt.getTime();

    if (revokedAgoMs <= ROTATION_GRACE_MS) {
      // Concurrent refresh from another tab — hand out an access token only.
      return { ...signTokens(user), refreshToken, rotated: false };
    }

    // Replay of an old token: assume it leaked and kill every session.
    await revokeAllUserTokens(user.id);
    throw createError('Sessiya yopilgan. Qayta kiring.', 401);
  }

  const tokens = await issueTokens(user, userAgent);
  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });

  return { ...tokens, rotated: true };
};

export const getMe = async (userId: string, timezoneOffset: number = 0) => {
  // Sync streak and reset daily counts if needed
  await syncStreakAndDailyCounts(userId, timezoneOffset);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      email: true,
      role: true,
      createdAt: true,
      profile: true,
      avatarUrl: true,
      coverUrl: true,
      profileGifEnabled: true,
      tier: true,
      premiumUntil: true,
      googleProfilePending: true,
      appleIdentity: { select: { subject: true } },
      passwordHash: true,
      _count: {
        select: {
          savedWords: true,
          badges: true,
        },
      },
    },
  });

  if (!user) throw createError('Foydalanuvchi topilmadi.', 404);
  if (user.googleProfilePending) {
    // A signed-in account from before names were automatic gets one now,
    // so it is not held on the "choose a name" screen.
    user.username = await settlePendingUsername(user.id, user.email);
    user.googleProfilePending = false;
  }

  // The entitlement snapshot rides along with /me so the shell knows the tier
  // and today's usage on first paint, without a second round trip. It is
  // recomputed from the database here — never trusted from the access token,
  // which may have been minted before an upgrade or an expiry.
  const entitlements = await getEntitlements(userId, timezoneOffset);

  const { passwordHash, appleIdentity, ...safeUser } = user;
  return {
    ...safeUser,
    hasAppleLogin: !!appleIdentity,
    hasPassword: Boolean(passwordHash),
    tier: entitlements.tier,
    entitlements,
  };
};

// ─── Google OAuth ─────────────────────────────────────────────────────────────

const googleUserInclude = {
  profile: true,
  _count: { select: { savedWords: true, badges: true } },
} as const;

async function findGoogleUser(identity: GoogleIdentity) {
  const bySubject = await prisma.user.findUnique({
    where: { googleId: identity.googleId }, include: googleUserInclude,
  });
  if (bySubject) return bySubject;
  const byEmail = await prisma.user.findUnique({
    where: { email: identity.email }, include: googleUserInclude,
  });
  if (!byEmail) return null;
  if (byEmail.googleId === identity.googleId) return byEmail;
  if (byEmail.googleId || !identity.canLinkByEmail) {
    throw createError('Bu emailga hisob mavjud. Mavjud kirish usulingiz orqali kiring; Google hisobi avtomatik bog‘lanmadi.', 409);
  }
  // Prevent concurrent requests from replacing another Google identity.
  await prisma.user.updateMany({
    where: { id: byEmail.id, googleId: null },
    data: {
      googleId: identity.googleId,
      avatarUrl: byEmail.avatarUrl?.startsWith('/api/profile/media/')
        ? byEmail.avatarUrl : identity.picture ?? byEmail.avatarUrl,
    },
  });
  const linked = await prisma.user.findUnique({ where: { id: byEmail.id }, include: googleUserInclude });
  if (!linked || linked.googleId !== identity.googleId) {
    throw createError('Google hisobini bog‘lab bo‘lmadi. Mavjud kirish usulingiz orqali kiring.', 409);
  }
  return linked;
}

export const googleAuth = async (idToken?: string, accessToken?: string, timezoneOffset = 0) => {
  const identity = await verifyGoogleIdentity(idToken, accessToken);
  let user = await findGoogleUser(identity);
  let isNewUser = false;
  if (!user) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        user = await prisma.user.create({
          data: {
            username: await pickAutoUsername(identity.email),
            email: identity.email,
            googleId: identity.googleId,
            googleProfilePending: false,
            avatarUrl: identity.picture ?? null,
            profile: { create: { streak: 0, lastLoginDate: new Date() } },
          },
          include: googleUserInclude,
        });
        isNewUser = true;
        break;
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
        // A duplicate request may have just created the same Google account.
        user = await findGoogleUser(identity);
        if (user) break;
        if (attempt === 2) throw createError('Hisobni yaratib bo‘lmadi. Qaytadan urinib ko‘ring.', 409);
      }
    }
  }
  if (!user) throw createError('Hisobni yaratib bo‘lmadi.', 409);
  if (user.googleProfilePending) {
    // Made while names were still chosen by hand: name it now instead.
    user = { ...user, username: await settlePendingUsername(user.id, user.email), googleProfilePending: false };
  }
  if (user.profile) await updateStreakOnLogin(user.id, user.profile, timezoneOffset);
  const tokens = await issueTokens({ id: user.id, email: user.email, username: user.username, role: user.role });
  const { passwordHash, ...safeUser } = user;
  return {
    user: { ...safeUser, hasPassword: Boolean(passwordHash) },
    tokens,
    isNewUser,
    needsUsername: user.googleProfilePending,
  };
};

// ─── Set Username (social login yangi foydalanuvchilar uchun) ─────────────────

const passwordUserSelect = {
  id: true,
  username: true,
  email: true,
  role: true,
  createdAt: true,
  avatarUrl: true,
  coverUrl: true,
  profileGifEnabled: true,
  profile: true,
  _count: { select: { savedWords: true, badges: true } },
} satisfies Prisma.UserSelect;

const revokeOtherSessions = async (
  tx: Prisma.TransactionClient,
  userId: string,
  currentRefreshToken?: string,
) => {
  const currentTokenHash = currentRefreshToken
    ? hashToken(currentRefreshToken)
    : null;

  await tx.refreshToken.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(currentTokenHash && { tokenHash: { not: currentTokenHash } }),
    },
    data: { revokedAt: revokedOutsideGrace() },
  });
};

/** First password creation for an account that currently has no password. */
export const setPasswordService = async (
  userId: string,
  password: string,
  currentRefreshToken?: string,
) => {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT "id"
      FROM "users"
      WHERE "id" = ${userId}
      FOR UPDATE
    `;

    const existing = await tx.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    if (!existing) throw createError('Foydalanuvchi topilmadi.', 404);
    if (existing.passwordHash) {
      throw createError('Parol allaqachon o‘rnatilgan. Uni almashtirish uchun joriy parolni kiriting.', 409);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await tx.user.update({
      where: { id: userId },
      data: { passwordHash },
      select: passwordUserSelect,
    });
    await revokeOtherSessions(tx, userId, currentRefreshToken);
    return { ...user, hasPassword: true };
  });
};

/** Change an existing password after verifying the current password. */
export const changePasswordService = async (
  userId: string,
  currentPassword: string,
  newPassword: string,
  currentRefreshToken?: string,
) => {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT "id"
      FROM "users"
      WHERE "id" = ${userId}
      FOR UPDATE
    `;

    const existing = await tx.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    if (!existing) throw createError('Foydalanuvchi topilmadi.', 404);
    if (!existing.passwordHash) {
      throw createError('Bu hisobda hali parol yo‘q. Avval parol yarating.', 409);
    }

    const currentMatches = await bcrypt.compare(currentPassword, existing.passwordHash);
    if (!currentMatches) throw createError('Joriy parol noto‘g‘ri', 403);

    const unchanged = await bcrypt.compare(newPassword, existing.passwordHash);
    if (unchanged) throw createError('Yangi parol joriy paroldan farq qilishi kerak', 400);

    const newPasswordHash = await bcrypt.hash(newPassword, 12);
    const user = await tx.user.update({
      where: { id: userId },
      data: { passwordHash: newPasswordHash },
      select: passwordUserSelect,
    });
    await revokeOtherSessions(tx, userId, currentRefreshToken);
    return { ...user, hasPassword: true };
  });
};

export const setUsernameService = async (userId: string, username: string) => {
  await assertCleanText([username], 'Loginda');
  // Username mavjudligini tekshirish
  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing && existing.id !== userId) {
    throw createError('Bu login band. Boshqasini tanlang.', 409);
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: { username, googleProfilePending: false },
    select: {
      id: true,
      username: true,
      googleProfilePending: true,
      email: true,
      role: true,
      createdAt: true,
      avatarUrl: true,
      coverUrl: true,
      profileGifEnabled: true,
      passwordHash: true,
      profile: true,
      _count: { select: { savedWords: true, badges: true } },
    },
  });

  const { passwordHash, ...safeUser } = user;
  return { ...safeUser, hasPassword: Boolean(passwordHash) };
};

// ─── Telegram Phone Auth ──────────────────────────────────────────────────────

export const startPhoneAuthService = async (phone: string) => {
  // 1. Tozalanadi
  const cleanPhone = phone.replace(/\D/g, '');
  if (!cleanPhone.startsWith('998') || cleanPhone.length !== 12) {
    throw createError("Faqat +998 bilan boshlanuvchi O'zbekiston raqamlari qabul qilinadi", 400);
  }

  // 2. Token generatsiya qilish.
  //    The status endpoint hands out real access + refresh tokens once the bot
  //    verifies the phone, so this value is a bearer credential — it must not be
  //    guessable. A 5-digit code (90k possibilities) was brute-forceable inside
  //    the 5-minute window; 32 random bytes are not.
  //    base64url keeps it valid inside a Telegram deep link (`?start=<token>`,
  //    which allows A–Z a–z 0–9 _ - up to 64 characters).
  const token = crypto.randomBytes(32).toString('base64url');

  // 3. Eskirgan sessiyalarni tozalash (shu raqam uchun)
  await prisma.authSession.deleteMany({
    where: { phone: `+${cleanPhone}`, status: 'PENDING' },
  });

  // 4. Bazaga saqlash
  const session = await prisma.authSession.create({
    data: {
      token,
      phone: `+${cleanPhone}`,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5 daqiqa
    },
  });

  return session;
};

/**
 * Starts a password reset through the Telegram bot. The number must already
 * have an account; the bot then asks for a new password and the app signs in.
 */
export const startPhoneResetService = async (phone: string) => {
  const cleanPhone = phone.replace(/\D/g, '');
  if (!cleanPhone.startsWith('998') || cleanPhone.length !== 12) {
    throw createError("Faqat +998 bilan boshlanuvchi O'zbekiston raqamlari qabul qilinadi", 400);
  }
  const user = await prisma.user.findUnique({ where: { phone: `+${cleanPhone}` }, select: { id: true } });
  if (!user) throw createError("Bu raqamga hisob topilmadi.", 404);

  await prisma.authSession.deleteMany({ where: { phone: `+${cleanPhone}`, status: 'PENDING' } });
  return prisma.authSession.create({
    data: {
      token: crypto.randomBytes(32).toString('base64url'),
      phone: `+${cleanPhone}`,
      purpose: 'RESET',
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    },
  });
};

export const checkPhoneAuthStatusService = async (token: string, timezoneOffset = 0) => {
  const session = await prisma.authSession.findUnique({
    where: { token },
  });

  if (!session) {
    throw createError("Sessiya topilmadi", 404);
  }

  if (session.status === 'EXPIRED' || new Date() > session.expiresAt) {
    await prisma.authSession.update({ where: { id: session.id }, data: { status: 'EXPIRED' } });
    throw createError("Sessiya vaqti tugagan. Qaytadan raqam kiriting.", 400);
  }

  if (session.status === 'PENDING') {
    return { status: 'PENDING' }; // Hali botda tasdiqlamagan
  }

  if (session.status === 'VERIFIED') {
    let user = await prisma.user.findUnique({
      where: { id: session.userId || undefined },
      include: {
        profile: true,
        _count: { select: { savedWords: true, badges: true } },
      },
    });

    if (!user) {
      user = await prisma.user.findUnique({
        where: { phone: session.phone },
        include: {
          profile: true,
          _count: { select: { savedWords: true, badges: true } },
        },
      });
    }

    // The bot names new accounts itself; an older account still carrying a
    // placeholder is named here, so nobody lands on a "choose a name" screen.
    if (user?.googleProfilePending) {
      user = { ...user, username: await settlePendingUsername(user.id, user.email), googleProfilePending: false };
    }
    const isNewUser = false;

    // Streak yangilash
    if (user && user.profile) {
      await updateStreakOnLogin(user.id, user.profile, timezoneOffset);
    }

    if (!user) {
      throw createError("Foydalanuvchi topilmadi.", 404);
    }

    const tokens = await issueTokens({
      id: user.id,
      email: user.email || '',
      username: user.username,
      role: user.role,
    });

    // Sessiyani o'chirib yuboramiz (qayta ishlatilmasligi uchun)
    await prisma.authSession.delete({ where: { id: session.id } });

    const { passwordHash: _, ...safeUser } = user as typeof user & { passwordHash?: string };
    return {
      status: 'VERIFIED',
      user: { ...safeUser, hasPassword: Boolean(user.passwordHash) },
      tokens,
      isNewUser,
      needsUsername: isNewUser,
    };
  }

  throw createError("Noma'lum holat", 500);
};

export const checkPhoneExistsService = async (phone: string): Promise<boolean> => {
  const cleanPhone = phone.replace(/\D/g, '');
  const phoneToSearch = cleanPhone.startsWith('998') ? `+${cleanPhone}` : `+${cleanPhone}`;
  
  const user = await prisma.user.findUnique({
    where: { phone: phoneToSearch },
  });
  
  return !!user;
};
