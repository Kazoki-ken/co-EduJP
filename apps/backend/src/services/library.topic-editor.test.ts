import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const tx = {
    wordTopic: { deleteMany: vi.fn(), update: vi.fn() },
    word: { create: vi.fn(), update: vi.fn(), deleteMany: vi.fn() },
    savedWord: { createMany: vi.fn() },
    userWordProgress: { createMany: vi.fn() },
    topic: { update: vi.fn() },
  };
  return {
    tx,
    prisma: {
      topic: { findFirst: vi.fn() },
      book: { findFirst: vi.fn() },
      wordTopic: { findMany: vi.fn() },
      $transaction: vi.fn((callback: (database: typeof tx) => unknown) => callback(tx)),
    },
    assertCanSaveWords: vi.fn(),
    assertCanShare: vi.fn(),
    getEntitlements: vi.fn(),
    assertOwnedCardImage: vi.fn(),
    removeUnusedCardImages: vi.fn(),
  };
});

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));
vi.mock('./entitlement.service', () => ({
  assertCanAddWord: vi.fn(),
  assertCanCreateTopic: vi.fn(),
  assertCanSaveWords: mocks.assertCanSaveWords,
  assertCanShare: mocks.assertCanShare,
  getEntitlements: mocks.getEntitlements,
}));
vi.mock('./card-image.service', () => ({
  assertOwnedCardImage: mocks.assertOwnedCardImage,
  removeUnusedCardImages: mocks.removeUnusedCardImages,
}));

import { replaceMyTopicWithWords } from './library.service';

const IMG_OLD = '/api/library/media/11111111-1111-1111-1111-111111111111.webp';
const IMG_NEW = '/api/library/media/22222222-2222-2222-2222-222222222222.webp';
const IMG_GONE = '/api/library/media/33333333-3333-3333-3333-333333333333.webp';

const link = (wordId: string, sortOrder: number, word: Partial<{ japaneseWord: string; hiragana: string | null; meaning: string; imageUrl: string | null; authorId: string | null; isUserCreated: boolean }> = {}) => ({
  wordId,
  sortOrder,
  word: { japaneseWord: wordId, hiragana: null, meaning: `${wordId}-uz`, imageUrl: null, authorId: 'user-1', isUserCreated: true, ...word },
});

