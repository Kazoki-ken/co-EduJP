import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ prisma: { profile: { findUnique: vi.fn(), update: vi.fn() } } }));
vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));

import { recordStudyDay, streakAfterStudy } from './streak.service';

const TASHKENT = -300;

describe('study days', () => {
  beforeEach(() => vi.clearAllMocks());

  it('keeps, extends or restarts the streak by the learner\'s own calendar', () => {
    const now = new Date('2026-10-20T18:30:00Z'); // 23:30 in Tashkent
    expect(streakAfterStudy({ streak: 4, lastGameDate: new Date('2026-10-20T03:00:00Z') }, now, TASHKENT)).toEqual({ streak: 4, newDay: false });
    expect(streakAfterStudy({ streak: 4, lastGameDate: new Date('2026-10-19T18:30:00Z') }, now, TASHKENT)).toEqual({ streak: 5, newDay: true });
    expect(streakAfterStudy({ streak: 4, lastGameDate: new Date('2026-10-10T10:00:00Z') }, now, TASHKENT)).toEqual({ streak: 1, newDay: true });
    expect(streakAfterStudy({ streak: 0, lastGameDate: null }, now, TASHKENT)).toEqual({ streak: 1, newDay: true });
  });

  it('a JLPT test or a video lesson counts like a game', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-20T06:00:00Z'));
    mocks.prisma.profile.findUnique.mockResolvedValue({ streak: 2, lastGameDate: new Date('2026-10-19T06:00:00Z') });
    await recordStudyDay('u1', TASHKENT);
    expect(mocks.prisma.profile.update).toHaveBeenCalledWith({
      where: { userId: 'u1' },
      data: expect.objectContaining({ streak: 3, lastGameDate: new Date('2026-10-20T06:00:00Z'), dailyTestCount: 0 }),
    });
    vi.useRealTimers();
  });

  it('never fails the lesson when the streak cannot be saved', async () => {
    mocks.prisma.profile.findUnique.mockRejectedValue(new Error('db down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(recordStudyDay('u1', TASHKENT)).resolves.toBeUndefined();
  });
});
