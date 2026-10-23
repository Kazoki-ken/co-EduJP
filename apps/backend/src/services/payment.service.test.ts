import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  let status = 'SUBMITTED';
  let transactionQueue = Promise.resolve();

  const paymentRequest = {
    updateMany: vi.fn(async ({ where, data }: any) => {
      if (where.status && status !== where.status) return { count: 0 };
      status = data.status ?? status;
      return { count: 1 };
    }),
    findUnique: vi.fn(async () => ({
      id: 'payment-1', userId: 'user-1', plan: 'monthly', months: 1,
      amount: 25_000, status,
    })),
    update: vi.fn(async ({ data }: any) => ({
      id: 'payment-1', userId: 'user-1', status, ...data,
    })),
  };

  const prisma = {
    paymentRequest,
    $transaction: vi.fn((callback: (tx: any) => Promise<any>) => {
      const result = transactionQueue.then(() => callback({ paymentRequest }));
      transactionQueue = result.then(() => undefined, () => undefined);
      return result;
    }),
  };

  return {
    prisma,
    grantPremiumInTransaction: vi.fn(async () => ({ grant: { id: 'grant-1' } })),
    reset() {
      status = 'SUBMITTED';
      transactionQueue = Promise.resolve();
    },
  };
});

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));
vi.mock('./entitlement.service', () => ({
  grantPremiumInTransaction: mocks.grantPremiumInTransaction,
}));

import { approvePayment, rejectPayment } from './payment.service';

describe('payment decision idempotency', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.reset();
  });

  it('grants premium only once when two approvals arrive together', async () => {
    const [first, second] = await Promise.all([
      approvePayment('payment-1', 'admin-1'),
      approvePayment('payment-1', 'admin-2'),
    ]);

    expect(first.alreadyDone).toBe(false);
    expect(second.alreadyDone).toBe(true);
    expect(mocks.grantPremiumInTransaction).toHaveBeenCalledTimes(1);
    expect(mocks.grantPremiumInTransaction).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ externalId: 'telegram-payment:payment-1' }),
    );
  });

  it('allows only one winner when approve and reject arrive together', async () => {
    const results = await Promise.allSettled([
      approvePayment('payment-1', 'admin-1'),
      rejectPayment('payment-1', 'admin-2', 'Mos kelmadi'),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(mocks.grantPremiumInTransaction).toHaveBeenCalledTimes(1);
  });
});
