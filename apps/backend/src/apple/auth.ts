import crypto from 'node:crypto';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { issueTokens } from '../services/auth.service';
import { exchangeAppleCode, revokeAppleIdentity, verifyAppleIdentity } from './identity';
import { removeOwnedProfileImage } from '../services/profile-image.service';
import { pickAutoUsername, settlePendingUsername } from '../services/auto-username.service';

export type AppleProof = { identityToken: string; authorizationCode: string; nonce: string };
export type ApplePurpose = 'LOGIN' | 'LINK' | 'DELETE';
const hash = (nonce: string) => crypto.createHash('sha256').update(nonce).digest('hex');
export async function createAppleChallenge(purpose: ApplePurpose, userId?: string) {
  const nonce = crypto.randomBytes(32).toString('hex');
  await prisma.appleAuthChallenge.create({ data: { hash: hash(nonce), purpose, userId, expiresAt: new Date(Date.now() + 300000) } });
  return { nonce };
}
async function prove(proof: AppleProof, purpose: ApplePurpose, userId?: string) {
  const identity = await verifyAppleIdentity(proof.identityToken, proof.nonce);
  const consumed = await prisma.appleAuthChallenge.deleteMany({ where: { hash: hash(proof.nonce), purpose, userId: userId ?? null, expiresAt: { gt: new Date() } } });
  if (consumed.count !== 1) throw createError('Apple tasdiqlash muddati tugagan. Qayta urinib ko‘ring.', 401);
  return identity;
}
export async function loginApple(proof: AppleProof, userAgent?: string) {
  const identity = await prove(proof, 'LOGIN');
  const encrypted = await exchangeAppleCode(proof.authorizationCode, identity.sub);
  const user = await prisma.$transaction(async tx => {
    const linked = await tx.appleIdentity.findUnique({ where: { subject: identity.sub } });
    if (linked) {
      await tx.appleIdentity.update({ where: { subject: identity.sub }, data: { refreshTokenEncrypted: encrypted } });
      return tx.user.findUniqueOrThrow({ where: { id: linked.userId } });
    }
    const email = identity.email?.toLowerCase();
    if (email && await tx.user.findUnique({ where: { email } })) throw createError('Bu email bilan KitsuGO hisobi bor. Avval o‘sha hisobga kiring, Profil orqali Apple hisobini ulang.', 409);
    return tx.user.create({ data: {
      username: await pickAutoUsername(email, tx), email,
      googleProfilePending: false,
      appleIdentity: { create: { subject: identity.sub, refreshTokenEncrypted: encrypted } },
      profile: { create: { streak: 0, lastLoginDate: new Date() } },
    } });
  });
  // An account made while names were chosen by hand is named now instead.
  const named = user.googleProfilePending
    ? { ...user, username: await settlePendingUsername(user.id, user.email), googleProfilePending: false }
    : user;
  const tokens = await issueTokens(named, userAgent);
  const { passwordHash, ...safe } = named;
  return { ...tokens, user: { ...safe, hasAppleLogin: true, hasPassword: !!passwordHash }, needsUsername: false };
}
export async function linkApple(userId: string, proof: AppleProof) {
  const identity = await prove(proof, 'LINK', userId);
  const encrypted = await exchangeAppleCode(proof.authorizationCode, identity.sub);
  await prisma.$transaction(async tx => {
    const linked = await tx.appleIdentity.findUnique({ where: { subject: identity.sub } });
    const existing = await tx.appleIdentity.findUnique({ where: { userId } });
    if ((linked && linked.userId !== userId) || (existing && existing.subject !== identity.sub)) throw createError('Bu Apple hisobi boshqa hisobga ulangan.', 409);
    await tx.appleIdentity.upsert({ where: { userId }, create: { userId, subject: identity.sub, refreshTokenEncrypted: encrypted }, update: { refreshTokenEncrypted: encrypted } });
  });
}
/** The phrase the learner types to confirm, compared without case or apostrophe style. */
export const DELETE_CONFIRMATION = "o'chirishga roziman";
const normalisePhrase = (text: string) => text.trim().toLowerCase().replace(/[‘’ʻʼ`´]/g, "'").replace(/\s+/g, ' ');

/**
 * Deletes the signed-in account. The learner confirms by typing the phrase;
 * no password is asked, because Telegram, Google and Apple accounts may have
 * none. Payment records survive (their user becomes NULL). An admin cannot
 * delete themselves — the panel would lose its owner.
 */
export async function deleteOwnAccount(userId: string, confirmation: string, _password?: string, appleProof?: AppleProof) {
  if (normalisePhrase(confirmation) !== DELETE_CONFIRMATION) {
    throw createError(`Tasdiqlash uchun aynan "${DELETE_CONFIRMATION}" deb yozing.`, 400);
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { appleIdentity: true } });
  if (user.role === 'ADMIN') throw createError("Admin hisobini o'chirib bo'lmaydi. Avval admin huquqini boshqa hisobga bering.", 403);
  // Apple requires revoking the Sign in with Apple grant when an account goes.
  if (user.appleIdentity) {
    try {
      if (appleProof) {
        const identity = await prove(appleProof, 'DELETE', userId);
        if (identity.sub === user.appleIdentity.subject) {
          await revokeAppleIdentity(await exchangeAppleCode(appleProof.authorizationCode, identity.sub));
        }
      } else {
        await revokeAppleIdentity(user.appleIdentity.refreshTokenEncrypted);
      }
    } catch (error) {
      // A failed revocation must not keep the learner's data: Apple's grant
      // expires on its own once the account no longer exists.
      console.error('Apple revoke on account deletion failed:', error instanceof Error ? error.message : error);
    }
  }
  const removed = await prisma.user.delete({ where: { id: userId } });
  await Promise.all([removeOwnedProfileImage(userId, removed.avatarUrl), removeOwnedProfileImage(userId, removed.coverUrl)]);
}
