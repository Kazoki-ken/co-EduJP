import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { assertOwnedCardImage as assertOwnedImage, removeUnusedCardImages } from './card-image.service';
import { assertCleanText } from '../lib/moderation';
import {
  assertCanAddWord,
  assertCanCreateTopic,
  assertCanSaveWords,
  assertCanShare,
  getEntitlements,
} from './entitlement.service';

/**
 * "My library" — books, topics and words a learner creates for themselves.
 *
 * Everything here is scoped to the calling user. Ownership is re-checked on
 * every mutation against `authorId` rather than trusted from the request, so a
 * guessed id cannot be used to edit someone else's material. Missing-or-
 * not-yours always reads as 404, never 403, so ids cannot be probed.
 */

// ─── DTOs ─────────────────────────────────────────────────────────────────────

export interface LibraryBookDto {
  title: string;
  description?: string | null;
  isPublic?: boolean;
}

export interface LibraryTopicDto {
  name: string;
  description?: string | null;
  bookId?: string | null;
  isPublic?: boolean;
}

export interface LibraryWordDto {
  japaneseWord: string;
  hiragana?: string | null;
  meaning: string;
  imageUrl?: string | null;
  exampleSentence?: string | null;
  exampleTranslation?: string | null;
}

/** A card as the topic editor sends it; `id` marks one that already exists. */
export interface LibraryEditorWordDto extends LibraryWordDto {
  id?: string;
}

// ─── Ownership helpers ────────────────────────────────────────────────────────

const ownedBook = async (userId: string, bookId: string) => {
  const book = await prisma.book.findFirst({ where: { id: bookId, authorId: userId } });
  if (!book) throw createError('Kitob topilmadi', 404);
  return book;
};

// ─── Shared-text filter (Apple 1.2) ──────────────────────────────

/** The text of a card other learners see once its topic is public. */
const wordTexts = (word: Partial<LibraryWordDto>) =>
  [word.japaneseWord, word.hiragana, word.meaning, word.exampleSentence, word.exampleTranslation];

/** Every card of a topic, checked when the topic is about to become public. */
const assertTopicWordsClean = async (topicId: string) => {
  const links = await prisma.wordTopic.findMany({
    where: { topicId },
    select: { word: { select: { japaneseWord: true, hiragana: true, meaning: true, exampleSentence: true, exampleTranslation: true } } },
  });
  await assertCleanText(links.flatMap((link) => wordTexts(link.word)), 'Kartochkalarda');
};

/** Whether a learner's own card sits in at least one public topic. */
const inPublicTopic = async (wordId: string) =>
  (await prisma.wordTopic.count({ where: { wordId, topic: { isPublic: true } } })) > 0;

const ownedTopic = async (userId: string, topicId: string) => {
  const topic = await prisma.topic.findFirst({ where: { id: topicId, authorId: userId } });
  if (!topic) throw createError('Mavzu topilmadi', 404);
  return topic;
};

// ─── Books ────────────────────────────────────────────────────────────────────

export const listMyBooks = async (userId: string) => {
  return prisma.book.findMany({
    where: { authorId: userId },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { topics: true } } },
  });
};

export const createMyBook = async (userId: string, dto: LibraryBookDto) => {
  // Books themselves are unlimited — only publishing one is a paid feature.
  if (dto.isPublic) await assertCanShare(userId);
  if (dto.isPublic) await assertCleanText([dto.title, dto.description], 'Kitob nomi yoki tavsifida');

  return prisma.book.create({
    data: {
      title: dto.title,
      description: dto.description ?? null,
      isPublic: dto.isPublic ?? false,
      authorId: userId,
    },
    include: { _count: { select: { topics: true } } },
  });
};

export const updateMyBook = async (
  userId: string,
  bookId: string,
  dto: Partial<LibraryBookDto>,
) => {
  const book = await ownedBook(userId, bookId);
  if (dto.isPublic) await assertCanShare(userId);
  if (dto.isPublic ?? book.isPublic) {
    await assertCleanText([dto.title ?? book.title, dto.description !== undefined ? dto.description : book.description], 'Kitob nomi yoki tavsifida');
  }

  return prisma.book.update({
    where: { id: bookId },
    data: {
      ...(dto.title !== undefined && { title: dto.title }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.isPublic !== undefined && { isPublic: dto.isPublic }),
    },
    include: { _count: { select: { topics: true } } },
  });
};

