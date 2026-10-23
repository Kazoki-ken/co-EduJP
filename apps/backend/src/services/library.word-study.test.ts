import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const tx = {
    topic: { create: vi.fn() },
    word: { create: vi.fn() },
    savedWord: { create: vi.fn(), createMany: vi.fn() },
    userWordProgress: { create: vi.fn(), createMany: vi.fn() },
  };
  return {
    tx,
    prisma: {
      topic: { findFirst: vi.fn() },
      wordTopic: { aggregate: vi.fn() },
      $transaction: vi.fn((callback: (database: typeof tx) => unknown) => callback(tx)),
    },
    assertCanAddWord: vi.fn(),
    assertCanCreateTopic: vi.fn(),
    assertCanSaveWords: vi.fn(),
    assertCanShare: vi.fn(),
    getEntitlements: vi.fn(),
  };
});

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));
vi.mock('./entitlement.service', () => ({
  assertCanAddWord: mocks.assertCanAddWord,
  assertCanCreateTopic: mocks.assertCanCreateTopic,
  assertCanSaveWords: mocks.assertCanSaveWords,
  assertCanShare: mocks.assertCanShare,
  getEntitlements: mocks.getEntitlements,
}));

import { addWordToMyTopic, createMyTopicWithWords } from './library.service';

describe('personal cards join the saved-word and SRS pools', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.topic.findFirst.mockResolvedValue({ id: 'topic-1', authorId: 'user-1' });
    mocks.prisma.wordTopic.aggregate.mockResolvedValue({ _max: { sortOrder: 2 } });
    mocks.getEntitlements.mockResolvedValue({
      isPremium: false,
      limits: { maxWordsPerTopic: 100 },
    });
  });

  it('automatically saves a newly added card and creates its SRS progress', async () => {
    mocks.tx.word.create.mockResolvedValue({
      id: 'word-1', japaneseWord: '猫', hiragana: 'ねこ', meaning: 'mushuk',
    });

    await addWordToMyTopic('user-1', 'topic-1', {
      japaneseWord: '猫', hiragana: 'ねこ', meaning: 'mushuk',
    });

    expect(mocks.assertCanSaveWords).toHaveBeenCalledWith('user-1', 1);
    expect(mocks.tx.savedWord.create).toHaveBeenCalledWith({
      data: { userId: 'user-1', wordId: 'word-1' },
    });
    expect(mocks.tx.userWordProgress.create).toHaveBeenCalledWith({
      data: { userId: 'user-1', wordId: 'word-1' },
    });
  });

  it('automatically saves every card created with a new topic', async () => {
    mocks.tx.topic.create.mockResolvedValue({
      id: 'topic-1',
      name: 'Hayvonlar',
      _count: { wordTopics: 2 },
      wordTopics: [{ wordId: 'word-1' }, { wordId: 'word-2' }],
    });

    await createMyTopicWithWords('user-1', {
      name: 'Hayvonlar',
      words: [
        { japaneseWord: '猫', meaning: 'mushuk' },
        { japaneseWord: '犬', meaning: 'it' },
      ],
    });

    expect(mocks.assertCanSaveWords).toHaveBeenCalledWith('user-1', 2);
    expect(mocks.tx.savedWord.createMany).toHaveBeenCalledWith({
      data: [
        { userId: 'user-1', wordId: 'word-1' },
        { userId: 'user-1', wordId: 'word-2' },
      ],
      skipDuplicates: true,
    });
    expect(mocks.tx.userWordProgress.createMany).toHaveBeenCalledWith({
      data: [
        { userId: 'user-1', wordId: 'word-1' },
        { userId: 'user-1', wordId: 'word-2' },
      ],
      skipDuplicates: true,
    });
  });
});
