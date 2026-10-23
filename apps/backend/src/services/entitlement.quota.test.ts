import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const state = {
    dailyGameCount: 0,
    dailyAiCount: 0,
    dailyTtsCount: 0,
    quotaDate: new Date('2026-09-15T08:00:00.000Z') as Date | null,
    quotaTimezoneOffset: -300 as number | null,
  };

  const profile = {
    findUnique: vi.fn(async () => ({ ...state })),
    update: vi.fn(async ({ data }: any) => {
      for (const field of ['dailyGameCount', 'dailyAiCount', 'dailyTtsCount'] as const) {
        const value = data[field];
        if (typeof value === 'number') state[field] = value;
        if (value?.increment) state[field] += value.increment;
      }
      if (data.quotaDate) state.quotaDate = data.quotaDate;
      if (data.quotaTimezoneOffset !== undefined) {
        state.quotaTimezoneOffset = data.quotaTimezoneOffset;
      }
      return { ...state };
    }),
  };
  const tx = {
    $queryRaw: vi.fn(async (_query: TemplateStringsArray, ..._values: unknown[]) => [
      { id: 'profile-1' },
    ]),
    user: {
      findUnique: vi.fn(async () => ({ tier: 'FREE', premiumUntil: null })),
    },
    profile,
  };
  const prisma = {
    siteConfiguration: { findMany: vi.fn(async () => []) },
    $transaction: vi.fn(async (callback: (database: typeof tx) => Promise<void>) =>
      callback(tx),
    ),
  };

  return { prisma, profile, state, tx };
});

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));

import {
  consumeChatQuota,
  consumeGameQuota,
  normalizeTimezoneOffset,
  quotaTimezoneFor,
} from './entitlement.service';

describe('atomic daily quota', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-15T10:00:00.000Z'));
    vi.clearAllMocks();
    Object.assign(mocks.state, {
      dailyGameCount: 0,
      dailyAiCount: 0,
      dailyTtsCount: 0,
      quotaDate: new Date('2026-09-15T08:00:00.000Z'),
      quotaTimezoneOffset: -300,
    });
    mocks.prisma.siteConfiguration.findMany.mockResolvedValue([]);
  });

  afterEach(() => vi.useRealTimers());

  it('locks the profile before reading and incrementing its counter', async () => {
    // Free games are unlimited by default; an admin can still set a cap.
    mocks.prisma.siteConfiguration.findMany.mockResolvedValue([{ key: 'limit_free_dailyGames', value: '5' }] as never);
    mocks.state.dailyGameCount = 4;

    await consumeGameQuota('user-1', -300, mocks.tx as any);

    const sql = mocks.tx.$queryRaw.mock.calls[0]![0].join(' ');
    expect(sql).toContain('FOR UPDATE');
    expect(mocks.tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.profile.findUnique.mock.invocationCallOrder[0],
    );
    expect(mocks.state.dailyGameCount).toBe(5);

    await expect(consumeGameQuota('user-1', -300, mocks.tx as any))
      .rejects.toMatchObject({ statusCode: 402 });
    expect(mocks.profile.update).toHaveBeenCalledTimes(1);
  });

  it('wraps standalone AI quota spending in a database transaction', async () => {
    // Free accounts have no AI by default; an admin-set allowance is spent here.
    mocks.prisma.siteConfiguration.findMany.mockResolvedValue([{ key: 'limit_free_dailyAiMessages', value: '10' }] as never);
    await consumeChatQuota('user-1', -300);

    expect(mocks.prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(mocks.tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(mocks.state.dailyAiCount).toBe(1);
  });

  it('resets all counters together on the first use of a new local day', async () => {
    mocks.state.dailyGameCount = 5;
    mocks.state.dailyAiCount = 7;
    mocks.state.dailyTtsCount = 9;
    mocks.state.quotaDate = new Date('2026-09-14T08:00:00.000Z');

    await consumeGameQuota('user-1', -300, mocks.tx as any);

    expect(mocks.state).toMatchObject({
      dailyGameCount: 1,
      dailyAiCount: 0,
      dailyTtsCount: 0,
      quotaTimezoneOffset: -300,
    });
  });
});

describe('free plan defaults', () => {
  it('counts free games without ever refusing one', async () => {
    mocks.prisma.siteConfiguration.findMany.mockResolvedValue([]);
    mocks.state.dailyGameCount = 40;
    mocks.state.quotaDate = new Date();
    await expect(consumeGameQuota('user-1', -300, mocks.tx as any)).resolves.toBeUndefined();
    expect(mocks.state.dailyGameCount).toBe(41);
  });
});

describe('quota timezone policy', () => {
  it('accepts a timezone change only when it cannot change the calendar day', () => {
    const now = new Date('2026-09-15T20:00:00.000Z');

    expect(quotaTimezoneFor(-300, -240, now)).toBe(-240);
    expect(quotaTimezoneFor(-300, 0, now)).toBe(-300);
  });

  it('accepts the first valid offset and rejects forged extremes', () => {
    expect(quotaTimezoneFor(null, 345)).toBe(345);
    expect(normalizeTimezoneOffset(10_000)).toBe(0);
    expect(normalizeTimezoneOffset(Number.NaN)).toBe(0);
  });
});
