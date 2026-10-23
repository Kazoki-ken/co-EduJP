import { createHash } from 'node:crypto';
import { GoogleAuth } from 'google-auth-library';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';

export const PLAY_PACKAGE = 'uz.edujp.app';
export const PLAY_PRODUCT = 'edujp_premium';
export const PLAY_BASE_PLANS = ['monthly', 'yearly'] as const;

type PlayPurchase = {
  subscriptionState?: string;
  acknowledgementState?: string;
  externalAccountIdentifiers?: { obfuscatedExternalAccountId?: string };
  lineItems?: Array<{
    productId?: string;
    expiryTime?: string;
    autoRenewingPlan?: object;
    offerDetails?: { basePlanId?: string };
  }>;
};

export function assertPlayBillingReady(): void {
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS && !process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON) {
    throw createError('Google Play orqali obuna olish hozircha sozlanmagan', 503);
  }
}

const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/androidpublisher'] });
const playUrl = (token: string) =>
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PLAY_PACKAGE}/purchases/subscriptionsv2/tokens/${encodeURIComponent(token)}`;
const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');
export const playAccountId = (userId: string) => createHash('sha256').update(userId).digest('hex');

async function getPlayPurchase(token: string): Promise<PlayPurchase> {
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS && !process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON) {
    throw createError('Google Play server kaliti hali sozlanmagan', 503);
  }
  try {
    const client = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON
      ? await new GoogleAuth({
          credentials: JSON.parse(process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON),
          scopes: ['https://www.googleapis.com/auth/androidpublisher'],
        }).getClient()
      : await auth.getClient();
    const result = await client.request<PlayPurchase>({ url: playUrl(token) });
    return result.data;
  } catch (error) {
    const status = (error as { response?: { status?: number } }).response?.status;
    if (status === 400 || status === 404 || status === 410) throw createError('Google Play xaridi topilmadi', 400);
    throw createError('Google Play xaridini hozir tasdiqlab bo‘lmadi', 503);
  }
}

async function acknowledge(token: string): Promise<void> {
  const client = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON
    ? await new GoogleAuth({
        credentials: JSON.parse(process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON),
        scopes: ['https://www.googleapis.com/auth/androidpublisher'],
      }).getClient()
    : await auth.getClient();
  await client.request({
    url: `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PLAY_PACKAGE}/purchases/subscriptions/${PLAY_PRODUCT}/tokens/${encodeURIComponent(token)}:acknowledge`,
    method: 'POST',
    data: {},
  });
}

const accessibleStates = new Set([
  'SUBSCRIPTION_STATE_ACTIVE',
  'SUBSCRIPTION_STATE_IN_GRACE_PERIOD',
  'SUBSCRIPTION_STATE_CANCELED',
]);

/** Recompute the fast entitlement from all unrevoked grants, including Play. */
async function reconcileUser(userId: string): Promise<void> {
  const now = new Date();
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE`;
    const grants = await tx.premiumGrant.findMany({
      where: { userId, revokedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      select: { expiresAt: true },
    });
    const lifetime = grants.some(grant => grant.expiresAt === null);
    const latest = grants.reduce<Date | null>((best, grant) =>
      grant.expiresAt && (!best || grant.expiresAt > best) ? grant.expiresAt : best, null);
    await tx.user.update({
      where: { id: userId },
      data: { tier: grants.length ? 'PREMIUM' : 'FREE', premiumUntil: lifetime ? null : latest },
    });
  });
}

/** Google is authoritative for status and expiry; a client cannot grant itself Premium. */
export async function syncPlayPurchase(userId: string, token: string): Promise<{ active: boolean; expiresAt: Date | null }> {
  const hash = tokenHash(token);
  const previous = await prisma.playSubscription.findUnique({ where: { tokenHash: hash } });
  if (previous && previous.userId !== userId) throw createError('Bu obuna boshqa hisobga biriktirilgan', 409);

  const purchase = await getPlayPurchase(token);
  const accountId = purchase.externalAccountIdentifiers?.obfuscatedExternalAccountId;
  if (accountId !== playAccountId(userId)) throw createError('Xarid bu KitsuGO hisobiga tegishli emas', 403);

  const item = purchase.lineItems?.find(line =>
    line.productId === PLAY_PRODUCT &&
    line.autoRenewingPlan &&
    PLAY_BASE_PLANS.includes(line.offerDetails?.basePlanId as (typeof PLAY_BASE_PLANS)[number]));
  if (!item) throw createError('KitsuGO Premium obunasi topilmadi', 400);

  const expiry = item.expiryTime ? new Date(item.expiryTime) : null;
  const state = purchase.subscriptionState ?? 'SUBSCRIPTION_STATE_UNSPECIFIED';
  const active = Boolean(expiry && !Number.isNaN(expiry.getTime()) && expiry > new Date() && accessibleStates.has(state));
  const externalId = `play:${hash}`;
  const now = new Date();

  await prisma.$transaction(async tx => {
    const owned = await tx.playSubscription.findUnique({ where: { tokenHash: hash }, select: { userId: true } });
    if (owned && owned.userId !== userId) throw createError('Bu obuna boshqa hisobga biriktirilgan', 409);
    await tx.playSubscription.upsert({
      where: { tokenHash: hash },
      create: { userId, purchaseToken: token, tokenHash: hash, productId: PLAY_PRODUCT, basePlanId: item.offerDetails!.basePlanId!, state, expiresAt: expiry, checkedAt: now },
      update: { basePlanId: item.offerDetails!.basePlanId!, state, expiresAt: expiry, checkedAt: now },
    });
    const grant = await tx.premiumGrant.findUnique({ where: { externalId } });
    if (active) {
      if (grant && grant.userId !== userId) throw createError('Bu xarid boshqa hisobga biriktirilgan', 409);
      await tx.premiumGrant.upsert({
        where: { externalId },
        create: { userId, source: 'PLAY', externalId, expiresAt: expiry, note: `Google Play ${item.offerDetails!.basePlanId}` },
        update: { expiresAt: expiry, revokedAt: null },
      });
    } else if (grant) {
      await tx.premiumGrant.update({ where: { id: grant.id }, data: { revokedAt: now } });
    }
  });
  await reconcileUser(userId);

  // Acknowledge after granting access. A later sync retries if Google is unavailable.
  if (active && purchase.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING') {
    try { await acknowledge(token); } catch { /* Retry when the app resumes or the hourly job runs. */ }
  }
  return { active, expiresAt: active ? expiry : null };
}

export async function syncUserPlaySubscriptions(userId: string): Promise<void> {
  const rows = await prisma.playSubscription.findMany({
    where: { userId, checkedAt: { lt: new Date(Date.now() - 15 * 60_000) } },
    select: { purchaseToken: true },
  });
  for (const row of rows) {
    try { await syncPlayPurchase(userId, row.purchaseToken); } catch { /* Keep access only until the last verified expiry. */ }
  }
}

export async function syncAllPlaySubscriptions(): Promise<void> {
  const rows = await prisma.playSubscription.findMany({ select: { userId: true, purchaseToken: true } });
  for (const row of rows) {
    try { await syncPlayPurchase(row.userId, row.purchaseToken); }
    catch (error) { console.error('[Play Billing] Subscription sync failed:', error); }
  }
}