export const deleteMyBook = async (userId: string, bookId: string) => {
  await ownedBook(userId, bookId);
  // Topics keep their own author and simply lose the book (schema: SetNull),
  // so deleting a book never silently destroys the words inside its topics.
  await prisma.book.delete({ where: { id: bookId } });
};

// ─── Topics ───────────────────────────────────────────────────────────────────

export const listMyTopics = async (userId: string, bookId?: string) => {
  return prisma.topic.findMany({
    where: { authorId: userId, ...(bookId ? { bookId } : {}) },
    orderBy: { name: 'asc' },
    include: {
      _count: { select: { wordTopics: true } },
      book: { select: { id: true, title: true } },
    },
  });
};

export const createMyTopic = async (userId: string, dto: LibraryTopicDto) => {
  // Only allow attaching a topic to a book the same user owns.
  if (dto.bookId) await ownedBook(userId, dto.bookId);
  await assertCanCreateTopic(userId);
  if (dto.isPublic) await assertCanShare(userId);
  if (dto.isPublic) await assertCleanText([dto.name, dto.description], 'Mavzu nomi yoki tavsifida');

  return prisma.topic.create({
    data: {
      name: dto.name,
      description: dto.description ?? null,
      bookId: dto.bookId ?? null,
      isPublic: dto.isPublic ?? false,
      authorId: userId,
    },
    include: {
      _count: { select: { wordTopics: true } },
      book: { select: { id: true, title: true } },
    },
  });
};

/** Create the set and its initial cards together, so a failed card never leaves a half-made topic. */
export const createMyTopicWithWords = async (
  userId: string,
  dto: LibraryTopicDto & { words: LibraryWordDto[] },
) => {
  if (dto.bookId) await ownedBook(userId, dto.bookId);
  await assertCanCreateTopic(userId);
  if (dto.isPublic) await assertCanShare(userId);
  if (dto.isPublic) {
    await assertCleanText([dto.name, dto.description], 'Mavzu nomi yoki tavsifida');
    await assertCleanText(dto.words.flatMap(wordTexts), 'Kartochkalarda');
  }

  const entitlements = await getEntitlements(userId);
  const maxWords = entitlements.limits.maxWordsPerTopic;
  if (maxWords !== null && dto.words.length > maxWords) {
    throw createError(`Bepul tarifda mavzuga ko‘pi bilan ${maxWords} ta so‘z qo‘shish mumkin.`, 402);
  }
  if (!entitlements.featuresOpen && dto.words.some((word) => word.imageUrl)) {
    throw createError('Kartaga rasm qo‘shish faqat Premium obunachilar uchun', 402);
  }
  dto.words.forEach((word) => assertOwnedImage(userId, word.imageUrl));
  if (dto.words.length > 0) await assertCanSaveWords(userId, dto.words.length);

  return prisma.$transaction(async (tx) => {
    const created = await tx.topic.create({
      data: {
        name: dto.name,
        description: dto.description ?? null,
        bookId: dto.bookId ?? null,
        isPublic: dto.isPublic ?? false,
        authorId: userId,
        wordTopics: {
          create: dto.words.map((word, index) => ({
            sortOrder: index + 1,
            word: {
              create: {
                japaneseWord: word.japaneseWord,
                hiragana: word.hiragana ?? null,
                meaning: word.meaning,
                imageUrl: word.imageUrl ?? null,
                authorId: userId,
                isUserCreated: true,
              },
            },
          })),
        },
      },
      include: {
        _count: { select: { wordTopics: true } },
        wordTopics: { select: { wordId: true } },
      },
    });

    const wordIds = created.wordTopics.map((item) => item.wordId);
    if (wordIds.length > 0) {
      await tx.savedWord.createMany({
        data: wordIds.map((wordId) => ({ userId, wordId })),
        skipDuplicates: true,
      });
      await tx.userWordProgress.createMany({
        data: wordIds.map((wordId) => ({ userId, wordId })),
        skipDuplicates: true,
      });
    }

    const { wordTopics, ...topic } = created;
    return topic;
  });
};

