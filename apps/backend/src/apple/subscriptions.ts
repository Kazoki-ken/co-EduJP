import crypto from 'node:crypto';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { appleProducts, assertAppleBillingReady, decodeAppleNotification, loadAppleStatus, type AppleStatus, type AppleEnvironment } from './store';

export async function appleAccount(userId: string) {
  assertAppleBillingReady();
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { appleAccountToken: true } });
  if (user.appleAccountToken) return { appAccountToken: user.appleAccountToken, products: appleProducts() };
  await prisma.user.updateMany({ where: { id: userId, appleAccountToken: null }, data: { appleAccountToken: crypto.randomUUID() } });
  const updated = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { appleAccountToken: true } });
  return { appAccountToken: updated.appleAccountToken!, products: appleProducts() };
}
export function appleAccess(value: AppleStatus, now = Date.now()) {
  const t = value.transaction;
  const products = Object.values(appleProducts());
  if (!t.originalTransactionId || !t.transactionId || !t.productId || !products.includes(t.productId) || t.type !== 'Auto-Renewable Subscription' || t.inAppOwnershipType === 'FAMILY_SHARED') throw createError('Mos KitsuGO Premium xaridi topilmadi.', 400);
  const expiry = value.status === 4 ? value.renewal?.gracePeriodExpiresDate : t.expiresDate;
  const date = typeof expiry === 'number' && Number.isFinite(expiry) ? new Date(expiry) : null;
  return { active: [1, 4].includes(value.status) && !t.revocationDate && !t.isUpgraded && !!date && date.getTime() > now, expiresAt: date };
}
export async function syncApplePurchase(userId: string, transactionId: string, environment?: AppleEnvironment) {
  const syncStartedAt = new Date();
  const value = await loadAppleStatus(transactionId, environment);
  const { active, expiresAt } = appleAccess(value);
  const t = value.transaction;
  const owner = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { appleAccountToken: true } });
  if (!owner.appleAccountToken || t.appAccountToken?.toLowerCase() !== owner.appleAccountToken.toLowerCase()) throw createError('Bu xarid boshqa KitsuGO hisobiga tegishli.', 403);
  const key = { environment: String(value.environment), originalTransactionId: t.originalTransactionId! };
  const externalId = `apple:${key.environment}:${key.originalTransactionId}`;
  let applied = true;
  await prisma.$transaction(async tx => {
    // Shared with entitlement reconciliation: concurrent stores cannot overwrite another grant.
    await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE`;
    const previous = await tx.appleSubscription.findUnique({ where: { environment_originalTransactionId: key } });
    if (previous && previous.userId !== userId) throw createError('Bu obuna boshqa hisobga biriktirilgan.', 409);
    if (previous && previous.checkedAt > syncStartedAt) { applied = false; return; }
    await tx.appleSubscription.upsert({ where: { environment_originalTransactionId: key }, create: { ...key, userId, productId: t.productId!, transactionId: t.transactionId!, expiresAt, active, status: value.status, checkedAt: new Date() }, update: { productId: t.productId!, transactionId: t.transactionId!, expiresAt, active, status: value.status, checkedAt: new Date() } });
    const previousGrant = await tx.premiumGrant.findUnique({ where: { externalId } });
    if (previousGrant && previousGrant.userId !== userId) throw createError('Bu xarid boshqa hisobga tegishli.', 409);
    if (active) await tx.premiumGrant.upsert({ where: { externalId }, create: { userId, source: 'APPLE', externalId, expiresAt, note: `App Store ${t.productId}` }, update: { expiresAt, revokedAt: null } });
    else if (previousGrant) await tx.premiumGrant.update({ where: { id: previousGrant.id }, data: { revokedAt: new Date() } });
    const grants = await tx.premiumGrant.findMany({ where: { userId, revokedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }, select: { expiresAt: true } });
    const lifetime = grants.some(g => !g.expiresAt);
    const latest = grants.reduce<Date | null>((max, g) => g.expiresAt && (!max || g.expiresAt > max) ? g.expiresAt : max, null);
    await tx.user.update({ where: { id: userId }, data: { tier: grants.length ? 'PREMIUM' : 'FREE', premiumUntil: lifetime ? null : latest } });
  });
  if (!applied) {
    const current = await prisma.appleSubscription.findUniqueOrThrow({ where: { environment_originalTransactionId: key } });
    return { active: current.active && !!current.expiresAt && current.expiresAt > new Date(), expiresAt: current.active ? current.expiresAt : null };
  }
  return { active, expiresAt: active ? expiresAt : null };
}
export async function syncUserAppleSubscriptions(userId?: string) {
  const rows = await prisma.appleSubscription.findMany({ where: { ...(userId ? { userId } : {}), checkedAt: { lt: new Date(Date.now() - 15 * 60000) } }, select: { userId: true, originalTransactionId: true, environment: true } });
  for (const row of rows) {
    try { await syncApplePurchase(row.userId, row.originalTransactionId, row.environment === 'Sandbox' ? 'Sandbox' : 'Production'); }
    catch { /* A network failure never extends the last verified expiry. */ }
  }
}
export async function handleAppleNotification(signedPayload: string) {
  const notification = await decodeAppleNotification(signedPayload);
  if (notification.notificationType === 'TEST') return;
  // Notifications are wake-ups. Re-read current state to handle duplicates and old/out-of-order events.
  const data = notification.data;
  if (!data?.signedTransactionInfo) return;
  // The signed notification envelope has already authenticated this nested payload.
  // loadAppleStatus cryptographically verifies the authoritative API response again.
  const payload = JSON.parse(Buffer.from(data.signedTransactionInfo.split('.')[1], 'base64url').toString()) as { originalTransactionId?: string; appAccountToken?: string };
  if (!payload.originalTransactionId || !/^\d{1,40}$/.test(payload.originalTransactionId)) throw createError('Apple tranzaksiyasi noto‘g‘ri.', 400);
  const previous = await prisma.appleSubscription.findUnique({ where: { environment_originalTransactionId: { environment: String(data.environment), originalTransactionId: payload.originalTransactionId } } });
  const environment = data.environment === 'Sandbox' ? 'Sandbox' : 'Production';
  if (previous) await syncApplePurchase(previous.userId, previous.originalTransactionId, environment);
  else if (typeof payload.appAccountToken === 'string' && /^[a-f0-9-]{36}$/i.test(payload.appAccountToken)) {
    // A purchase may succeed while the phone loses connectivity before /verify.
    const owner = await prisma.user.findUnique({ where: { appleAccountToken: payload.appAccountToken.toLowerCase() }, select: { id: true } });
    if (owner) await syncApplePurchase(owner.id, payload.originalTransactionId, environment);
  }
}
