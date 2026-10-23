import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { Prisma } from '@prisma/client';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';

type Identity = { id: string; username: string; email: string | null; role: string };
type TokenPair = { accessToken: string; refreshToken: string };
type RefreshClaims = { id: string; sid: string; jti: string; iat: number; exp: number };
export const singleSessionEnabled = () => process.env.AUTH_SINGLE_SESSION_ENABLED === 'true';
const hash = (token: string) => crypto.createHash('sha256').update(token).digest('hex');
const ROTATION_GRACE_MS = 60_000;
function secret(kind: 'ACCESS' | 'REFRESH'): string {
  const value = process.env[`JWT_${kind}_SECRET`];
  if (!value) throw new Error('JWT secrets are not configured');
  return value;
}
function accessToken(user: Identity, sid: string): string {
  return jwt.sign({ ...user, sid }, secret('ACCESS'), { algorithm: 'HS256', expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN ?? '15m') as jwt.SignOptions['expiresIn'] });
}
function pair(user: Identity, sid: string): TokenPair {
  return { accessToken: accessToken(user, sid), refreshToken: jwt.sign({ id: user.id, sid, jti: crypto.randomUUID() }, secret('REFRESH'), { algorithm: 'HS256', expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN ?? '7d') as jwt.SignOptions['expiresIn'] }) };
}
function claims(value: unknown): RefreshClaims {
  const data = value as Partial<RefreshClaims> | null;
  if (!data || typeof data.id !== 'string' || typeof data.sid !== 'string' || typeof data.jti !== 'string' || !Number.isInteger(data.iat) || !Number.isInteger(data.exp)) throw sessionError();
  return data as RefreshClaims;
}
function sessionError(replaced = false) {
  return Object.assign(createError(replaced ? 'Akkauntga boshqa qurilmadan kirildi. Qayta kiring.' : 'Akkaunt sessiyasi tugagan. Qayta kiring.', 401), { code: replaced ? 'SESSION_REPLACED' : 'SESSION_ENDED' });
}
function verify(token: string) {
  try { return claims(jwt.verify(token, secret('REFRESH'), { algorithms: ['HS256'] })); }
  catch { throw sessionError(); }
}
async function store(db: Prisma.TransactionClient, userId: string, sid: string, refreshToken: string, userAgent?: string) {
  const decoded = claims(jwt.decode(refreshToken));
  await db.refreshToken.create({ data: { userId, tokenHash: hash(refreshToken), loginSessionId: sid, expiresAt: new Date(decoded.exp * 1000), userAgent: userAgent?.slice(0, 255) ?? null }, select: { id: true } });
  return decoded;
}
/** A real sign-in replaces previous devices. Refresh must not create a session. */
export async function issueSingleSession(user: Identity, userAgent?: string): Promise<TokenPair> {
  return prisma.$transaction(async db => {
    await db.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${user.id} FOR UPDATE`;
    const now = new Date();
    await db.loginSession.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: now, revokedReason: 'REPLACED' } });
    await db.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: now, revokedReason: 'REPLACED' } });
    const sid = crypto.randomUUID(); const tokens = pair(user, sid);
    const decoded = claims(jwt.decode(tokens.refreshToken));
    await db.loginSession.create({ data: { id: sid, userId: user.id, expiresAt: new Date(decoded.exp * 1000), userAgent: userAgent?.slice(0, 255) ?? null } });
    await store(db, user.id, sid, tokens.refreshToken, userAgent);
    return tokens;
  });
}
export async function assertLoginSession(userId: string, sid: unknown, db: Prisma.TransactionClient = prisma) {
  if (typeof sid !== 'string' || sid.length > 80) throw sessionError();
  const session = await db.loginSession.findUnique({ where: { id: sid } });
  if (!session || session.userId !== userId || session.revokedAt || session.expiresAt <= new Date()) throw sessionError(session?.revokedReason === 'REPLACED');
  return session;
}
export async function refreshSingleSession(refreshToken: string, userAgent?: string): Promise<TokenPair & { rotated: boolean }> {
  const decoded = verify(refreshToken);
  return prisma.$transaction(async db => {
    await db.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${decoded.id} FOR UPDATE`;
    await assertLoginSession(decoded.id, decoded.sid, db);
    const user = await db.user.findUnique({ where: { id: decoded.id }, select: { id: true, username: true, email: true, role: true } });
    if (!user) throw sessionError();
    const current = await db.refreshToken.findUnique({ where: { tokenHash: hash(refreshToken) } });
    if (!current || current.userId !== user.id || current.loginSessionId !== decoded.sid || current.expiresAt <= new Date()) throw sessionError();
    if (current.revokedAt) {
      if (current.revokedReason !== 'ROTATED' || Date.now() - current.revokedAt.getTime() > ROTATION_GRACE_MS) throw sessionError();
      let successor = current.replacementClaims;
      // Signed claims allow grace retries without keeping a raw refresh token.
      for (let hop = 0; hop < 8 && successor; hop++) {
        const c = claims(successor);
        if (c.id !== decoded.id || c.sid !== decoded.sid) throw sessionError();
        const token = jwt.sign({ id: c.id, sid: c.sid, jti: c.jti, iat: c.iat, exp: c.exp }, secret('REFRESH'), { algorithm: 'HS256' });
        const row = await db.refreshToken.findUnique({ where: { tokenHash: hash(token) } });
        if (!row || row.loginSessionId !== decoded.sid || row.expiresAt <= new Date()) throw sessionError();
        if (!row.revokedAt) return { accessToken: accessToken(user, decoded.sid), refreshToken: token, rotated: false };
        if (row.revokedReason !== 'ROTATED') throw sessionError();
        successor = row.replacementClaims;
      }
      throw sessionError();
    }
    const tokens = pair(user, decoded.sid);
    const nextClaims = await store(db, user.id, decoded.sid, tokens.refreshToken, userAgent);
    await db.refreshToken.update({ where: { id: current.id }, data: { revokedAt: new Date(), revokedReason: 'ROTATED', replacementClaims: nextClaims } });
    await db.loginSession.update({ where: { id: decoded.sid }, data: { expiresAt: new Date(nextClaims.exp * 1000) } });
    return { ...tokens, rotated: true };
  });
}
export async function logoutSingleSession(refreshToken: string) {
  const decoded = verify(refreshToken);
  await prisma.$transaction(async db => {
    await db.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${decoded.id} FOR UPDATE`;
    const row = await db.refreshToken.findUnique({ where: { tokenHash: hash(refreshToken) } });
    if (!row || row.userId !== decoded.id || row.loginSessionId !== decoded.sid) return;
    await db.loginSession.updateMany({ where: { id: decoded.sid, userId: decoded.id, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: 'LOGOUT' } });
    await db.refreshToken.updateMany({ where: { loginSessionId: decoded.sid, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: 'LOGOUT' } });
  });
}