export const updateMyTopic = async (
  userId: string,
  topicId: string,
  dto: Partial<LibraryTopicDto>,
) => {
  const topic = await ownedTopic(userId, topicId);
  if (dto.bookId) await ownedBook(userId, dto.bookId);
  if (dto.isPublic) await assertCanShare(userId);
  if (dto.isPublic ?? topic.isPublic) {
    await assertCleanText([dto.name ?? topic.name, dto.description !== undefined ? dto.description : topic.description], 'Mavzu nomi yoki tavsifida');
  }
  if (dto.isPublic && !topic.isPublic) await assertTopicWordsClean(topicId);

  return prisma.topic.update({
    where: { id: topicId },
    data: {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.bookId !== undefined && { bookId: dto.bookId }),
      ...(dto.isPublic !== undefined && { isPublic: dto.isPublic }),
    },
    include: {
      _count: { select: { wordTopics: true } },
      book: { select: { id: true, title: true } },
    },
  });
};

/**
 * Save the topic editor in one go: the topic's details and its whole card
 * list. Cards with an id are updated, cards without one are created, cards
 * missing from the list are removed, and the list order becomes the topic
 * order — all in one transaction, so a failed card never leaves a half-saved
 * topic. Pictures no card uses any more are deleted afterwards.
 */
export const replaceMyTopicWithWords = async (
  userId: string,
  topicId: string,
  dto: LibraryTopicDto & { words: LibraryEditorWordDto[] },
) => {
  const topic = await ownedTopic(userId, topicId);
  if (dto.bookId) await ownedBook(userId, dto.bookId);
  // Turning sharing on is the paid step; keeping a topic public that already is, is not.
  if (dto.isPublic && !topic.isPublic) await assertCanShare(userId);
  if (dto.isPublic) {
    await assertCleanText([dto.name, dto.description], 'Mavzu nomi yoki tavsifida');
    await assertCleanText(dto.words.flatMap(wordTexts), 'Kartochkalarda');
  }

  const links = await prisma.wordTopic.findMany({
    where: { topicId },
    select: {
      wordId: true,
      sortOrder: true,
      word: { select: { japaneseWord: true, hiragana: true, meaning: true, imageUrl: true, authorId: true, isUserCreated: true } },
    },
  });
  const current = new Map(links.map((link) => [link.wordId, link]));
  // Official words linked into a user topic keep their content; only the link moves.
  const editable = (wordId: string) => {
    const word = current.get(wordId)?.word;
    return !!word && word.isUserCreated && word.authorId === userId;
  };

  const kept = new Set<string>();
  for (const word of dto.words) {
    if (!word.id) continue;
    if (!current.has(word.id) || kept.has(word.id)) {
      throw createError('Kartochka topilmadi. Sahifani yangilab, qayta urinib ko‘ring.', 400);
    }
    kept.add(word.id);
  }
  const added = dto.words.filter((word) => !word.id);
  const removed = links.map((link) => link.wordId).filter((wordId) => !kept.has(wordId));
  const usedElsewhere = removed.length === 0 ? new Set<string>() : new Set(
    (await prisma.wordTopic.findMany({
      where: { wordId: { in: removed }, topicId: { not: topicId } },
      select: { wordId: true },
    })).map((link) => link.wordId),
  );
  const deletable = removed.filter((wordId) => editable(wordId) && !usedElsewhere.has(wordId));
  const newImages = dto.words.filter((word) => word.imageUrl &&
    (!word.id || (editable(word.id) && current.get(word.id)!.word.imageUrl !== word.imageUrl)));

  const entitlements = await getEntitlements(userId);
  const maxWords = entitlements.limits.maxWordsPerTopic;
  if (maxWords !== null && dto.words.length > maxWords) {
    throw createError(`Bepul tarifda mavzuga ko‘pi bilan ${maxWords} ta so‘z qo‘shish mumkin.`, 402);
  }
  if (!entitlements.featuresOpen && newImages.length > 0) {
    throw createError('Kartaga rasm qo‘shish faqat Premium obunachilar uchun', 402);
  }
  newImages.forEach((word) => assertOwnedImage(userId, word.imageUrl));
  // Deleted cards free their saved-word slot in the same save.
  const growth = added.length - deletable.length;
  if (growth > 0) await assertCanSaveWords(userId, growth);

  const unusedImages: Array<string | null> = removed.map((wordId) => current.get(wordId)!.word.imageUrl);
  const saved = await prisma.$transaction(async (tx) => {
    if (removed.length > 0) {
      await tx.wordTopic.deleteMany({ where: { topicId, wordId: { in: removed } } });
    }
    if (deletable.length > 0) {
      await tx.word.deleteMany({ where: { id: { in: deletable }, authorId: userId, isUserCreated: true } });
    }

    const createdIds: string[] = [];
    for (const [index, word] of dto.words.entries()) {
      const sortOrder = index + 1;
      const content = {
        japaneseWord: word.japaneseWord,
        hiragana: word.hiragana ?? null,
        meaning: word.meaning,
        imageUrl: word.imageUrl ?? null,
      };
      if (!word.id) {
        const created = await tx.word.create({
          data: { ...content, authorId: userId, isUserCreated: true, wordTopics: { create: { topicId, sortOrder } } },
          select: { id: true },
        });
        createdIds.push(created.id);
        continue;
      }

      const link = current.get(word.id)!;
      if (editable(word.id)) {
        const before = link.word;
        if (before.japaneseWord !== content.japaneseWord || before.hiragana !== content.hiragana ||
            before.meaning !== content.meaning || before.imageUrl !== content.imageUrl) {
          await tx.word.update({ where: { id: word.id }, data: content });
          if (before.imageUrl !== content.imageUrl) unusedImages.push(before.imageUrl);
        }
      }
      if (link.sortOrder !== sortOrder) {
        await tx.wordTopic.update({ where: { wordId_topicId: { wordId: word.id, topicId } }, data: { sortOrder } });
      }
    }

    if (createdIds.length > 0) {
      await tx.savedWord.createMany({ data: createdIds.map((wordId) => ({ userId, wordId })), skipDuplicates: true });
      await tx.userWordProgress.createMany({ data: createdIds.map((wordId) => ({ userId, wordId })), skipDuplicates: true });
    }

    return tx.topic.update({
      where: { id: topicId },
      data: {
        name: dto.name,
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.bookId !== undefined && { bookId: dto.bookId }),
        ...(dto.isPublic !== undefined && { isPublic: dto.isPublic }),
      },
      include: {
        _count: { select: { wordTopics: true } },
        book: { select: { id: true, title: true } },
      },
    });
  }, { timeout: 20_000 });

  await removeUnusedCardImages(userId, unusedImages);
  return saved;
};

