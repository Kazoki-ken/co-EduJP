import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  prisma: {
    word: { findMany: vi.fn() },
    userWordProgress: { createMany: vi.fn() },
  },
}));

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));

import { ensureLearningProgress, getLearningWordIds } from './learningPool.service';

describe('unified learning pool', () => {
  beforeEach(() => vi.clearAllMocks());

  it('includes explicit saves, personal cards and saved topics — a saved book is only a bookmark', async () => {
    mocks.prisma.word.findMany.mockResolvedValue([
      { id: 'saved-card' },
      { id: 'personal-card' },
      { id: 'topic-card' },
    ]);

    const result = await getLearningWordIds('user-1');

    expect(result).toEqual(['saved-card', 'personal-card', 'topic-card']);
    expect(mocks.prisma.word.findMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { savedWords: { some: { userId: 'user-1' } } },
          { authorId: 'user-1', isUserCreated: true },
          { wordTopics: { some: { topic: { savedTopics: { some: { userId: 'user-1' } } } } } },
        ],
      },
      select: { id: true },
    });
  });

  it('backfills level-one SRS progress without duplicating existing rows', async () => {
    await ensureLearningProgress('user-1', ['word-1', 'word-2']);

    expect(mocks.prisma.userWordProgress.createMany).toHaveBeenCalledWith({
      data: [
        { userId: 'user-1', wordId: 'word-1' },
        { userId: 'user-1', wordId: 'word-2' },
      ],
      skipDuplicates: true,
    });
  });
});
