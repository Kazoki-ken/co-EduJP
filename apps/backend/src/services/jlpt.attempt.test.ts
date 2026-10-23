import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JlptLevel, JlptSection } from '@prisma/client';

const mocks = vi.hoisted(() => ({
  prisma: {
    jlptAttempt: { findFirst: vi.fn(), create: vi.fn() },
    jlptTest: { findUnique: vi.fn(), findMany: vi.fn() },
    jlptQuestion: { findMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));

import {
  buildScoringSections,
  finishAttempt,
  isPass,
  saveAnswers,
  startAttempt,
} from './jlpt.service';

/** Autosave runs in a locked transaction; let it use the shared prisma mocks. */
const useSaveTransaction = () => {
  mocks.prisma.$transaction.mockImplementation((callback: (database: unknown) => unknown) => callback({
    ...mocks.prisma,
    $queryRaw: vi.fn().mockResolvedValue([]),
    jlptAttemptAnswer: { upsert: vi.fn() },
  }));
};

describe('JLPT attempt persistence', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns saved answers when an in-progress attempt is resumed', async () => {
    const attempt = {
      id: 'attempt-1',
      userId: 'user-1',
      testId: 'test-1',
      setId: null,
      status: 'IN_PROGRESS',
      startedAt: new Date(),
      answers: [{ questionId: 'question-1', chosen: 3 }],
    };
    mocks.prisma.jlptAttempt.findFirst.mockResolvedValue(attempt);
    mocks.prisma.jlptTest.findUnique.mockResolvedValue({ minutes: 25 });

    const result = await startAttempt('user-1', { testId: 'test-1' });

    expect(result).toMatchObject({ attempt, resumed: true, minutes: 25 });
    expect(mocks.prisma.jlptAttempt.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        include: { answers: { select: { questionId: true, chosen: true } } },
      }),
    );
  });

  it('stores final answers and scores them in the same transaction', async () => {
    const saved = new Map<string, { questionId: string; isCorrect: boolean }>();
    const attempt = {
      id: 'attempt-1',
      userId: 'user-1',
      testId: 'test-1',
      setId: null,
      status: 'IN_PROGRESS',
      startedAt: new Date(),
    };
    const update = vi.fn().mockImplementation(async ({ data }: any) => ({
      ...attempt,
      ...data,
    }));
    const upsert = vi.fn().mockImplementation(async ({ create }: any) => {
      saved.set(create.questionId, {
        questionId: create.questionId,
        isCorrect: create.isCorrect,
      });
      return create;
    });
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([]),
      jlptAttempt: {
        findFirst: vi.fn().mockResolvedValue(attempt),
        update,
      },
      jlptTest: { findMany: vi.fn() },
      jlptQuestionGroup: {
        findMany: vi.fn().mockResolvedValue([{
          test: { section: 'MOJI_GOI', level: 'N5' },
          questions: [{
            id: 'question-1',
            points: 2,
            choices: [
              { number: 1, isCorrect: false },
              { number: 2, isCorrect: true },
            ],
          }],
        }]),
      },
      jlptAttemptAnswer: {
        upsert,
        findMany: vi.fn().mockImplementation(async () => Array.from(saved.values())),
      },
      profile: {
        update: vi.fn().mockResolvedValue({}),
      },
      weeklyStat: {
        upsert: vi.fn().mockResolvedValue({}),
      },
      badge: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      userBadge: {
        findMany: vi.fn().mockResolvedValue([]),
        createMany: vi.fn(),
      },
      savedWord: { count: vi.fn() },
      gameSession: { count: vi.fn() },
      userWordProgress: { count: vi.fn() },
    };
    mocks.prisma.$transaction.mockImplementation((callback: (database: typeof tx) => unknown) => callback(tx));
    mocks.prisma.jlptTest.findUnique.mockResolvedValue({ minutes: 25 });

    const result = await finishAttempt('user-1', 'attempt-1', [
      { questionId: 'question-1', chosen: 2 },
    ]);

    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({ isCorrect: true }),
    }));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        status: 'COMPLETED',
        score: 2,
        maxScore: 2,
        coinsEarned: 4,
        sectionScores: { LANGUAGE_READING: { score: 2, max: 2 } },
      }),
    }));
    expect(tx.profile.update).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      data: { coins: { increment: 4 } },
    });
    expect(tx.weeklyStat.upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({ coinsEarned: 4, xpEarned: 0 }),
    }));
    expect(result).toMatchObject({
      status: 'COMPLETED', score: 2, maxScore: 2, coinsEarned: 4,
    });
  });

  it('returns an already completed attempt without awarding coins again', async () => {
    const completed = {
      id: 'attempt-1',
      userId: 'user-1',
      testId: 'test-1',
      setId: null,
      status: 'COMPLETED',
      score: 3,
      maxScore: 5,
      coinsEarned: 6,
    };
    const profileUpdate = vi.fn();
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([]),
      jlptAttempt: { findFirst: vi.fn().mockResolvedValue(completed) },
      profile: { update: profileUpdate },
    };
    mocks.prisma.$transaction.mockImplementation(
      (callback: (database: typeof tx) => unknown) => callback(tx),
    );

    const result = await finishAttempt('user-1', 'attempt-1');

    expect(result).toEqual(completed);
    expect(profileUpdate).not.toHaveBeenCalled();
  });

  it('does not count answers sent with a finish after the deadline', async () => {
    const attempt = {
      id: 'attempt-1', userId: 'user-1', testId: 'test-1', setId: null,
      status: 'IN_PROGRESS', startedAt: new Date(Date.now() - 60 * 60 * 1000),
    };
    const upsert = vi.fn();
    const update = vi.fn().mockImplementation(async ({ data }: any) => ({ ...attempt, ...data }));
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([]),
      jlptAttempt: { findFirst: vi.fn().mockResolvedValue(attempt), update },
      jlptTest: { findMany: vi.fn() },
      jlptQuestionGroup: {
        findMany: vi.fn().mockResolvedValue([{
          test: { section: 'MOJI_GOI', level: 'N5' },
          questions: [{ id: 'question-1', points: 2, choices: [{ number: 2, isCorrect: true }] }],
        }]),
      },
      jlptAttemptAnswer: { upsert, findMany: vi.fn().mockResolvedValue([]) },
      profile: { update: vi.fn() },
      weeklyStat: { upsert: vi.fn() },
      badge: { findMany: vi.fn().mockResolvedValue([]) },
      userBadge: { findMany: vi.fn().mockResolvedValue([]), createMany: vi.fn() },
      savedWord: { count: vi.fn() },
      gameSession: { count: vi.fn() },
      userWordProgress: { count: vi.fn() },
    };
    mocks.prisma.$transaction.mockImplementation((callback: (database: typeof tx) => unknown) => callback(tx));
    mocks.prisma.jlptTest.findUnique.mockResolvedValue({ minutes: 25 });

    const result = await finishAttempt('user-1', 'attempt-1', [
      { questionId: 'question-1', chosen: 2 },
    ]);

    expect(upsert).not.toHaveBeenCalled();
    expect(result).toMatchObject({ status: 'COMPLETED', score: 0, coinsEarned: 0 });
  });

  it('writes nothing when the attempt was completed while a save waited for the lock', async () => {
    const upsert = vi.fn();
    mocks.prisma.$transaction.mockImplementation((callback: (database: unknown) => unknown) => callback({
      $queryRaw: vi.fn().mockResolvedValue([]),
      jlptAttempt: { findFirst: vi.fn().mockResolvedValue({ id: 'attempt-1', status: 'COMPLETED' }) },
      jlptAttemptAnswer: { upsert },
    }));

    const result = await saveAnswers('user-1', 'attempt-1', [{ questionId: 'question-1', chosen: 1 }]);

    expect(result).toEqual({ saved: 0, expired: true });
    expect(upsert).not.toHaveBeenCalled();
  });

  it('rejects an answer to a question outside the attempt', async () => {
    useSaveTransaction();
    mocks.prisma.jlptAttempt.findFirst.mockResolvedValue({
      id: 'attempt-1',
      userId: 'user-1',
      testId: 'test-1',
      setId: null,
      status: 'IN_PROGRESS',
      startedAt: new Date(),
    });
    mocks.prisma.jlptTest.findUnique.mockResolvedValue({ minutes: 25 });
    mocks.prisma.jlptQuestion.findMany.mockResolvedValue([]);

    await expect(saveAnswers('user-1', 'attempt-1', [
      { questionId: 'foreign-question', chosen: 1 },
    ])).rejects.toMatchObject({ statusCode: 400 });
  });

  it('rejects a choice number that does not exist on the question', async () => {
    useSaveTransaction();
    mocks.prisma.jlptAttempt.findFirst.mockResolvedValue({
      id: 'attempt-1',
      userId: 'user-1',
      testId: 'test-1',
      setId: null,
      status: 'IN_PROGRESS',
      startedAt: new Date(),
    });
    mocks.prisma.jlptTest.findUnique.mockResolvedValue({ minutes: 25 });
    mocks.prisma.jlptQuestion.findMany.mockResolvedValue([{
      id: 'question-1',
      choices: [
        { number: 1, isCorrect: true },
        { number: 2, isCorrect: false },
      ],
    }]);

    await expect(saveAnswers('user-1', 'attempt-1', [
      { questionId: 'question-1', chosen: 4 },
    ])).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe('official JLPT pass rules', () => {
  it('uses each level-specific overall pass mark', () => {
    const threeBlocks = {
      LANGUAGE_KNOWLEDGE: { score: 20, max: 34 },
      READING: { score: 18, max: 33 },
      LISTENING: { score: 18, max: 33 },
    };

    expect(isPass(JlptLevel.N1, 55, 100, threeBlocks, true)).toBe(false);
    expect(isPass(JlptLevel.N1, 56, 100, threeBlocks, true)).toBe(true);
    expect(isPass(JlptLevel.N3, 52, 100, threeBlocks, true)).toBe(false);
    expect(isPass(JlptLevel.N3, 53, 100, threeBlocks, true)).toBe(true);
  });

  it('combines N4 and N5 language knowledge with reading into one block', () => {
    const sections = buildScoringSections(JlptLevel.N5, {
      [JlptSection.MOJI_GOI]: { score: 8, max: 15 },
      [JlptSection.BUNPOU]: { score: 6, max: 15 },
      [JlptSection.DOKKAI]: { score: 5, max: 10 },
      [JlptSection.CHOUKAI]: { score: 10, max: 20 },
    });

    expect(sections).toEqual({
      LANGUAGE_READING: { score: 19, max: 40 },
      LISTENING: { score: 10, max: 20 },
    });
    expect(isPass(JlptLevel.N5, 29, 60, sections, true)).toBe(true);
  });

  it('fails a full exam when a required scoring block is missing or below its floor', () => {
    expect(isPass(JlptLevel.N4, 50, 100, {
      LANGUAGE_READING: { score: 50, max: 100 },
    }, true)).toBe(false);

    expect(isPass(JlptLevel.N2, 60, 100, {
      LANGUAGE_KNOWLEDGE: { score: 40, max: 50 },
      READING: { score: 10, max: 20 },
      LISTENING: { score: 10, max: 30 },
    }, true)).toBe(true);

    expect(isPass(JlptLevel.N2, 60, 100, {
      LANGUAGE_KNOWLEDGE: { score: 40, max: 50 },
      READING: { score: 11, max: 20 },
      LISTENING: { score: 9, max: 30 },
    }, true)).toBe(false);
  });
});