export const deleteMyTopic = async (userId: string, topicId: string) => {
  await ownedTopic(userId, topicId);

  // Delete the topic's own words along with it. Only words this user created
  // are removed, and only those not also used by another topic — so a word
  // shared across two of the user's topics survives, and official words
  // linked into a user topic are never touched.
  const links = await prisma.wordTopic.findMany({
    where: { topicId },
    select: { wordId: true, word: { select: { imageUrl: true } } },
  });
  const wordIds = links.map((l) => l.wordId);

  await prisma.$transaction(async (tx) => {
    await tx.topic.delete({ where: { id: topicId } });

    if (wordIds.length > 0) {
      const stillLinked = await tx.wordTopic.findMany({
        where: { wordId: { in: wordIds } },
        select: { wordId: true },
      });
      const keep = new Set(stillLinked.map((l) => l.wordId));
      const orphaned = wordIds.filter((id) => !keep.has(id));

      if (orphaned.length > 0) {
        await tx.word.deleteMany({
          where: { id: { in: orphaned }, isUserCreated: true, authorId: userId },
        });
      }
    }
  });

  // Pictures of surviving words are still referenced and stay.
  await removeUnusedCardImages(userId, links.map((link) => link.word.imageUrl));
};

// ─── Words ────────────────────────────────────────────────────────────────────

export const listMyTopicWords = async (userId: string, topicId: string) => {
  await ownedTopic(userId, topicId);

  const links = await prisma.wordTopic.findMany({
    where: { topicId },
    include: {
      word: {
        include: {
          userProgress: {
            where: { userId },
            select: { level: true, xp: true },
            take: 1,
          },
        },
      },
    },
    orderBy: [{ sortOrder: 'asc' }, { word: { createdAt: 'asc' } }],
  });

  return links.map((link) => {
    const { userProgress, ...word } = link.word;
    return {
      ...word,
      learningLevel: userProgress[0]?.level ?? 1,
      learningXp: userProgress[0]?.xp ?? 0,
    };
  });
};

