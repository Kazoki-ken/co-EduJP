import { afterEach, describe, expect, it, vi } from 'vitest';
import { appleAccess } from './subscriptions';
import type { AppleStatus } from './store';

const current = (patch: Partial<AppleStatus> = {}): AppleStatus => ({
  environment: 'Production', status: 1,
  transaction: { originalTransactionId: '100', transactionId: '101', productId: 'uz.edujp.premium.monthly', type: 'Auto-Renewable Subscription', expiresDate: 20000 },
  ...patch,
} as AppleStatus);
describe('Apple subscription entitlement policy', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('requires an allowed renewable product and unexpired active status', () => {
    expect(appleAccess(current(), 10000)).toEqual({ active: true, expiresAt: new Date(20000) });
    expect(appleAccess(current(), 30000).active).toBe(false);
  });
  it.each([2, 3, 5])('never grants access for Apple status %s', status => expect(appleAccess(current({ status }), 10000).active).toBe(false));
  it('only grants grace access through the verified grace date', () => {
    expect(appleAccess(current({ status: 4 }), 10000).active).toBe(false);
    expect(appleAccess(current({ status: 4, renewal: { gracePeriodExpiresDate: 15000 } }), 10000).active).toBe(true);
    expect(appleAccess(current({ status: 4, renewal: { gracePeriodExpiresDate: 9000 } }), 10000).active).toBe(false);
  });
  it('rejects revoked, upgraded and unrelated products', () => {
    const t = current().transaction;
    expect(appleAccess(current({ transaction: { ...t, revocationDate: 8000 } }), 10000).active).toBe(false);
    expect(appleAccess(current({ transaction: { ...t, isUpgraded: true } }), 10000).active).toBe(false);
    expect(() => appleAccess(current({ transaction: { ...t, productId: 'unrelated' } }), 10000)).toThrow();
    expect(() => appleAccess(current({ transaction: { ...t, inAppOwnershipType: 'FAMILY_SHARED' } }), 10000)).toThrow();
  });
});
