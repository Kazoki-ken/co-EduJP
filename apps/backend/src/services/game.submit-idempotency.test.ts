import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  prisma: {
    gameSession: { findUnique: vi.fn() },
    profile: { findUnique: vi.fn() },
    word: { findMany: vi.fn() },
    userWordProgress: { findMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));

import { mixedPlanForSession, profileRewardForCorrectAnswer, submitSession } from './game.service';
import { buildMixedPlan, buildReviewPlan } from '../utils/mixedPlan';

describe('game reward policy', () => {
  it('rebuilds a session with the current planner', () => {
    const session = { wordIds: Array.from({ length: 6 }, (_, i) => `w${i}`), reviewOnly: false, resultJson: { mixedPlanVersion: 4 } };
    expect(mixedPlanForSession(session)).toEqual(buildMixedPlan(session.wordIds));
    expect(mixedPlanForSession({ ...session, reviewOnly: true })).toEqual(buildReviewPlan(session.wordIds));
  });
  it.each([
    ['FLASHCARD', 0],
    ['TEST', 0],
    ['MATCH', 0],
    ['WRITE', 0],
    ['MIXED', 0],
    ['SHOOTER', 5],
    ['BLOCKS', 5],
  ] as const)('%s awards the expected profile XP and never awards coins', (gameType, xp) => {
    expect(profileRewardForCorrectAnswer(gameType)).toEqual({ xp, coins: 0 });
  });
});

