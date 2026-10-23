import prisma from '../lib/prisma';

/**
 * Every word the learner is entitled to practise.
 *
 * SavedWord remains the explicit per-card source, while the other branches
 * make old data safe: cards authored by the learner and cards inside a saved
 * topic/book must not disappear from games merely because they pre-date the
 * automatic SavedWord synchronisation.
 */
export const getLearningWordIds = async (userId: string): Promise<string[]> => {
  const words = await prisma.word.findMany({
    where: {
      OR: [
        { savedWords: { some: { userId } } },
        { authorId: userId, isUserCreated: true },
        {
          wordTopics: {
            some: { topic: { savedTopics: { some: { userId } } } },
          },
        },
      ],
    },
    select: { id: true },
  });

  return words.map((word) => word.id);
};

/** Ensure legacy learning-pool cards also receive a level and an SRS date. */
export const ensureLearningProgress = async (
  userId: string,
  wordIds: string[],
): Promise<void> => {
  if (wordIds.length === 0) return;

  await prisma.userWordProgress.createMany({
    data: wordIds.map((wordId) => ({ userId, wordId })),
    skipDuplicates: true,
  });
};
