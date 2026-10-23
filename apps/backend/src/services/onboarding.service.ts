import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';

export interface OnboardingInput {
  goal: string;
  level: string;
  dailyMinutes: number;
  blocker: string;
  learningStyles: string[];
  referralSource: string;
}

export const saveOnboarding = async (userId: string, input: OnboardingInput) => {
  return prisma.profile.upsert({
    where: { userId },
    create: {
      userId,
      learningGoal: input.goal,
      learningLevel: input.level,
      dailyLearningMinutes: input.dailyMinutes,
      learningBlocker: input.blocker,
      learningStyles: input.learningStyles,
      referralSource: input.referralSource,
      onboardingCompletedAt: new Date(),
    },
    update: {
      learningGoal: input.goal,
      learningLevel: input.level,
      dailyLearningMinutes: input.dailyMinutes,
      learningBlocker: input.blocker,
      learningStyles: input.learningStyles,
      referralSource: input.referralSource,
      onboardingCompletedAt: new Date(),
    },
    select: {
      learningGoal: true,
      learningLevel: true,
      dailyLearningMinutes: true,
      learningBlocker: true,
      learningStyles: true,
      referralSource: true,
      onboardingCompletedAt: true,
    },
  });
};

const targetJlptLevel = (level?: string | null): string => {
  if (level === 'n3') return 'N3';
  if (level === 'n5') return 'N4';
  return 'N5';
};

// The first lesson should feel immediately recognisable. Exact matches get
// priority when they exist; the fallback score still favours short readings,
// short meanings and words that already have an example sentence.
const STARTER_WORDS = [
  'こんにちは', 'ありがとう', 'はい', 'いいえ', '私', '人', '水', '本', '日',
  '先生', '学生', '学校', '友達', '家', '猫', '犬', '食べる', '飲む', '行く', '見る',
];

const easeScore = (word: {
  japaneseWord: string;
  hiragana: string | null;
  meaning: string;
  exampleSentence: string | null;
}): number => {
  const priority = STARTER_WORDS.indexOf(word.japaneseWord);
  let score = priority >= 0 ? 1000 - priority : 0;
  if ((word.hiragana ?? word.japaneseWord).length <= 5) score += 30;
  if (word.japaneseWord.length <= 3) score += 20;
  if (word.meaning.length <= 22) score += 15;
  if (word.exampleSentence) score += 10;
  return score;
};

export const getFirstLesson = async (userId: string) => {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: {
      learningLevel: true,
      firstLessonCompletedAt: true,
      appTourCompletedAt: true,
    },
  });
  const level = targetJlptLevel(profile?.learningLevel);

  const select = {
    id: true,
    japaneseWord: true,
    hiragana: true,
    meaning: true,
    exampleSentence: true,
    exampleTranslation: true,
    savedWords: { where: { userId }, select: { userId: true } },
  } as const;

  const candidates = await prisma.word.findMany({
    where: { isUserCreated: false, jlptLevel: level },
    orderBy: { createdAt: 'asc' },
    take: 100,
    select,
  });
  const preferred = candidates.sort((a, b) => easeScore(b) - easeScore(a)).slice(0, 5);

  let words = preferred;
  if (words.length < 5) {
    const fallbackCandidates = await prisma.word.findMany({
      where: {
        isUserCreated: false,
        id: { notIn: words.map((word) => word.id) },
      },
      orderBy: { createdAt: 'asc' },
      take: 100,
      select,
    });
    const fallback = fallbackCandidates
      .sort((a, b) => easeScore(b) - easeScore(a))
      .slice(0, 5 - words.length);
    words = [...words, ...fallback];
  }

  return {
    level,
    completedAt: profile?.firstLessonCompletedAt ?? null,
    tourCompletedAt: profile?.appTourCompletedAt ?? null,
    words: words.map(({ savedWords, ...word }) => ({
      ...word,
      isSaved: savedWords.length > 0,
    })),
  };
};

export const completeAppTour = async (userId: string) => {
  const completedAt = new Date();
  await prisma.profile.upsert({
    where: { userId },
    create: { userId, appTourCompletedAt: completedAt },
    update: { appTourCompletedAt: completedAt },
  });
  return { completedAt };
};

export const SECTION_TOUR_KEYS = ['dictionary', 'library', 'jlpt', 'games'] as const;
export type SectionTourKey = (typeof SECTION_TOUR_KEYS)[number];

const asTourProgress = (value: unknown): Record<string, string> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
};

export const getSectionTourProgress = async (userId: string) => {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { sectionToursCompleted: true },
  });
  return { completed: asTourProgress(profile?.sectionToursCompleted) };
};

export const completeSectionTour = async (userId: string, tour: SectionTourKey) => {
  const current = await getSectionTourProgress(userId);
  const completedAt = new Date().toISOString();
  const completed = { ...current.completed, [tour]: completedAt };

  await prisma.profile.upsert({
    where: { userId },
    create: { userId, sectionToursCompleted: completed },
    update: { sectionToursCompleted: completed },
  });

  return { tour, completedAt, completed };
};

export const completeFirstLesson = async (
  userId: string,
  wordIds: string[],
  score: number,
) => {
  const words = await prisma.word.findMany({
    where: { id: { in: wordIds }, isUserCreated: false },
    select: { id: true },
  });
  if (words.length !== new Set(wordIds).size) {
    throw createError("Birinchi darsdagi so'zlar topilmadi", 400);
  }

  const completedAt = new Date();
  await prisma.$transaction([
    prisma.savedWord.createMany({
      data: words.map((word) => ({ userId, wordId: word.id })),
      skipDuplicates: true,
    }),
    prisma.userWordProgress.createMany({
      data: words.map((word) => ({
        userId,
        wordId: word.id,
        level: 1,
        xp: 0,
        nextReviewDate: completedAt,
      })),
      skipDuplicates: true,
    }),
    prisma.profile.upsert({
      where: { userId },
      create: { userId, firstLessonCompletedAt: completedAt },
      update: { firstLessonCompletedAt: completedAt },
    }),
  ]);

  return { completedAt, savedWords: words.length, score };
};