describe('submitSession idempotency', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([true, false])('FLASHCARD leaves existing and unseen SRS unchanged (known=%s)', async (known) => {
    const nextReviewDate = new Date('2026-11-01T12:00:00Z');
    const wordIds = ['existing-card', 'unseen-card'];
    mocks.prisma.gameSession.findUnique.mockResolvedValue({
      id: 'flashcard-session', userId: 'user-1', wordIds, gameType: 'FLASHCARD',
      completed: false, reviewOnly: false, expiresAt: new Date(Date.now() + 60_000),
    });
    mocks.prisma.profile.findUnique.mockResolvedValue({ userId: 'user-1', streak: 1, lastGameDate: new Date() });
    mocks.prisma.word.findMany.mockResolvedValue(wordIds.map(id => ({
      id, japaneseWord: `日本-${id}`, hiragana: `ひらがな-${id}`, meaning: `meaning-${id}`,
    })));
    mocks.prisma.userWordProgress.findMany.mockResolvedValue([
      { wordId: 'existing-card', level: 3, xp: 2, nextReviewDate },
    ]);
    const progressUpsert = vi.fn();
    const weeklyUpsert = vi.fn().mockResolvedValue({});
    const tx = {
      gameSession: { updateMany: vi.fn().mockResolvedValue({ count: 1 }), update: vi.fn().mockResolvedValue({}) },
      profile: { update: vi.fn().mockResolvedValue({}), findUnique: vi.fn() },
      userWordProgress: { upsert: progressUpsert, count: vi.fn() },
      weeklyStat: { upsert: weeklyUpsert },
      badge: { findMany: vi.fn().mockResolvedValue([]) },
      userBadge: { findMany: vi.fn().mockResolvedValue([]), createMany: vi.fn() },
      savedWord: { count: vi.fn() },
    };
    mocks.prisma.$transaction.mockImplementation(callback => callback(tx));

    const result = await submitSession('user-1', {
      sessionId: 'flashcard-session',
      answers: wordIds.map(wordId => ({ wordId, answer: known ? `meaning-${wordId}` : '__FLASHCARD_UNKNOWN__' })),
    });

    expect(progressUpsert).not.toHaveBeenCalled();
    expect(result.srsUpdates.find(update => update.wordId === 'existing-card')).toMatchObject({
      oldLevel: 3, newLevel: 3, oldXp: 2, newXp: 2, nextReviewDate: nextReviewDate.toISOString(),
    });
    expect(result).toMatchObject({ totalCorrect: known ? 2 : 0, xpEarned: 0, coinsEarned: 0 });
    expect(weeklyUpsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({ wordsLearned: 0 }),
    }));
  });

  it.each([
    { correct: true, reviewOnly: true, size: 40 }, { correct: false, reviewOnly: true, size: 40 },
    { correct: true, reviewOnly: false, size: 40 }, { correct: false, reviewOnly: false, size: 40 },
    { correct: true, reviewOnly: true, size: 3 }, { correct: false, reviewOnly: true, size: 3 },
  ])('MIXED preserves matching SRS and scores recall ($correct, review=$reviewOnly, words=$size)', async ({ correct, reviewOnly, size }) => {
    let wordIds = Array.from({ length: size }, (_, index) => `word-${index}`);
    if (reviewOnly && size === 3) {
      // Exercise the reported case: all three due words first appear as pairs.
      for (let seed = 0; seed < 100; seed++) {
        const candidate = Array.from({ length: size }, (_, index) => `word-${seed}-${index}`);
        if (buildReviewPlan(candidate).rounds[0]?.kind === 'MATCH') {
          wordIds = candidate;
          break;
        }
      }
    }
    const plan = (reviewOnly ? buildReviewPlan : buildMixedPlan)(wordIds);
    expect(plan.rounds.some(round => round.kind === 'TEST')).toBe(true);
    if (size === 3) {
      expect(plan.rounds.map(round => round.kind)).toEqual(['MATCH', 'TEST', 'TEST', 'TEST']);
    } else {
      expect(plan.rounds.some(round => round.kind === 'WRITE')).toBe(true);
    }
    const matchingIds = new Set(plan.rounds.filter(round => round.kind === 'MATCH').flatMap(round => round.wordIds));
    const recallIds = new Set(plan.rounds.filter(round => round.kind !== 'MATCH').flatMap(round => round.wordIds));
    const reviewDate = new Date('2026-01-01T00:00:00Z');
    mocks.prisma.gameSession.findUnique.mockResolvedValue({
      id: 'review-1', userId: 'user-1', wordIds, gameType: 'MIXED',
      completed: false, reviewOnly, resultJson: { mixedPlanVersion: 4 }, expiresAt: new Date(Date.now() + 60_000), createdAt: new Date(),
    });
    mocks.prisma.profile.findUnique.mockResolvedValue({ userId: 'user-1', streak: 0, lastGameDate: null });
    mocks.prisma.word.findMany.mockResolvedValue(wordIds.map(id => ({
      id, japaneseWord: `日本-${id}`, hiragana: `ひらがな-${id}`, meaning: `meaning-${id}`,
    })));
    mocks.prisma.userWordProgress.findMany.mockResolvedValue(wordIds.map(wordId => ({
      wordId, level: 2, xp: 2, nextReviewDate: reviewDate,
    })));
    const progressUpsert = vi.fn().mockResolvedValue({});
    const weeklyUpsert = vi.fn().mockResolvedValue({});
    const perfectBadge = { id: 'perfect', name: 'Perfect', badgeType: 'PERFECT_GAME', threshold: 1 };
    const tx = {
      gameSession: { updateMany: vi.fn().mockResolvedValue({ count: 1 }), update: vi.fn().mockResolvedValue({}), count: vi.fn().mockResolvedValue(1) },
      profile: { update: vi.fn().mockResolvedValue({}), findUnique: vi.fn() },
      userWordProgress: { upsert: progressUpsert, count: vi.fn() },
      weeklyStat: { upsert: weeklyUpsert },
      badge: { findMany: vi.fn().mockResolvedValue([perfectBadge]) },
      userBadge: { findMany: vi.fn().mockResolvedValue([]), createMany: vi.fn().mockResolvedValue({ count: 1 }) },
      savedWord: { count: vi.fn() },
    };
    mocks.prisma.$transaction.mockImplementation(callback => callback(tx));
    const submittedAt = Date.now();
    const result = await submitSession('user-1', {
      sessionId: 'review-1',
      answers: plan.rounds.flatMap(round => round.wordIds.map(wordId => ({
        wordId, roundIndex: round.index, answer: correct && round.kind !== 'MATCH' ? round.kind === 'WRITE' ? `日本-${wordId}` : `meaning-${wordId}` : 'wrong-answer',
      }))),
    });
    expect(progressUpsert).toHaveBeenCalledTimes(recallIds.size);
    const mutatedIds = new Set(progressUpsert.mock.calls.map(([mutation]) => mutation.where.userId_wordId.wordId));
    expect(mutatedIds).toEqual(recallIds);
    for (const wordId of matchingIds) {
      if (recallIds.has(wordId)) continue;
      expect(result.srsUpdates.find(update => update.wordId === wordId)).toBeUndefined();
    }
    for (const wordId of recallIds) {
      expect(result.srsUpdates.find(update => update.wordId === wordId)).toMatchObject({
        oldLevel: 2, newLevel: correct ? 3 : 1, oldXp: 2, newXp: 0,
      });
      if (!correct) {
        const nextReview = Date.parse(result.srsUpdates.find(update => update.wordId === wordId)!.nextReviewDate);
        expect(nextReview).toBeGreaterThanOrEqual(submittedAt + 10 * 60 * 1000);
        expect(nextReview).toBeLessThanOrEqual(Date.now() + 10 * 60 * 1000);
      }
    }
    const total = plan.rounds.filter(round => round.kind !== 'MATCH').length;
    expect(result).toMatchObject({ totalQuestions: total, totalCorrect: correct ? total : 0, accuracy: correct ? 100 : 0 });
    expect(result.answerStats).toEqual({ total, correct: correct ? total : 0, wrong: correct ? 0 : total, accuracy: correct ? 100 : 0 });
    expect(weeklyUpsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({ totalQuestions: total, correctAnswers: correct ? total : 0 }),
    }));
    expect(tx.gameSession.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ resultJson: expect.objectContaining({ totalQuestions: total, totalCorrect: correct ? total : 0, accuracy: correct ? 100 : 0 }) }),
    }));
    expect(result.badgesEarned.map(badge => badge.id)).toEqual(correct ? ['perfect'] : []);
  });

  it('applies a concurrent duplicate submission exactly once and returns the stored result', async () => {
    const sessionState: any = {
      id: 'session-1',
      userId: 'user-1',
      wordIds: ['word-1'],
      gameType: 'TEST',
      completed: false,
      reviewOnly: false,
      resultJson: null,
      expiresAt: new Date(Date.now() + 60_000),
      createdAt: new Date(),
    };

    mocks.prisma.gameSession.findUnique.mockImplementation(async () => ({ ...sessionState }));
    mocks.prisma.profile.findUnique.mockResolvedValue({
      userId: 'user-1',
      streak: 0,
      lastGameDate: null,
    });
    mocks.prisma.word.findMany.mockResolvedValue([{
      id: 'word-1',
      japaneseWord: '本',
      hiragana: 'ほん',
      meaning: 'kitob',
    }]);
    mocks.prisma.userWordProgress.findMany.mockResolvedValue([]);

    const rewardUpdate = vi.fn().mockResolvedValue({});
    const progressUpsert = vi.fn().mockResolvedValue({});
    const weeklyUpsert = vi.fn().mockResolvedValue({});
    const saveResult = vi.fn().mockImplementation(async ({ data }: any) => {
      sessionState.resultJson = data.resultJson;
      return { ...sessionState };
    });

    const tx = {
      gameSession: {
        updateMany: vi.fn().mockImplementation(async () => {
          if (sessionState.completed) return { count: 0 };
          sessionState.completed = true;
          return { count: 1 };
        }),
        findUnique: vi.fn().mockImplementation(async () => ({ ...sessionState })),
        update: saveResult,
        count: vi.fn(),
      },
      profile: { update: rewardUpdate, findUnique: vi.fn() },
      userWordProgress: { upsert: progressUpsert, count: vi.fn() },
      weeklyStat: { upsert: weeklyUpsert },
      badge: { findMany: vi.fn().mockResolvedValue([]) },
      userBadge: { findMany: vi.fn().mockResolvedValue([]), createMany: vi.fn() },
      savedWord: { count: vi.fn() },
    };

    let transactionQueue = Promise.resolve();
    mocks.prisma.$transaction.mockImplementation((callback: (database: typeof tx) => Promise<unknown>) => {
      const result = transactionQueue.then(() => callback(tx));
      transactionQueue = result.then(() => undefined, () => undefined);
      return result;
    });

    const request = {
      sessionId: 'session-1',
      answers: [{ wordId: 'word-1', answer: 'kitob' }],
    };
    const submittedAt = Date.now();
    const [first, duplicate] = await Promise.all([
      submitSession('user-1', request),
      submitSession('user-1', request),
    ]);

    expect(first).toEqual(duplicate);
    expect(first).toMatchObject({
      sessionId: 'session-1',
      totalCorrect: 1,
      xpEarned: 0,
      coinsEarned: 0,
    });
    const nextReview = Date.parse(first.srsUpdates[0]!.nextReviewDate);
    expect(nextReview).toBeGreaterThanOrEqual(submittedAt + 10 * 60 * 1000);
    expect(nextReview).toBeLessThanOrEqual(Date.now() + 10 * 60 * 1000);
    expect(rewardUpdate).toHaveBeenCalledTimes(1);
    expect(progressUpsert).toHaveBeenCalledTimes(1);
    expect(weeklyUpsert).toHaveBeenCalledTimes(1);
    expect(saveResult).toHaveBeenCalledTimes(1);
    expect(rewardUpdate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.not.objectContaining({ coins: expect.anything(), xp: expect.anything() }),
    }));

    const retry = await submitSession('user-1', request);
    expect(retry).toEqual(first);
    expect(rewardUpdate).toHaveBeenCalledTimes(1);
    expect(weeklyUpsert).toHaveBeenCalledTimes(1);
  });
});
