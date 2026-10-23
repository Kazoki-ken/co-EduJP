import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const word = (id: string) => ({
    id,
    japaneseWord: `jp-${id}`,
    hiragana: `hi-${id}`,
    meaning: `meaning-${id}`,
    exampleSentence: null,
    exampleTranslation: null,
    wordTopics: [],
  });
  const prisma = {
    savedWord: { findMany: vi.fn() },
    userWordProgress: { findMany: vi.fn() },
    word: { findMany: vi.fn() },
    gameSession: { findFirst: vi.fn(), create: vi.fn() },
    $transaction: vi.fn(async (callback: (tx: unknown) => Promise<unknown>) =>
      callback({ gameSession: prisma.gameSession }),
    ),
  };
  return { prisma, word, consumeGameQuota: vi.fn() };
});

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));
vi.mock('./entitlement.service', () => ({
  consumeGameQuota: mocks.consumeGameQuota,
  effectiveTier: vi.fn(),
}));
vi.mock('./streak.service', () => ({ syncStreakAndDailyCounts: vi.fn() }));
vi.mock('./learningPool.service', () => ({
  getLearningWordIds: vi.fn(async () =>
    (await mocks.prisma.savedWord.findMany()).map((item: { wordId: string }) => item.wordId),
  ),
  ensureLearningProgress: vi.fn(),
}));

import { generateSession } from './game.service';

describe('game session generation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.savedWord.findMany.mockResolvedValue([]);
    mocks.prisma.userWordProgress.findMany.mockResolvedValue([]);
    mocks.prisma.word.findMany.mockResolvedValue([]);
    mocks.prisma.gameSession.findFirst.mockResolvedValue(null);
    mocks.prisma.gameSession.create.mockImplementation(async ({ data }: any) => ({
      id: 'session-1',
      ...data,
    }));
  });

  it('does not spend quota when a game cannot be created', async () => {
    mocks.prisma.savedWord.findMany.mockResolvedValue([
      { wordId: 'w1' }, { wordId: 'w2' }, { wordId: 'w3' }, { wordId: 'w4' },
    ]);

    await expect(generateSession({ userId: 'user-1', gameType: 'TEST' }))
      .rejects.toMatchObject({ statusCode: 404 });
    expect(mocks.consumeGameQuota).not.toHaveBeenCalled();
  });

  it('reviews one due word with helpers and without spending quota', async () => {
    const due = mocks.word('due-1');
    mocks.prisma.savedWord.findMany.mockResolvedValue([{ wordId: due.id }]);
    mocks.prisma.userWordProgress.findMany.mockResolvedValue([{ word: due }]);
    mocks.prisma.word.findMany.mockResolvedValue([
      mocks.word('helper-1'), mocks.word('helper-2'), mocks.word('helper-3'),
    ]);

    const result = await generateSession({
      userId: 'user-1', gameType: 'MIXED', dueOnly: true,
    });

    expect(result.words).toHaveLength(4);
    expect(result.rounds).toHaveLength(1);
    expect(result.rounds?.flatMap((round) => round.wordIds)).toEqual([due.id]);
    expect(mocks.consumeGameQuota).not.toHaveBeenCalled();
    expect(mocks.prisma.gameSession.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ reviewOnly: true, wordIds: [due.id] }),
    });
  });

  it('spends quota in the transaction that creates a valid game', async () => {
    const words = ['w1', 'w2', 'w3', 'w4'].map(mocks.word);
    mocks.prisma.savedWord.findMany.mockResolvedValue(
      words.map((item) => ({ wordId: item.id })),
    );
    mocks.prisma.word.findMany.mockResolvedValue(words);

    await generateSession({ userId: 'user-1', gameType: 'TEST', limit: 4 });

    expect(mocks.prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(mocks.consumeGameQuota).toHaveBeenCalledWith(
      'user-1', 0, expect.objectContaining({ gameSession: mocks.prisma.gameSession }),
    );
  });

  it('uses every saved card regardless of whether an admin or learner created it', async () => {
    const words = [
      { ...mocks.word('official'), isUserCreated: false, authorId: null },
      { ...mocks.word('own-card'), isUserCreated: true, authorId: 'user-1' },
      { ...mocks.word('community-card'), isUserCreated: true, authorId: 'author-2' },
      { ...mocks.word('another-official'), isUserCreated: false, authorId: null },
    ];
    mocks.prisma.savedWord.findMany.mockResolvedValue(
      words.map((word) => ({ wordId: word.id })),
    );
    mocks.prisma.word.findMany.mockResolvedValue(words);

    const result = await generateSession({
      userId: 'user-1', gameType: 'TEST', limit: 4,
    });

    expect(new Set(result.words.map((word) => word.id))).toEqual(new Set([
      'official', 'own-card', 'community-card', 'another-official',
    ]));
    expect(mocks.prisma.gameSession.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        wordIds: expect.arrayContaining(['official', 'own-card', 'community-card']),
      }),
    });
  });

  it('orders flashcards from unseen and low-level words and caps the round at 30', async () => {
    const cards = Array.from({ length: 32 }, (_, index) => ({
      ...mocks.word(`w${index + 1}`),
      userProgress: index === 0
        ? [{ level: 5, xp: 2, nextReviewDate: new Date('2026-09-30') }]
        : index === 1
          ? [{ level: 2, xp: 0, nextReviewDate: new Date('2026-09-22') }]
          : index >= 30
            ? [{ level: 3, xp: 0, nextReviewDate: new Date('2026-09-25') }]
            : [],
    }));
    mocks.prisma.savedWord.findMany.mockResolvedValue(
      cards.map((card) => ({ wordId: card.id })),
    );
    mocks.prisma.word.findMany.mockResolvedValue(cards);

    const result = await generateSession({
      userId: 'user-1', gameType: 'FLASHCARD', limit: 100,
    });

    expect(result.words).toHaveLength(30);
    expect(result.words[0]?.id).toBe('w3');
    expect(result.words.findIndex((word) => word.id === 'w2')).toBeGreaterThan(0);
    expect(result.words.some((word) => word.id === 'w1')).toBe(false);
    expect(mocks.prisma.gameSession.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        gameType: 'FLASHCARD',
        wordIds: result.words.map((word) => word.id),
      }),
    });
  });

  it('reuses an identical open review', async () => {
    const due = mocks.word('due-1');
    mocks.prisma.savedWord.findMany.mockResolvedValue([{ wordId: due.id }]);
    mocks.prisma.userWordProgress.findMany.mockResolvedValue([{ word: due }]);
    mocks.prisma.word.findMany.mockResolvedValue([
      mocks.word('helper-1'), mocks.word('helper-2'), mocks.word('helper-3'),
    ]);
    mocks.prisma.gameSession.findFirst.mockResolvedValue({
      id: 'existing-session',
      userId: 'user-1',
      wordIds: [due.id],
      gameType: 'MIXED',
      reviewOnly: true,
      resultJson: { mixedPlanVersion: 4 },
      completed: false,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const result = await generateSession({
      userId: 'user-1', gameType: 'MIXED', dueOnly: true,
    });

    expect(result.sessionId).toBe('existing-session');
    expect(mocks.prisma.gameSession.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ resultJson: { path: ['mixedPlanVersion'], equals: 4 } }),
    }));
    expect(mocks.prisma.gameSession.create).not.toHaveBeenCalled();
    expect(mocks.consumeGameQuota).not.toHaveBeenCalled();
  });
});
