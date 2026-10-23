import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ prisma: { profile: { updateMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() } } }));
vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));

import { resetBrokenStreaks, startOfYesterdayTashkent, syncStreakAndDailyCounts } from './streak.service';

describe('broken streaks', () => {
  beforeEach(() => vi.clearAllMocks());

  it('measures "yesterday" in Tashkent time', () => {
    // 20 Oct 02:00 in Tashkent is still 19 Oct 21:00 UTC.
    expect(startOfYesterdayTashkent(new Date('2026-10-19T21:00:00Z')).toISOString()).toBe('2026-10-18T19:00:00.000Z');
    // 20 Oct 23:00 in Tashkent → yesterday began 19 Oct 00:00 Tashkent.
    expect(startOfYesterdayTashkent(new Date('2026-10-20T18:00:00Z')).toISOString()).toBe('2026-10-18T19:00:00.000Z');
  });

  it('zeroes streaks whose last game was before yesterday, for everyone', async () => {
    mocks.prisma.profile.updateMany.mockResolvedValue({ count: 3 });
    await expect(resetBrokenStreaks(new Date('2026-10-20T06:00:00Z'))).resolves.toBe(3);
    expect(mocks.prisma.profile.updateMany).toHaveBeenCalledWith({
      where: { streak: { gt: 0 }, OR: [{ lastGameDate: null }, { lastGameDate: { lt: new Date('2026-10-18T19:00:00.000Z') } }] },
      data: { streak: 0 },
    });
  });

  it('a learner back after ten days sees 0 at once', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-20T06:00:00Z'));
    mocks.prisma.profile.findUnique.mockResolvedValue({
      userId: 'u1', streak: 1, lastGameDate: new Date('2026-10-10T06:00:00Z'), dailyTestCount: 0, dailyMatchCount: 0, dailyWriteCount: 0,
    });
    mocks.prisma.profile.update.mockImplementation(async ({ data }: { data: object }) => data);
    await syncStreakAndDailyCounts('u1', -300);
    expect(mocks.prisma.profile.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ streak: 0 }) }));
    vi.useRealTimers();
  });
});
