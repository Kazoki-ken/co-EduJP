import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  prisma: {
    gameSession: { findMany: vi.fn() },
    userWordProgress: { count: vi.fn() },
    userKanjiProgress: { count: vi.fn() },
  },
}));

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));

import { getWeeklyActivity } from './activity.service';

describe('weekly activity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.userWordProgress.count.mockResolvedValue(12);
    mocks.prisma.userKanjiProgress.count.mockResolvedValue(2);
  });

  it('builds a Monday-first week in the learner’s own timezone', async () => {
    // Tashkent is UTC+5: getTimezoneOffset() is -300.
    // Sunday 2026-12-06 01:00 local = Saturday 2026-12-05 20:00 UTC.
    const now = new Date('2026-12-05T20:00:00Z');
    mocks.prisma.gameSession.findMany.mockResolvedValue([
      { createdAt: new Date('2026-11-30T05:00:00Z') }, // Monday 10:00 local
      { createdAt: new Date('2026-11-30T15:00:00Z') }, // Monday again
      { createdAt: new Date('2026-12-02T20:30:00Z') }, // Thursday 01:30 local, Wednesday in UTC
      { createdAt: new Date('2026-12-05T19:30:00Z') }, // Sunday 00:30 local
    ]);

    const result = await getWeeklyActivity('user-1', -300, now);

    expect(result.todayIndex).toBe(6);
    expect(result.week.map((day) => day.date)).toEqual([
      '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06',
    ]);
    expect(result.week.map((day) => day.active)).toEqual([true, false, false, true, false, false, true]);
    expect(result.activeDays).toBe(3);
    expect(result.reviewedToday).toEqual({ words: 12, kanji: 2 });

    // The week starts at local Monday 00:00 (Sunday 19:00 UTC).
    expect(mocks.prisma.gameSession.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'user-1', completed: true, createdAt: { gte: new Date('2026-11-29T19:00:00Z') } },
    }));
    // Today's reviews start at local midnight and exclude cards back in the queue.
    expect(mocks.prisma.userWordProgress.count).toHaveBeenCalledWith({
      where: { userId: 'user-1', lastReviewedAt: { gte: new Date('2026-12-05T19:00:00Z') }, nextReviewDate: { gt: now } },
    });
  });

  it('starts a new week on Monday', async () => {
    mocks.prisma.gameSession.findMany.mockResolvedValue([]);
    const result = await getWeeklyActivity('user-1', 0, new Date('2026-12-07T08:00:00Z'));
    expect(result.todayIndex).toBe(0);
    expect(result.week[0].date).toBe('2026-12-07');
    expect(result.activeDays).toBe(0);
  });
});
