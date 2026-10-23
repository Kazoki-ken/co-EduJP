import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  gameSession: { findUnique: vi.fn(), create: vi.fn() },
  profile: { findUnique: vi.fn() },
  consumeGameQuota: vi.fn(),
  getLearningWordIds: vi.fn(),
}));
vi.mock('../lib/prisma', () => ({ default: { user: mocks.user, gameSession: mocks.gameSession, profile: mocks.profile } }));
vi.mock('./entitlement.service', () => ({
  consumeGameQuota: mocks.consumeGameQuota,
  effectiveTier: (user: { tier: string }) => user.tier,
}));
vi.mock('./learningPool.service', () => ({ getLearningWordIds: mocks.getLearningWordIds, ensureLearningProgress: vi.fn() }));

import { assertGameAccess } from './game-access.service';
import { generateSession, submitSession } from './game.service';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.findUnique.mockResolvedValue({ role: 'USER', tier: 'PREMIUM' });
});

describe('temporary admin-only Kosmik access', () => {
  it('rejects ordinary Premium users before creating a session or charging daily quota', async () => {
    await expect(generateSession({ userId: 'user-1', gameType: 'SHOOTER', dueOnly: true }))
      .rejects.toMatchObject({ statusCode: 403, message: expect.stringContaining('Kosmik hozircha yopiq') });
    expect(mocks.getLearningWordIds).not.toHaveBeenCalled();
    expect(mocks.consumeGameQuota).not.toHaveBeenCalled();
    expect(mocks.gameSession.create).not.toHaveBeenCalled();
  });

  it('uses the current database role and allows admins regardless of their Premium plan', async () => {
    mocks.user.findUnique.mockResolvedValue({ role: 'ADMIN', tier: 'FREE' });
    await expect(assertGameAccess('admin-1', 'SHOOTER')).resolves.toBeUndefined();
    expect(mocks.user.findUnique).toHaveBeenCalledWith({ where: { id: 'admin-1' }, select: { role: true, tier: true, premiumUntil: true } });
  });

  it('does not grant access to a deleted account', async () => {
    mocks.user.findUnique.mockResolvedValue(null);
    await expect(assertGameAccess('deleted', 'SHOOTER')).rejects.toMatchObject({ statusCode: 403 });
  });

  it.each(['FLASHCARD', 'TEST', 'MATCH', 'WRITE', 'MIXED'] as const)
    ('leaves the learning game %s free without a user lookup', async (type) => {
      await expect(assertGameAccess('user-1', type)).resolves.toBeUndefined();
      expect(mocks.user.findUnique).not.toHaveBeenCalled();
    });

  it('opens Blok jumboq to Premium learners', async () => {
    await expect(assertGameAccess('user-1', 'BLOCKS')).resolves.toBeUndefined();
  });

  it('asks free learners to upgrade for Blok jumboq with 402', async () => {
    mocks.user.findUnique.mockResolvedValue({ role: 'USER', tier: 'FREE', premiumUntil: null });
    await expect(assertGameAccess('user-1', 'BLOCKS'))
      .rejects.toMatchObject({ statusCode: 402, message: expect.stringContaining('Premium') });
  });

  it('lets a free admin test Blok jumboq', async () => {
    mocks.user.findUnique.mockResolvedValue({ role: 'ADMIN', tier: 'FREE', premiumUntil: null });
    await expect(assertGameAccess('admin-1', 'BLOCKS')).resolves.toBeUndefined();
  });

  it('blocks old Kosmik sessions from being submitted or awarding XP after access is withdrawn', async () => {
    mocks.gameSession.findUnique.mockResolvedValue({ userId: 'user-1', gameType: 'SHOOTER', completed: false });
    await expect(submitSession('user-1', { sessionId: 'old-session', answers: [] }))
      .rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.profile.findUnique).not.toHaveBeenCalled();
  });

  it('still allows an admin to retrieve the saved result of their Kosmik run', async () => {
    mocks.user.findUnique.mockResolvedValue({ role: 'ADMIN' });
    const result = { sessionId: 'old-session', totalQuestions: 4, xpEarned: 20 };
    mocks.gameSession.findUnique.mockResolvedValue({ userId: 'admin-1', gameType: 'SHOOTER', completed: true, resultJson: result });
    await expect(submitSession('admin-1', { sessionId: 'old-session', answers: [] })).resolves.toEqual(result);
  });
});
