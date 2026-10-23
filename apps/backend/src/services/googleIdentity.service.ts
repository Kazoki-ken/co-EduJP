import { OAuth2Client } from 'google-auth-library';
import { createError } from '../middleware/error.middleware';

const googleClient = new OAuth2Client();

interface GoogleClaims {
  sub?: unknown;
  email?: unknown;
  email_verified?: unknown;
  hd?: unknown;
  picture?: unknown;
}

export interface GoogleIdentity {
  googleId: string;
  email: string;
  picture?: string;
  canLinkByEmail: boolean;
}

/** Both mobile ID tokens and web access tokens must belong to our OAuth client. */
export async function verifyGoogleIdentity(idToken?: string, accessToken?: string): Promise<GoogleIdentity> {
  const audience = process.env.GOOGLE_WEB_CLIENT_ID?.trim();
  if (!audience || !audience.endsWith('.apps.googleusercontent.com')) {
    throw createError('Google orqali kirish serverda sozlanmagan.', 503);
  }
  if (!idToken && !accessToken) throw createError('Google tokeni kerak.', 400);

  let claims: GoogleClaims;
  try {
    if (idToken) {
      const ticket = await googleClient.verifyIdToken({ idToken, audience });
      const payload = ticket.getPayload();
      if (!payload) throw new Error('Empty Google payload');
      claims = payload;
    } else {
      const token = accessToken!;
      const info = await googleClient.getTokenInfo(token);
      if (info.aud !== audience || !Number.isFinite(info.expiry_date) || info.expiry_date <= Date.now()) {
        throw new Error('Wrong Google client or expired access token');
      }
      const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error('Google userinfo failed');
      claims = await response.json() as GoogleClaims;
      const tokenSubject = info.sub ?? info.user_id;
      if (!tokenSubject || claims.sub !== tokenSubject) throw new Error('Google subject mismatch');
    }
  } catch {
    throw createError('Google orqali kirish tasdiqlanmadi. Qayta urinib ko‘ring.', 401);
  }

  if (typeof claims.sub !== 'string' || !claims.sub || typeof claims.email !== 'string' || !claims.email) {
    throw createError('Google hisobi tasdiqlanmagan.', 401);
  }
  if (claims.email_verified !== true) throw createError('Google email tasdiqlanmagan.', 401);
  const email = claims.email.trim().toLowerCase();
  return {
    googleId: claims.sub,
    email,
    picture: typeof claims.picture === 'string' ? claims.picture : undefined,
    // A verified third-party email may have changed owners since Google verified it.
    canLinkByEmail: email.endsWith('@gmail.com') || (typeof claims.hd === 'string' && claims.hd.length > 0),
  };
}
