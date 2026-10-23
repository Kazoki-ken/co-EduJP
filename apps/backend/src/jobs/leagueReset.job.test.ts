import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { League } from '@prisma/client';

const mocks = vi.hoisted(() => {
  const tx = {
    leagueLog: { create: vi.fn() },
    profile: { updateMany: vi.fn() },
    user: { findMany: vi.fn() },
    weeklyStat: { findMany: vi.fn(), createMany: vi.fn() },
  };
  const prisma = {
    leagueLog: { findFirst: vi.fn() },
    profile: { findMany: vi.fn() },
    weeklyStat: { findMany: vi.fn() },
    $transaction: vi.fn((callback: (value: typeof tx) => Promise<void>) => callback(tx)),
  };
  return { prisma, tx };
});

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));

import {
  buildLeagueDecisions,
  getLeagueWeekBounds,
  processLeagueReset,
  type LeagueMember,
} from './leagueReset.job';

const members = (league: League, scores: number[]): LeagueMember[] =>
  scores.map((score, index) => ({
    userId: `${league.toLowerCase()}-${index + 1}`,
    league,
    score,
  }));

describe('league decision rules', () => {
  it('moves at most one league from the original snapshot', () => {
    const input = [
      ...members('BRONZE', [100, 80, 60, 40, 20]),
      ...members('SILVER', [90, 70, 50, 30, 10]),
    ];
    const result = buildLeagueDecisions(input);

    expect(result.decisions).toHaveLength(input.length);
    expect(new Set(result.decisions.map((item) => item.userId)).size).toBe(input.length);
    expect(result.decisions.find((item) => item.userId === 'bronze-1')).toMatchObject({
      league: 'BRONZE',
      nextLeague: 'SILVER',
      result: 'PROMOTED',
    });
    expect(result.decisions.find((item) => item.userId === 'silver-1')).toMatchObject({
      nextLeague: 'GOLD',
    });
  });

  it('keeps leagues smaller than five unchanged', () => {
    const result = buildLeagueDecisions(members('SILVER', [100, 80, 60, 40]));
    expect(result.promotions).toBe(0);
    expect(result.demotions).toBe(0);
  });

  it('does not split a score tie at the movement boundary', () => {
    const result = buildLeagueDecisions(members('SILVER', [100, 100, 60, 10, 10]));
    expect(result.promotions).toBe(0);
    expect(result.demotions).toBe(0);
  });

  it('uses the previous calendar week even when execution is delayed', () => {
    const bounds = getLeagueWeekBounds(new Date('2026-09-16T15:30:00.000Z'));
    // Weeks are Monday–Sunday in Tashkent (UTC+5): Monday 00:00 there is Sunday 19:00 UTC.
    expect(bounds.previousStart.toISOString()).toBe('2026-09-06T19:00:00.000Z');
    expect(bounds.previousEnd.toISOString()).toBe('2026-09-13T18:59:59.999Z');
    expect(bounds.currentStart.toISOString()).toBe('2026-09-13T19:00:00.000Z');
    expect(bounds.currentEnd.toISOString()).toBe('2026-09-20T18:59:59.999Z');
  });
});

describe('processLeagueReset', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    mocks.prisma.leagueLog.findFirst.mockResolvedValue(null);
    mocks.tx.leagueLog.create.mockResolvedValue({});
    mocks.tx.profile.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.user.findMany.mockResolvedValue([]);
    mocks.tx.weeklyStat.findMany.mockResolvedValue([]);
    mocks.tx.weeklyStat.createMany.mockResolvedValue({ count: 0 });
  });

  it('reads profiles once and never promotes a Bronze winner again as Silver', async () => {
    const snapshot = [
      ...members('BRONZE', [100, 80, 60, 40, 20]),
      ...members('SILVER', [90, 70, 50, 30, 10]),
    ];
    mocks.prisma.profile.findMany.mockResolvedValue(
      snapshot.map(({ userId, league }) => ({ userId, league })),
    );
    mocks.prisma.weeklyStat.findMany.mockResolvedValue(
      snapshot.map(({ userId, score }) => ({
        userId,
        coinsEarned: score,
        xpEarned: 0,
      })),
    );

    await processLeagueReset(new Date('2026-09-14T00:00:00.000Z'));

    expect(mocks.prisma.profile.findMany).toHaveBeenCalledTimes(1);
    const bronzeWinnerCalls = mocks.tx.profile.updateMany.mock.calls.filter(
      ([arg]) => arg.where.userId.in.includes('bronze-1'),
    );
    expect(bronzeWinnerCalls).toHaveLength(1);
    expect(bronzeWinnerCalls[0]?.[0].data.league).toBe('SILVER');
  });
});
