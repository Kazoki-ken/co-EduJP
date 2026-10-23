import crypto from 'node:crypto';
import fs from 'node:fs';
import jwt from 'jsonwebtoken';
import { createError } from '../middleware/error.middleware';

const ISSUER = 'https://appleid.apple.com';
type AppleClaims = jwt.JwtPayload & { email?: string; email_verified?: boolean | string; nonce?: string };
type AppleKey = crypto.JsonWebKey & { kid: string; alg?: string; use?: string };
let cached: { keys: AppleKey[]; until: number } | undefined;
let loading: Promise<AppleKey[]> | undefined;
let lastRefresh = 0;
export const appleClientId = () => process.env.APPLE_BUNDLE_ID?.trim() || 'uz.edujp.app';
const invalid = () => createError('Apple orqali tasdiqlash muvaffaqiyatsiz. Qayta urinib ko‘ring.', 401);

async function publicKeys(force = false): Promise<AppleKey[]> {
  if (cached && cached.until > Date.now() && (!force || Date.now() - lastRefresh < 60000)) return cached.keys;
  if (!loading) loading = (async () => {
    const r = await fetch(`${ISSUER}/auth/keys`, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw createError('Apple bilan ulanishda xato. Keyinroq urinib ko‘ring.', 503);
    const result = await r.json() as { keys?: AppleKey[] };
    if (!Array.isArray(result.keys) || result.keys.length > 20) throw invalid();
    cached = { keys: result.keys, until: Date.now() + 3600000 };
    lastRefresh = Date.now();
    return result.keys;
  })().finally(() => { loading = undefined; });
  return loading;
}

export async function verifyAppleIdentity(token: string, nonce?: string): Promise<AppleClaims & { sub: string }> {
  try {
    const decoded = jwt.decode(token, { complete: true });
    if (!decoded || decoded.header.alg !== 'RS256' || !decoded.header.kid) throw invalid();
    const matches = (k: AppleKey) => k.kid === decoded.header.kid && k.kty === 'RSA' && (!k.use || k.use === 'sig') && (!k.alg || k.alg === 'RS256');
    const jwk = (await publicKeys()).find(matches) ?? (await publicKeys(true)).find(matches);
    if (!jwk) throw invalid();
    const key = crypto.createPublicKey({ key: jwk, format: 'jwk' });
    const claims = jwt.verify(token, key, { algorithms: ['RS256'], issuer: ISSUER, audience: appleClientId(), clockTolerance: 5, maxAge: '10m' }) as AppleClaims;
    if (typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 255 || typeof claims.exp !== 'number' || (nonce !== undefined && claims.nonce !== nonce)) throw invalid();
    if (claims.email && (claims.email_verified !== true && claims.email_verified !== 'true')) throw invalid();
    return claims as AppleClaims & { sub: string };
  } catch (e) { if ((e as { statusCode?: number }).statusCode === 503) throw e; throw invalid(); }
}

function appleSecret() {
  const team = process.env.APPLE_TEAM_ID?.trim(), kid = process.env.APPLE_SIGNIN_KEY_ID?.trim();
  const keyPath = process.env.APPLE_SIGNIN_PRIVATE_KEY_PATH;
  const key = keyPath ? fs.readFileSync(keyPath, 'utf8') : process.env.APPLE_SIGNIN_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!team || !kid || !key) throw createError('Apple orqali kirish serverda hali sozlanmagan.', 503);
  return jwt.sign({ sub: appleClientId() }, key, { algorithm: 'ES256', keyid: kid, issuer: team, audience: ISSUER, expiresIn: '5m' });
}

function encryptionKey() {
  const value = process.env.APPLE_TOKEN_ENCRYPTION_KEY;
  if (!value || !/^[a-f0-9]{64}$/i.test(value)) throw createError('Apple tokenlarini himoyalash serverda sozlanmagan.', 503);
  return Buffer.from(value, 'hex');
}
export function encryptAppleToken(token: string) {
  const iv = crypto.randomBytes(12), cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map(b => b.toString('base64url')).join('.');
}
function decryptAppleToken(value: string) {
  const [iv, tag, data] = value.split('.').map(s => Buffer.from(s, 'base64url'));
  const cipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), iv); cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(data), cipher.final()]).toString('utf8');
}
export async function exchangeAppleCode(code: string, subject: string) {
  encryptionKey();
  const r = await fetch(`${ISSUER}/auth/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: appleClientId(), client_secret: appleSecret(), code, grant_type: 'authorization_code' }), signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw invalid();
  const result = await r.json() as { refresh_token?: string; id_token?: string };
  if (!result.refresh_token || !result.id_token || (await verifyAppleIdentity(result.id_token)).sub !== subject) throw invalid();
  return encryptAppleToken(result.refresh_token);
}
export async function revokeAppleIdentity(encrypted: string) {
  const r = await fetch(`${ISSUER}/auth/revoke`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: appleClientId(), client_secret: appleSecret(), token: decryptAppleToken(encrypted), token_type_hint: 'refresh_token' }), signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw createError('Apple ulanishini uzib bo‘lmadi. Keyinroq qayta urinib ko‘ring.', 503);
}
