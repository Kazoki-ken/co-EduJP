import fs from 'node:fs';
import path from 'node:path';
import { AppStoreServerAPIClient, Environment, SignedDataVerifier, type JWSTransactionDecodedPayload, type JWSRenewalInfoDecodedPayload } from '@apple/app-store-server-library';
import { createError } from '../middleware/error.middleware';
import { appleClientId } from './identity';

export const appleProducts = () => ({
  monthly: process.env.APPLE_PREMIUM_MONTHLY_ID?.trim() || 'uz.edujp.premium.monthly',
  yearly: process.env.APPLE_PREMIUM_YEARLY_ID?.trim() || 'uz.edujp.premium.yearly',
});
function appId() { const n = Number(process.env.APPLE_APP_ID); if (!Number.isSafeInteger(n) || n <= 0) throw createError('App Store to‘lovlari serverda hali sozlanmagan.', 503); return n; }
function roots() { return ['AppleRootCA-G3.cer', 'AppleRootCA-G2.cer'].map(name => fs.readFileSync(path.resolve(__dirname, '../../certs', name))); }
function verifier(environment: Environment) { return new SignedDataVerifier(roots(), true, environment, appleClientId(), appId()); }
function client(environment: Environment) {
  const kid = process.env.APPLE_IAP_KEY_ID?.trim(), issuer = process.env.APPLE_IAP_ISSUER_ID?.trim();
  const key = process.env.APPLE_IAP_PRIVATE_KEY_PATH ? fs.readFileSync(process.env.APPLE_IAP_PRIVATE_KEY_PATH, 'utf8') : process.env.APPLE_IAP_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!kid || !issuer || !key) throw createError('App Store to‘lovlari serverda hali sozlanmagan.', 503);
  return new AppStoreServerAPIClient(key, kid, issuer, appleClientId(), environment);
}
export function assertAppleBillingReady() { appId(); client(Environment.PRODUCTION); roots(); }
export type AppleStatus = { environment: Environment; transaction: JWSTransactionDecodedPayload; renewal?: JWSRenewalInfoDecodedPayload; status: number };
export type AppleEnvironment = 'Production' | 'Sandbox';
async function statusInEnvironment(id: string, environment: Environment): Promise<AppleStatus> {
  const api = client(environment), verify = verifier(environment);
  const seed = await api.getTransactionInfo(id);
  if (!seed.signedTransactionInfo) throw createError('Apple xaridi topilmadi.', 400);
  const transaction = await verify.verifyAndDecodeTransaction(seed.signedTransactionInfo);
  if (!transaction.originalTransactionId) throw createError('Apple obunasi noto‘g‘ri.', 400);
  const current = await api.getAllSubscriptionStatuses(transaction.originalTransactionId);
  if (current.bundleId !== appleClientId()) throw createError('Bu xarid KitsuGO uchun emas.', 403);
  const entries = current.data?.flatMap(group => group.lastTransactions ?? []) ?? [];
  const matches: AppleStatus[] = [];
  for (const item of entries) {
    if (item.originalTransactionId !== transaction.originalTransactionId || !item.signedTransactionInfo) continue;
    const latest = await verify.verifyAndDecodeTransaction(item.signedTransactionInfo);
    const renewal = item.signedRenewalInfo ? await verify.verifyAndDecodeRenewalInfo(item.signedRenewalInfo) : undefined;
    if (latest.originalTransactionId !== transaction.originalTransactionId || (renewal?.originalTransactionId && renewal.originalTransactionId !== transaction.originalTransactionId)) throw createError('Apple obunasi mos kelmadi.', 403);
    matches.push({ environment, transaction: latest, renewal, status: Number(item.status) });
  }
  matches.sort((a, b) => (b.transaction.signedDate ?? 0) - (a.transaction.signedDate ?? 0));
  if (!matches.length) throw createError('Apple obunasi topilmadi.', 400);
  return matches[0];
}
export async function loadAppleStatus(id: string, environment?: AppleEnvironment): Promise<AppleStatus> {
  try {
    // StoreKit supplies a routing hint. Access still requires Apple's signed API
    // response, the correct bundle, product and the user's appAccountToken.
    // A pre-release app cannot call Production at all (Apple returns HTTP 401).
    if (environment === 'Sandbox') {
      if (process.env.APPLE_ALLOW_SANDBOX !== 'true') throw createError('Sandbox xaridlari bu serverda yoqilmagan.', 403);
      return await statusInEnvironment(id, Environment.SANDBOX);
    }
    return await statusInEnvironment(id, Environment.PRODUCTION);
  }
  catch (e) {
    // Never treat API outages or verification failures as a reason to trust sandbox input.
    if (environment !== 'Sandbox' && process.env.APPLE_ALLOW_SANDBOX === 'true' && (e as { apiError?: number }).apiError === 4040010) return statusInEnvironment(id, Environment.SANDBOX);
    if ((e as { statusCode?: number }).statusCode) throw e;
    throw createError('Apple xaridini tekshirib bo‘lmadi. Qayta urinib ko‘ring.', 503);
  }
}
export async function decodeAppleNotification(signedPayload: string) {
  try { return await verifier(Environment.PRODUCTION).verifyAndDecodeNotification(signedPayload); }
  catch {
    if (process.env.APPLE_ALLOW_SANDBOX === 'true') {
      try { return await verifier(Environment.SANDBOX).verifyAndDecodeNotification(signedPayload); } catch { /* Reject every untrusted payload. */ }
    }
    throw createError('Apple bildirishnomasi tasdiqlanmadi.', 401);
  }
}