describe('saving the whole topic editor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.topic.findFirst.mockResolvedValue({ id: 'topic-1', authorId: 'user-1', isPublic: false });
    mocks.getEntitlements.mockResolvedValue({ isPremium: true, featuresOpen: true, limits: { maxWordsPerTopic: null } });
    mocks.tx.word.create.mockResolvedValue({ id: 'w-new' });
    mocks.tx.topic.update.mockResolvedValue({ id: 'topic-1', name: 'Yangi nom' });
    mocks.prisma.wordTopic.findMany.mockImplementation(async ({ where }: { where: { topicId: unknown } }) =>
      typeof where.topicId === 'string'
        ? [link('w1', 1, { imageUrl: IMG_OLD }), link('w2', 2), link('w3', 3, { imageUrl: IMG_GONE })]
        : []);
  });

  it('updates changed cards, adds new ones, removes missing ones and keeps the given order', async () => {
    await replaceMyTopicWithWords('user-1', 'topic-1', {
      name: 'Yangi nom',
      words: [
        { id: 'w2', japaneseWord: 'w2', meaning: 'w2-uz' },
        { id: 'w1', japaneseWord: '猫', hiragana: 'ねこ', meaning: 'mushuk', imageUrl: IMG_NEW },
        { japaneseWord: '犬', meaning: 'it' },
      ],
    });

    // w3 was left out: its link and the word itself go.
    expect(mocks.tx.wordTopic.deleteMany).toHaveBeenCalledWith({ where: { topicId: 'topic-1', wordId: { in: ['w3'] } } });
    expect(mocks.tx.word.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['w3'] }, authorId: 'user-1', isUserCreated: true } });
    // w2 is unchanged in content, so only its position is written.
    expect(mocks.tx.word.update).toHaveBeenCalledTimes(1);
    expect(mocks.tx.word.update).toHaveBeenCalledWith({
      where: { id: 'w1' },
      data: { japaneseWord: '猫', hiragana: 'ねこ', meaning: 'mushuk', imageUrl: IMG_NEW },
    });
    expect(mocks.tx.wordTopic.update).toHaveBeenCalledWith({ where: { wordId_topicId: { wordId: 'w2', topicId: 'topic-1' } }, data: { sortOrder: 1 } });
    expect(mocks.tx.wordTopic.update).toHaveBeenCalledWith({ where: { wordId_topicId: { wordId: 'w1', topicId: 'topic-1' } }, data: { sortOrder: 2 } });
    expect(mocks.tx.word.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ japaneseWord: '犬', meaning: 'it', isUserCreated: true, wordTopics: { create: { topicId: 'topic-1', sortOrder: 3 } } }),
      select: { id: true },
    });
    expect(mocks.tx.savedWord.createMany).toHaveBeenCalledWith({ data: [{ userId: 'user-1', wordId: 'w-new' }], skipDuplicates: true });
    // One added, one deleted: no extra saved-word room is needed.
    expect(mocks.assertCanSaveWords).not.toHaveBeenCalled();
    // Only the newly attached picture is ownership-checked; old and removed ones are cleaned up.
    expect(mocks.assertOwnedCardImage).toHaveBeenCalledTimes(1);
    expect(mocks.assertOwnedCardImage).toHaveBeenCalledWith('user-1', IMG_NEW);
    expect(mocks.removeUnusedCardImages).toHaveBeenCalledWith('user-1', expect.arrayContaining([IMG_GONE, IMG_OLD]));
  });

  it('refuses a card id that does not belong to this topic', async () => {
    await expect(replaceMyTopicWithWords('user-1', 'topic-1', {
      name: 'Nom',
      words: [{ id: 'someone-elses-word', japaneseWord: 'x', meaning: 'y' }],
    })).rejects.toMatchObject({ statusCode: 400 });
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('keeps the free plan from attaching new pictures, but lets it keep existing ones', async () => {
    mocks.getEntitlements.mockResolvedValue({ isPremium: false, limits: { maxWordsPerTopic: 100 } });
    const keepAll = [
      { id: 'w1', japaneseWord: 'w1', meaning: 'w1-uz', imageUrl: IMG_OLD },
      { id: 'w2', japaneseWord: 'w2', meaning: 'w2-uz' },
      { id: 'w3', japaneseWord: 'w3', meaning: 'w3-uz', imageUrl: IMG_GONE },
    ];
    await expect(replaceMyTopicWithWords('user-1', 'topic-1', { name: 'Nom', words: keepAll })).resolves.toBeDefined();

    await expect(replaceMyTopicWithWords('user-1', 'topic-1', {
      name: 'Nom',
      words: [...keepAll, { japaneseWord: '犬', meaning: 'it', imageUrl: IMG_NEW }],
    })).rejects.toMatchObject({ statusCode: 402 });
  });

  it('asks for Premium only when sharing is being turned on', async () => {
    mocks.prisma.topic.findFirst.mockResolvedValue({ id: 'topic-1', authorId: 'user-1', isPublic: true });
    await replaceMyTopicWithWords('user-1', 'topic-1', { name: 'Nom', isPublic: true, words: [] });
    expect(mocks.assertCanShare).not.toHaveBeenCalled();

    mocks.prisma.topic.findFirst.mockResolvedValue({ id: 'topic-1', authorId: 'user-1', isPublic: false });
    await replaceMyTopicWithWords('user-1', 'topic-1', { name: 'Nom', isPublic: true, words: [] });
    expect(mocks.assertCanShare).toHaveBeenCalledWith('user-1');
  });

  it('only unlinks an official word instead of deleting it', async () => {
    mocks.prisma.wordTopic.findMany.mockImplementation(async ({ where }: { where: { topicId: unknown } }) =>
      typeof where.topicId === 'string' ? [link('official', 1, { authorId: null, isUserCreated: false })] : []);

    await replaceMyTopicWithWords('user-1', 'topic-1', { name: 'Nom', words: [] });

    expect(mocks.tx.wordTopic.deleteMany).toHaveBeenCalled();
    expect(mocks.tx.word.deleteMany).not.toHaveBeenCalled();
  });
});