export const addWordToMyTopic = async (
  userId: string,
  topicId: string,
  dto: LibraryWordDto,
) => {
  const topic = await ownedTopic(userId, topicId);
  await assertCanAddWord(userId, topicId);
  if (topic.isPublic) await assertCleanText(wordTexts(dto), 'Kartochkada');
  if (dto.imageUrl && !(await getEntitlements(userId)).featuresOpen) {
    throw createError('Kartaga rasm qo‘shish faqat Premium obunachilar uchun', 402);
  }
  assertOwnedImage(userId, dto.imageUrl);

  // A hand-added word goes to the end of the topic, not the top.
  const last = await prisma.wordTopic.aggregate({
    where: { topicId },
    _max: { sortOrder: true },
  });
  await assertCanSaveWords(userId, 1);

  return prisma.$transaction(async (tx) => {
    const word = await tx.word.create({
      data: {
        japaneseWord: dto.japaneseWord,
        hiragana: dto.hiragana ?? null,
        meaning: dto.meaning,
        imageUrl: dto.imageUrl ?? null,
        exampleSentence: dto.exampleSentence ?? null,
        exampleTranslation: dto.exampleTranslation ?? null,
        authorId: userId,
        isUserCreated: true,
        wordTopics: { create: { topicId, sortOrder: (last._max.sortOrder ?? 0) + 1 } },
      },
    });

    await tx.savedWord.create({ data: { userId, wordId: word.id } });
    await tx.userWordProgress.create({ data: { userId, wordId: word.id } });
    return word;
  });
};

const ownedWord = async (userId: string, wordId: string) => {
  const word = await prisma.word.findFirst({
    where: { id: wordId, authorId: userId, isUserCreated: true },
  });
  if (!word) throw createError("So'z topilmadi", 404);
  return word;
};

export const updateMyWord = async (
  userId: string,
  wordId: string,
  dto: Partial<LibraryWordDto>,
) => {
  const before = await ownedWord(userId, wordId);
  if (await inPublicTopic(wordId)) await assertCleanText(wordTexts(dto), 'Kartochkada');
  const imageChanged = dto.imageUrl !== undefined && (dto.imageUrl ?? null) !== before.imageUrl;
  if (imageChanged && dto.imageUrl && !(await getEntitlements(userId)).featuresOpen) {
    throw createError('Kartaga rasm qo‘shish faqat Premium obunachilar uchun', 402);
  }
  if (imageChanged) assertOwnedImage(userId, dto.imageUrl);

  const updated = await prisma.word.update({
    where: { id: wordId },
    data: {
      ...(dto.japaneseWord !== undefined && { japaneseWord: dto.japaneseWord }),
      ...(dto.hiragana !== undefined && { hiragana: dto.hiragana }),
      ...(dto.meaning !== undefined && { meaning: dto.meaning }),
      ...(dto.imageUrl !== undefined && { imageUrl: dto.imageUrl }),
      ...(dto.exampleSentence !== undefined && { exampleSentence: dto.exampleSentence }),
      ...(dto.exampleTranslation !== undefined && {
        exampleTranslation: dto.exampleTranslation,
      }),
    },
  });
  if (imageChanged) await removeUnusedCardImages(userId, [before.imageUrl]);
  return updated;
};

export const deleteMyWord = async (userId: string, wordId: string) => {
  const word = await ownedWord(userId, wordId);
  await prisma.word.delete({ where: { id: wordId } });
  await removeUnusedCardImages(userId, [word.imageUrl]);
};

// ─── Summary (for the library landing screen) ────────────────────────────────

export const getMyLibrarySummary = async (userId: string) => {
  const [bookCount, topicCount, wordCount, publicTopics] = await Promise.all([
    prisma.book.count({ where: { authorId: userId } }),
    prisma.topic.count({ where: { authorId: userId } }),
    prisma.word.count({ where: { authorId: userId, isUserCreated: true } }),
    prisma.topic.count({ where: { authorId: userId, isPublic: true } }),
  ]);

  return { bookCount, topicCount, wordCount, publicTopics };
};
