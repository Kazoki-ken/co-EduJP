import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const prisma = {
    savedWord: {
      findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(),
      delete: vi.fn(), count: vi.fn(),
    },
    savedTopic: { upsert: vi.fn(), deleteMany: vi.fn() },
    userWordProgress: { findMany: vi.fn(), groupBy: vi.fn(), upsert: vi.fn() },
    word: { findUnique: vi.fn() },
    wordTopic: { count: vi.fn() },
    $transaction: vi.fn(async (operations: Promise<unknown>[]) => Promise.all(operations)),
  };
  return { prisma, assertCanSaveWords: vi.fn() };
});

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));
vi.mock('./entitlement.service', () => ({
  assertCanSaveWords: mocks.assertCanSaveWords,
}));
vi.mock('./learningPool.service', () => ({
  getLearningWordIds: vi.fn(async () =>
    (await mocks.prisma.savedWord.findMany()).map((item: { wordId: string }) => item.wordId),
  ),
  ensureLearningProgress: vi.fn(),
}));

import { getUserProgress, toggleSaveWord } from './vocabulary.service';

describe('saved-word SRS progress', () => {
  beforeEach(() => vi.clearAllMocks());

  it('counts saved words and separates new from due reviews', async () => {
    mocks.prisma.savedWord.findMany.mockResolvedValue([
      { wordId: 'new-word' }, { wordId: 'review-word' },
    ]);
    mocks.prisma.userWordProgress.findMany.mockResolvedValue([
      { wordId: 'new-word', level: 1, lastReviewedAt: null, word: { id: 'new-word' } },
      { wordId: 'review-word', level: 3, lastReviewedAt: new Date(), word: { id: 'review-word' } },
    ]);
    mocks.prisma.userWordProgress.groupBy.mockResolvedValue([
      { level: 1, _count: { level: 1 } },
      { level: 3, _count: { level: 1 } },
    ]);

    const result = await getUserProgress('user-1');

    expect(result).toMatchObject({
      totalSaved: 2, dueTodayCount: 2, newCount: 1, reviewDueCount: 1,
    });
    const active = { in: ['new-word', 'review-word'] };
    expect(mocks.prisma.userWordProgress.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: 'user-1', wordId: active }),
      }),
    );
    expect(mocks.prisma.userWordProgress.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-1', wordId: active } }),
    );
  });

  it('creates progress when a word is saved', async () => {
    mocks.prisma.word.findUnique.mockResolvedValue({
      id: 'word-1', isUserCreated: false, authorId: null, wordTopics: [],
    });
    mocks.prisma.savedWord.findUnique.mockResolvedValue(null);
    mocks.prisma.savedWord.create.mockResolvedValue({});
    mocks.prisma.userWordProgress.upsert.mockResolvedValue({});

    const result = await toggleSaveWord('user-1', 'word-1');

    expect(result.saved).toBe(true);
    expect(mocks.prisma.userWordProgress.upsert).toHaveBeenCalledWith({
      where: { userId_wordId: { userId: 'user-1', wordId: 'word-1' } },
      create: { userId: 'user-1', wordId: 'word-1' },
      update: {},
    });
    expect(mocks.prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it("gives another learner's public card the same SavedWord and SRS treatment", async () => {
    mocks.prisma.word.findUnique.mockResolvedValue({
      id: 'community-word',
      isUserCreated: true,
      authorId: 'author-2',
      wordTopics: [{
        topicId: 'public-topic',
        topic: { authorId: 'author-2', isPublic: true },
      }],
    });
    mocks.prisma.savedWord.findUnique.mockResolvedValue(null);
    mocks.prisma.savedWord.create.mockResolvedValue({});
    mocks.prisma.userWordProgress.upsert.mockResolvedValue({});

    const result = await toggleSaveWord('user-1', 'community-word');

    expect(result.saved).toBe(true);
    expect(mocks.prisma.savedWord.create).toHaveBeenCalledWith({
      data: { userId: 'user-1', wordId: 'community-word' },
    });
    expect(mocks.prisma.userWordProgress.upsert).toHaveBeenCalledWith({
      where: { userId_wordId: { userId: 'user-1', wordId: 'community-word' } },
      create: { userId: 'user-1', wordId: 'community-word' },
      update: {},
    });
  });
});
