import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { blockedIdsFor } from './block.service';
import { Badge, BadgeType, GameType, League, Prisma } from '@prisma/client';
import { isAnswerCorrect, type AnswerDirection } from '../utils/answerCheck';
import {
  buildMixedPlan,
  buildReviewPlan,
  MIXED_POOL_TARGET,
} from '../utils/mixedPlan';
import { scoreMixedRecall } from '../utils/mixedScoring';
import { weekBounds } from '../utils/week';
import { streakAfterStudy } from './streak.service';
import { consumeGameQuota, effectiveTier } from './entitlement.service';
import { gradeKanjiSession, kanjiSessionWords } from '../kanji/games';
import type { QuizType, SetQuery } from '../kanji/service';
import { ensureLearningProgress, getLearningWordIds } from './learningPool.service';
import { assertGameAccess } from './game-access.service';

// ─── Constants ────────────────────────────────────────────────────────────────

/**
 * SRS review intervals keyed by level (1–5).
 * Level 1 = brand new word → review in 10 min
 * Level 5 = mastered word → review in 14 days
 */
export const SRS_INTERVALS: Record<number, number> = {
  1: 10 * 60 * 1000,            // 10 minutes
  2: 1 * 24 * 60 * 60 * 1000,  // 1 day
  3: 3 * 24 * 60 * 60 * 1000,  // 3 days
  4: 7 * 24 * 60 * 60 * 1000,  // 7 days
  5: 14 * 24 * 60 * 60 * 1000, // 14 days
};

/**
 * How many correct answers are needed to advance one XP tick.
 * Each level requires XP_PER_LEVEL correct answers before levelling up.
 */
export const XP_PER_LEVEL = 3;

/**
 * Profile XP is an arcade reward. Learning/review modes improve SRS progress,
 * while coins are awarded only by completed JLPT attempts.
 */
const XP_PER_CORRECT = 5;

export const profileRewardForCorrectAnswer = (gameType: GameType) => ({
  xp: gameType === 'SHOOTER' || gameType === 'BLOCKS' ? XP_PER_CORRECT : 0,
  coins: 0,
});

/** Session expires in 30 minutes — prevents replaying old sessions. */
const SESSION_TTL_MS = 30 * 60 * 1000;

// Pending sessions still record their planner version (4) in resultJson.
// Sessions from the older planners expired 30 minutes after they were issued
// and can no longer be submitted, so only the current planner is needed.
export const mixedPlanForSession = (session: { wordIds: string[]; reviewOnly: boolean; resultJson?: Prisma.JsonValue | null }) =>
  (session.reviewOnly ? buildReviewPlan : buildMixedPlan)(session.wordIds);

/**
 * Hard ceiling on words per session. The MATCH game defaults to 200, so this
 * must stay >= that. Keep the controller's `limit` validation and the service
 * clamp in agreement — they used to disagree with the route documentation.
 */
export const MAX_SESSION_WORDS = 200;

// ─── DTOs ─────────────────────────────────────────────────────────────────────

export interface GenerateSessionOptions {
  userId: string;
  gameType: GameType;
  topicId?: string;
  bookId?: string;
  limit?: number;
  /** If true, only include words due for review right now */
  dueOnly?: boolean;
  /** Client's `getTimezoneOffset()`, so the daily quota rolls over locally. */
  timezoneOffset?: number;
  /** "kanji": play kanji from a kanji set instead of saved words (src/kanji/games.ts). */
  source?: 'words' | 'kanji';
  kanjiSet?: SetQuery;
  /** Kanji TEST: ask the reading or the meaning. */
  kanjiMode?: QuizType;
}

export interface AnswerDto {
  wordId: string;
  answer: string;
  roundIndex?: number;
}

export interface SubmitSessionDto {
  sessionId: string;
  answers: AnswerDto[];
}

interface GameSessionResult {
  answerStats?: { total: number; correct: number; wrong: number; accuracy: number };
  sessionId: string;
  gameType: GameType;
  totalQuestions: number;
  answeredCount: number;
  totalCorrect: number;
  accuracy: number;
  xpEarned: number;
  coinsEarned: number;
  badgesEarned: Badge[];
  srsUpdates: Array<{
    wordId: string;
    correct: boolean;
    /** Whether this answer moved the item's SRS (TEST/WRITE/MIXED recall, learned kanji). */
    srs?: boolean;
    oldLevel: number;
    newLevel: number;
    oldXp: number;
    newXp: number;
    nextReviewDate: string;
  }>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * "Not enough saved words to play": a normal first-day situation, not a fault.
 * The code lets the web and the app show a friendly dialog with a way to the
 * dictionary instead of a red error line.
 */
const needWords = (message: string, statusCode: number) => {
  const error = createError(message, statusCode);
  error.code = 'NOT_ENOUGH_WORDS';
  return error;
};

/** The current league week (Monday–Sunday, Tashkent time); see utils/week. */
export const getCurrentWeekBounds = (now: Date = new Date()): { start: Date; end: Date } => weekBounds(now);

const storedSessionResult = (value: Prisma.JsonValue | null): GameSessionResult | null => {
  if (
    !value ||
    Array.isArray(value) ||
    typeof value !== 'object' ||
    typeof value.sessionId !== 'string'
  ) {
    return null;
  }

  return value as unknown as GameSessionResult;
};

/**
 * Picks up to `limit` words from the user's SavedWords list, or directly from
 * one of their own personal topics when that topic is explicitly selected.
 * SRS-due words come first; remaining slots are filled randomly.
 *
 * If the user has fewer than 4 saved words, a friendly error is thrown.
 */
export const generateSession = async (opts: GenerateSessionOptions) => {
  await assertGameAccess(opts.userId, opts.gameType);
  if (opts.source === 'kanji') return generateKanjiSession(opts);
  // Ordinary MIXED has no setup screen and always pulls the same pool size.
  // Review MIXED uses the due queue and asks every target once; both plans are
  // rebuilt from the stored word list during submission.
  // SRS review (dueOnly) is unlimited. An ordinary game spends quota only
  // after its valid word pool exists, together with session creation.
  const limit =
    opts.gameType === 'MIXED'
      ? MIXED_POOL_TARGET
      : opts.gameType === 'FLASHCARD'
        ? Math.min(opts.limit ?? 30, 30)
      : Math.min(opts.limit ?? 20, MAX_SESSION_WORDS);
  const now = new Date();
  const MIN_WORDS = opts.gameType === 'FLASHCARD' ? 1 : 4;

  // Explicitly saved cards, the learner's own cards and cards inherited from
  // saved topics/books all belong to one game + SRS pool.
  const learningWordIds = await getLearningWordIds(opts.userId);

  // Personal library cards do not have to be duplicated in SavedWords. When
  // the learner starts a game from their own topic page, that topic itself is
  // the authorised source of truth for the game pool.
  let eligibleWordIds = learningWordIds;
  let usesPersonalTopic = false;
  if (opts.topicId) {
    const personalTopic = await prisma.topic.findFirst({
      where: { id: opts.topicId, authorId: opts.userId },
      select: { wordTopics: { select: { wordId: true } } },
    });
    if (personalTopic) {
      eligibleWordIds = personalTopic.wordTopics.map((item) => item.wordId);
      usesPersonalTopic = true;
    }
  }

  // Old personal topics/books may have been created before progress rows were
  // written automatically. Backfill those rows lazily and idempotently.
  await ensureLearningProgress(opts.userId, eligibleWordIds);

  if (!opts.dueOnly && eligibleWordIds.length < MIN_WORDS) {
    throw needWords(
      usesPersonalTopic
        ? `O'yin uchun mavzuda kamida ${MIN_WORDS} ta so'z bo'lishi kerak. Hozir ${eligibleWordIds.length} ta.`
        : opts.gameType === 'FLASHCARD'
          ? `Flashcard uchun kamida bitta saqlangan so'z kerak. Hozir ${eligibleWordIds.length} ta.`
        : `O'yin uchun kamida ${MIN_WORDS} ta saqlangan so'z kerak, hozir ${eligibleWordIds.length} ta. Lug'atdan so'z yoki mavzu saqlang.`,
      400,
    );
  }

  // ── Pull SRS-due words that are also saved ────────────────────────────────
  const dueProgress = opts.gameType === 'FLASHCARD' ? [] : await prisma.userWordProgress.findMany({
    where: {
      userId: opts.userId,
      nextReviewDate: { lte: now },
      wordId: { in: eligibleWordIds },
      word: {
        ...(opts.topicId && {
          wordTopics: {
            some: { topicId: opts.topicId },
          },
        }),
        ...(opts.bookId && {
          wordTopics: {
            some: {
              topic: { bookId: opts.bookId },
            },
          },
        }),
      },
    },
    orderBy: { nextReviewDate: 'asc' },
    take: limit,
    include: {
      word: {
        select: {
          id: true,
          japaneseWord: true,
          hiragana: true,
          meaning: true,
          exampleSentence: true,
          exampleTranslation: true,
          wordTopics: {
            include: { topic: { select: { id: true, name: true } } },
          },
        },
      },
    },
  });

  const dueWords = dueProgress.map((p) => p.word);
  const dueWordIds = new Set(dueWords.map((w) => w.id));

  // ── Fill remaining slots from saved words (not already due) ───────────────
  let additionalWords: typeof dueWords = [];
  const remaining = limit - dueWords.length;

  if (remaining > 0 && !opts.dueOnly && opts.gameType !== 'FLASHCARD') {
    const candidates = await prisma.word.findMany({
      where: {
        id: { in: eligibleWordIds.filter((id) => !dueWordIds.has(id)) },
        ...(opts.topicId && {
          wordTopics: {
            some: { topicId: opts.topicId },
          },
        }),
        ...(opts.bookId && {
          wordTopics: {
            some: {
              topic: { bookId: opts.bookId },
            },
          },
        }),
      },
      take: remaining * 3,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        japaneseWord: true,
        hiragana: true,
        meaning: true,
        exampleSentence: true,
        exampleTranslation: true,
        wordTopics: {
          include: { topic: { select: { id: true, name: true } } },
        },
      },
    });

    additionalWords = candidates
      .sort(() => Math.random() - 0.5)
      .slice(0, remaining);
  }

  let selectedWords = [...dueWords, ...additionalWords];

  if (opts.gameType === 'FLASHCARD') {
    const rankedCards = await prisma.word.findMany({
      where: {
        id: { in: eligibleWordIds },
        ...(opts.topicId && {
          wordTopics: { some: { topicId: opts.topicId } },
        }),
        ...(opts.bookId && {
          wordTopics: { some: { topic: { bookId: opts.bookId } } },
        }),
      },
      select: {
        id: true,
        japaneseWord: true,
        hiragana: true,
        meaning: true,
        exampleSentence: true,
        exampleTranslation: true,
        wordTopics: {
          include: { topic: { select: { id: true, name: true } } },
        },
        userProgress: {
          where: { userId: opts.userId },
          select: { level: true, xp: true, nextReviewDate: true },
          take: 1,
        },
      },
    });

    // Unseen cards behave like level 1 / 0 XP and come before already-seen
    // cards at the same level. The next weakest SRS level follows after them.
    rankedCards.sort((a, b) => {
      const aProgress = a.userProgress[0];
      const bProgress = b.userProgress[0];
      const byLevel = (aProgress?.level ?? 1) - (bProgress?.level ?? 1);
      if (byLevel !== 0) return byLevel;
      if (!aProgress && bProgress) return -1;
      if (aProgress && !bProgress) return 1;
      const byXp = (aProgress?.xp ?? 0) - (bProgress?.xp ?? 0);
      if (byXp !== 0) return byXp;
      return (aProgress?.nextReviewDate?.getTime() ?? 0) - (bProgress?.nextReviewDate?.getTime() ?? 0);
    });

    selectedWords = rankedCards.slice(0, limit).map((card) => ({
      id: card.id,
      japaneseWord: card.japaneseWord,
      hiragana: card.hiragana,
      meaning: card.meaning,
      exampleSentence: card.exampleSentence,
      exampleTranslation: card.exampleTranslation,
      wordTopics: card.wordTopics,
    }));
  }

  if (selectedWords.length === 0) {
    if (opts.dueOnly) {
      throw createError("Hozir takrorlash uchun navbatdagi so'z yo'q", 404);
    }
    throw needWords(
      opts.topicId
        ? "Bu mavzuda mashq uchun saqlangan so'z yo'q. Avval mavzuni saqlang."
        : opts.bookId
          ? "Bu kitobdan hali birorta mavzu saqlanmagan. Kitob ichidan o'rganmoqchi bo'lgan mavzularni saqlang."
          : "Mashq uchun saqlangan so'z yo'q. Lug'atdan so'z yoki mavzu saqlang.",
      404,
    );
  }

  // Review targets may be fewer than four. Helper words are choices only:
  // they are not stored in the session and never change SRS.
  let supportWords: typeof selectedWords = [];
  if (opts.dueOnly && opts.gameType === 'MIXED' && selectedWords.length < MIN_WORDS) {
    supportWords = await prisma.word.findMany({
      where: {
        id: { notIn: selectedWords.map((word) => word.id) },
        OR: [
          { savedWords: { some: { userId: opts.userId } } },
          // Public learner-created cards and official cards are equally valid
          // as non-scoring distractors. Private cards remain inaccessible.
          { wordTopics: { some: { topic: { isPublic: true } } } },
          { isUserCreated: false },
        ],
      },
      take: MIN_WORDS - selectedWords.length,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        japaneseWord: true,
        hiragana: true,
        meaning: true,
        exampleSentence: true,
        exampleTranslation: true,
        wordTopics: {
          include: { topic: { select: { id: true, name: true } } },
        },
      },
    });
  }

  const sessionWords = [...selectedWords, ...supportWords];
  const sessionData = {
    userId: opts.userId,
    wordIds: selectedWords.map((word) => word.id),
    gameType: opts.gameType,
    reviewOnly: opts.dueOnly ?? false,
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
    ...(opts.gameType === 'MIXED' && { resultJson: { mixedPlanVersion: 4 } }),
  };

  const existingReview = opts.dueOnly
    ? await prisma.gameSession.findFirst({
        where: {
          userId: opts.userId,
          gameType: opts.gameType,
          reviewOnly: true,
          completed: false,
          expiresAt: { gt: now },
          wordIds: { equals: sessionData.wordIds },
          ...(opts.gameType === 'MIXED' && { resultJson: { path: ['mixedPlanVersion'], equals: 4 } }),
        },
        orderBy: { createdAt: 'desc' },
      })
    : null;

  const session =
    existingReview ??
    (opts.dueOnly
      ? await prisma.gameSession.create({ data: sessionData })
      : await prisma.$transaction(async (tx) => {
          await consumeGameQuota(opts.userId, opts.timezoneOffset ?? 0, tx);
          return tx.gameSession.create({ data: sessionData });
        }));

  return {
    sessionId: session.id,
    gameType: opts.gameType,
    expiresAt: session.expiresAt,
    words: sessionWords,
    reviewOnly: session.reviewOnly,
    // The client renders the plan but does not get to choose it — submitSession
    // rebuilds the same rounds from the stored wordIds when grading.
    ...(opts.gameType === 'MIXED' && {
      rounds: mixedPlanForSession(session).rounds,
    }),
  };
};

/**
 * A kanji game session: same table, quota and response shape as words, with
 * kanji characters as the "word ids". The review set (source "due") is
 * unlimited, like dueOnly word reviews.
 */
async function generateKanjiSession(opts: GenerateSessionOptions) {
  const set: SetQuery = opts.kanjiSet ?? { source: 'saved', limit: 20 };
  const defaultLimit = opts.gameType === 'TEST' ? 10 : 20;
  const limit = Math.min(opts.limit ?? defaultLimit, opts.gameType === 'FLASHCARD' ? 30 : 50);
  const mode: QuizType = opts.kanjiMode === 'reading' ? 'reading' : 'meaning';
  const { chars, words, distractors } = await kanjiSessionWords({ userId: opts.userId, gameType: opts.gameType, set: { ...set, limit }, mode });
  const now = new Date();
  const reviewOnly = set.source === 'due';
  const data = {
    userId: opts.userId,
    wordIds: chars,
    gameType: opts.gameType,
    reviewOnly,
    source: 'kanji',
    kanjiMode: opts.gameType === 'TEST' ? mode : null,
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
  };
  const session = reviewOnly
    ? await prisma.gameSession.create({ data })
    : await prisma.$transaction(async (tx) => {
        await consumeGameQuota(opts.userId, opts.timezoneOffset ?? 0, tx);
        return tx.gameSession.create({ data });
      });
  return {
    sessionId: session.id,
    gameType: opts.gameType,
    expiresAt: session.expiresAt,
    words,
    reviewOnly,
    source: 'kanji' as const,
    kanjiMode: data.kanjiMode,
    /** Extra answer options for TEST (other kanji of the same level). */
    distractors,
    rounds: undefined as ReturnType<typeof mixedPlanForSession>['rounds'] | undefined,
  };
}

// ─── 2. Submit Session + SRS Scoring ─────────────────────────────────────────

/**
 * Validates the session (ownership, not completed, not expired), grades every
 * answer, updates SRS progress, awards arcade XP, updates WeeklyStats, and
 * evaluates badges.
 *
 * Returns a detailed result object including per-word SRS updates.
 */
export const submitSession = async (userId: string, dto: SubmitSessionDto, timezoneOffset: number = 0) => {
  const now = new Date();

  // ── Fetch & validate session ──────────────────────────────────────────────
  const session = await prisma.gameSession.findUnique({
    where: { id: dto.sessionId },
  });

  if (!session) throw createError('O‘yin topilmadi.', 404);
  if (session.userId !== userId) throw createError('Ruxsat yo‘q.', 403);
  await assertGameAccess(userId, session.gameType);
  if (session.completed) {
    const previousResult = storedSessionResult(session.resultJson);
    if (previousResult) return previousResult;
    throw createError('Bu o‘yin natijasi allaqachon yuborilgan.', 409);
  }
  if (session.expiresAt < now) throw createError('O‘yin vaqti tugadi. Yangisini boshlang.', 410);

  // Fetch profile to calculate streak and resets based on task completion
  const profile = await prisma.profile.findUnique({
    where: { userId },
  });
  if (!profile) throw createError('Profil topilmadi.', 404);

  const { streak: newStreak, newDay: shouldResetDaily } = streakAfterStudy(profile, now, timezoneOffset);

  // ── Kanji sessions: graded against the kanji catalog, finished like words ──
  if (session.source === 'kanji') {
    const graded = await gradeKanjiSession(userId, session, dto.answers, now);
    return finishSubmission({
      userId, sessionId: dto.sessionId, gameType: session.gameType, now, newStreak, shouldResetDaily,
      totalCorrect: graded.totalCorrect, totalQuestions: graded.totalQuestions, answeredCount: graded.answeredCount,
      accuracy: graded.accuracy, isPerfect: graded.isPerfect, totalXp: 0, totalCoins: 0,
      srsUpdates: graded.srsUpdates, wordsLearned: graded.learnedUp, applyProgress: graded.apply,
    });
  }

  // ── Fetch reference words ─────────────────────────────────────────────────
  const sessionWordIds = session.wordIds;
  const words = await prisma.word.findMany({
    where: { id: { in: sessionWordIds } },
    select: { id: true, japaneseWord: true, hiragana: true, meaning: true },
  });

  const wordMap = new Map(words.map((w) => [w.id, w]));

  // MIXED: rebuild the exact round plan the client was handed. It is derived
  // from the stored word list alone, so this cannot drift from what was played.
  const mixedPlan =
    session.gameType === 'MIXED'
      ? mixedPlanForSession(session)
      : null;
  const mixedWriteWords = mixedPlan ? new Set(mixedPlan.writeWordIds) : null;
  // Recognition alone must not change SRS. Review plans ask each word once;
  // ordinary mixed plans can also ask that word in a TEST or WRITE round.
  const mixedRecallWords = mixedPlan
    ? new Set(mixedPlan.rounds.filter((round) => round.kind !== 'MATCH').flatMap((round) => round.wordIds))
    : null;

  /**
   * Which way round a given word was asked.
   *
   * WRITE shows the Uzbek meaning and wants the Japanese typed back, so it must
   * not accept the meaning — that would be the prompt itself. Most other modes
   * show the Japanese and collect a meaning.
   *
   * BLOCKS mixes both formats, so the direction is derived from the word's
   * position in the session: even indexes are multiple-choice (pick the
   * meaning), odd ones are typed (write the Japanese). Deriving it rather than
   * letting the client declare it means a modified client cannot ask to be
   * graded in whichever direction happens to be easier — and because the server
   * shuffles the word order, the sequence still feels random to the player.
   *
   * MIXED works the same way through its round plan: the plan splits the pool
   * into a WRITE bucket and the rest before dealing any round, so every word
   * has exactly one direction for the whole run.
   */
  const directionFor = (wordId: string): AnswerDirection => {
    if (session.gameType === 'WRITE') return 'toJapanese';
    if (session.gameType === 'BLOCKS') {
      return sessionWordIds.indexOf(wordId) % 2 === 0 ? 'toMeaning' : 'toJapanese';
    }
    if (mixedWriteWords) {
      return mixedWriteWords.has(wordId) ? 'toJapanese' : 'toMeaning';
    }
    return 'toMeaning';
  };

  /**
   * Modes that do not move a word's SRS level.
   *
   * FLASHCARD self-assessment and MATCH recognition are practice only.
   * SHOOTER is an endless
   * arcade mode where the same word comes round wave after wave, and BLOCKS is
   * a puzzle whose questions repeat for as long as the player survives — in
   * both, letting the game drive the review schedule would flood a word with
   * repetitions the algorithm never asked for. SHOOTER and BLOCKS award
   * profile XP, but no game awards coins.
   *
   * MIXED changes SRS only for words asked in TEST or WRITE rounds. Its MATCH
   * rounds leave XP, level, nextReviewDate and lastReviewedAt unchanged.
   */
  const affectsSrs =
    session.gameType !== 'FLASHCARD' &&
    session.gameType !== 'MATCH' &&
    session.gameType !== 'SHOOTER' &&
    session.gameType !== 'BLOCKS';

  // ── Fetch current SRS progress for all words ──────────────────────────────
  const existingProgress = await prisma.userWordProgress.findMany({
    where: { userId, wordId: { in: sessionWordIds } },
  });
  const progressMap = new Map(existingProgress.map((p) => [p.wordId, p]));

  // ── Grade answers & build SRS updates ────────────────────────────────────
  let totalCorrect = 0;
  let totalXp = 0;
  const totalCoins = 0;

  const srsUpdates: SrsUpdate[] = [];

  const progressMutations: Prisma.UserWordProgressUpsertArgs[] = [];

  /**
   * The words this run actually asked about.
   *
   * For most modes that is the whole session. A MIXED run carries a pool of up
   * to 40 words but only reaches the ones its 20 rounds dealt, so scoring it
   * against the full pool would mark every unreached word wrong.
   */
  const mixedScore = mixedPlan ? scoreMixedRecall(mixedPlan, dto.answers, wordMap) : null;
  const askedWords = mixedRecallWords ?? new Set(sessionWordIds);

  // Group answers by wordId to determine overall correctness per word
  const answersByWord = mixedScore?.answersByWord ?? new Map<string, AnswerDto[]>();
  for (const answer of mixedScore ? [] : dto.answers) {
    if (!askedWords.has(answer.wordId)) continue;
    if (mixedPlan && answer.roundIndex !== undefined) {
      const round = mixedPlan.rounds.find(round => round.index === answer.roundIndex);
      if (!round || !round.wordIds.includes(answer.wordId)) continue;
    }
    if (!answersByWord.has(answer.wordId)) {
      answersByWord.set(answer.wordId, []);
    }
    answersByWord.get(answer.wordId)!.push(answer);
  }

  for (const [wordId, wordAnswers] of answersByWord.entries()) {
    const word = wordMap.get(wordId);
    if (!word) continue;

    // A word is graded as correct ONLY if all submitted answers for it are correct (no mismatches)
    let isWordCorrect = true;

    for (const answer of wordAnswers) {
      if (!isAnswerCorrect(word, answer.answer, directionFor(wordId))) {
        isWordCorrect = false;
      }
    }

    const current = progressMap.get(wordId);
    const oldLevel = current?.level ?? 1;
    const oldXp = current?.xp ?? 0;

    let newLevel = oldLevel;
    let newXp = oldXp;
    let nextReviewDate = current?.nextReviewDate || now;
    const recallCorrect = mixedScore ? mixedScore.correctByWord.get(wordId) === true : isWordCorrect;
    const wordAffectsSrs = affectsSrs && wordAnswers.length > 0;

    if (isWordCorrect) {
      totalCorrect++;
      totalXp += profileRewardForCorrectAnswer(session.gameType).xp;
    }

    if (wordAffectsSrs) {
      if (recallCorrect) {
        newXp = oldXp + 1;
        if (newXp >= XP_PER_LEVEL && oldLevel < 5) {
          // Level up!
          newLevel = oldLevel + 1;
          newXp = 0;
        } else if (oldLevel === 5) {
          // Already mastered — keep XP capped
          newXp = Math.min(newXp, XP_PER_LEVEL);
        }

        nextReviewDate = new Date(now.getTime() + SRS_INTERVALS[newLevel]);
      } else {
        // Wrong — push back one level, reset XP, immediate review
        newLevel = Math.max(1, oldLevel - 1);
        newXp = 0;
        nextReviewDate = new Date(now.getTime() + SRS_INTERVALS[1]); // 10 min
      }
    }

    srsUpdates.push({
      wordId,
      srs: wordAffectsSrs,
      correct: wordAffectsSrs ? recallCorrect : isWordCorrect,
      oldLevel,
      newLevel,
      oldXp,
      newXp,
      nextReviewDate,
    });

    if (wordAffectsSrs) {
      progressMutations.push(
        {
          where: { userId_wordId: { userId, wordId } },
          create: {
            userId,
            wordId,
            level: newLevel,
            xp: newXp,
            nextReviewDate,
            lastReviewedAt: now,
          },
          update: {
            level: newLevel,
            xp: newXp,
            nextReviewDate,
            lastReviewedAt: now,
          },
        },
      );
    }
  }

  // The denominator is the number of words the SERVER put in the session, not
  // the number of answers the client chose to send back. Grading against the
  // submitted answers let a client post a single correct answer for a 20-word
  // session and walk away with 100% accuracy and the Perfect Game badge.
  if (mixedScore) totalCorrect = mixedScore.totalCorrect;
  const totalQuestions = mixedScore?.totalQuestions ?? askedWords.size;
  const answeredCount = mixedScore?.answeredCount ?? answersByWord.size;
  const accuracy =
    totalQuestions > 0
      ? Math.round((totalCorrect / totalQuestions) * 100)
      : 0;
  const isPerfect = totalQuestions > 0 && totalCorrect === totalQuestions;

  return finishSubmission({
    userId, sessionId: dto.sessionId, gameType: session.gameType, now, newStreak, shouldResetDaily,
    totalCorrect, totalQuestions, answeredCount, accuracy, isPerfect, totalXp, totalCoins,
    srsUpdates, wordsLearned: srsUpdates.filter((u) => u.newLevel > u.oldLevel).length,
    answerStats: mixedScore?.answerStats,
    applyProgress: async (tx) => { for (const mutation of progressMutations) await tx.userWordProgress.upsert(mutation); },
  });
};

type SrsUpdate = {
  wordId: string;
  correct: boolean;
  srs?: boolean;
  oldLevel: number;
  newLevel: number;
  oldXp: number;
  newXp: number;
  nextReviewDate: Date;
};

interface FinishSubmission {
  userId: string;
  sessionId: string;
  gameType: GameType;
  now: Date;
  newStreak: number;
  shouldResetDaily: boolean;
  totalCorrect: number;
  totalQuestions: number;
  answeredCount: number;
  accuracy: number;
  isPerfect: boolean;
  totalXp: number;
  totalCoins: number;
  srsUpdates: SrsUpdate[];
  wordsLearned: number;
  answerStats?: GameSessionResult['answerStats'];
  applyProgress: (tx: Prisma.TransactionClient) => Promise<void>;
}

/**
 * Stores a graded session: profile streak and daily goals, SRS progress,
 * weekly stats and badges, all in one transaction. Words and kanji share it,
 * so both count the same towards goals, streak and the leaderboard.
 */
async function finishSubmission(f: FinishSubmission): Promise<GameSessionResult> {
  const { userId, now, newStreak, shouldResetDaily, totalXp, totalCoins } = f;
  const resultWithoutBadges = {
    ...(f.answerStats && { answerStats: f.answerStats }),
    sessionId: f.sessionId,
    gameType: f.gameType,
    totalQuestions: f.totalQuestions,
    /** How many of the session's words the player actually attempted. */
    answeredCount: f.answeredCount,
    totalCorrect: f.totalCorrect,
    accuracy: f.accuracy,
    xpEarned: totalXp,
    coinsEarned: totalCoins,
    srsUpdates: f.srsUpdates.map((update) => ({
      ...update,
      nextReviewDate: update.nextReviewDate.toISOString(),
    })),
  };
  // The conditional update is the idempotency gate. PostgreSQL locks this row,
  // so concurrent submissions cannot both pass `completed: false`. The winner
  // stores every side effect and the response in one transaction; later calls
  // return that exact response without awarding anything again.
  return prisma.$transaction(async (tx): Promise<GameSessionResult> => {
    const claimed = await tx.gameSession.updateMany({
      where: {
        id: f.sessionId,
        userId,
        completed: false,
        expiresAt: { gte: now },
      },
      data: { completed: true },
    });

    if (claimed.count === 0) {
      const currentSession = await tx.gameSession.findUnique({
        where: { id: f.sessionId },
      });

      if (!currentSession) throw createError('O‘yin topilmadi.', 404);
      if (currentSession.userId !== userId) throw createError('Ruxsat yo‘q.', 403);

      const previousResult = storedSessionResult(currentSession.resultJson);
      if (currentSession.completed && previousResult) return previousResult;
      if (!currentSession.completed && currentSession.expiresAt < now) {
        throw createError('O‘yin vaqti tugadi. Yangisini boshlang.', 410);
      }

      throw createError('Bu o‘yin natijasi allaqachon yuborilgan.', 409);
    }

    await tx.profile.update({
      where: { userId },
      data: {
        ...(totalXp > 0 && { xp: { increment: totalXp } }),
        lastGameDate: now,
        streak: newStreak,
        dailyTestCount: shouldResetDaily ? (f.gameType === 'TEST' ? 1 : 0) : (f.gameType === 'TEST' ? { increment: 1 } : undefined),
        dailyMatchCount: shouldResetDaily ? (f.gameType === 'MATCH' ? 1 : 0) : (f.gameType === 'MATCH' ? { increment: 1 } : undefined),
        dailyWriteCount: shouldResetDaily ? (f.gameType === 'WRITE' ? 1 : 0) : (f.gameType === 'WRITE' ? { increment: 1 } : undefined),
      },
    });

    await f.applyProgress(tx);

    await updateWeeklyStats(userId, {
      wordsLearned: f.wordsLearned,
      gamesPlayed: 1,
      correctAnswers: f.totalCorrect,
      totalQuestions: f.totalQuestions,
      coinsEarned: totalCoins,
      xpEarned: totalXp,
    }, tx, now);

    const badgesEarned = await evaluateBadges(userId, {
      isPerfectGame: f.isPerfect,
    }, tx);

    const result: GameSessionResult = {
      ...resultWithoutBadges,
      badgesEarned,
    };

    await tx.gameSession.update({
      where: { id: f.sessionId },
      data: { resultJson: result as unknown as Prisma.InputJsonValue },
    });

    return result;
  });
}



// ─── 3. Weekly Stats Upsert ───────────────────────────────────────────────────

interface WeeklyStatsDelta {
  wordsLearned: number;
  gamesPlayed: number;
  correctAnswers: number;
  totalQuestions: number;
  coinsEarned: number;
  xpEarned: number;
}

type WeeklyStatsDatabase = Pick<Prisma.TransactionClient, 'weeklyStat'>;

/**
 * Finds or creates the WeeklyStat record for the current ISO week and
 * increments all counters atomically.
 */
export const updateWeeklyStats = async (
  userId: string,
  delta: WeeklyStatsDelta,
  database: WeeklyStatsDatabase = prisma,
  at: Date = new Date(),
): Promise<void> => {
  const { start, end } = getCurrentWeekBounds(at);

  await database.weeklyStat.upsert({
    where: { userId_startDate: { userId, startDate: start } },
    create: {
      userId,
      startDate: start,
      endDate: end,
      wordsLearned: delta.wordsLearned,
      gamesPlayed: delta.gamesPlayed,
      correctAnswers: delta.correctAnswers,
      totalQuestions: delta.totalQuestions,
      coinsEarned: delta.coinsEarned,
      xpEarned: delta.xpEarned,
    },
    update: {
      wordsLearned: { increment: delta.wordsLearned },
      gamesPlayed: { increment: delta.gamesPlayed },
      correctAnswers: { increment: delta.correctAnswers },
      totalQuestions: { increment: delta.totalQuestions },
      coinsEarned: { increment: delta.coinsEarned },
      xpEarned: { increment: delta.xpEarned },
    },
  });
};

// ─── 4. Badge Evaluation ──────────────────────────────────────────────────────

interface BadgeContext {
  /** Pass true when the just-completed session was 100% accurate. */
  isPerfectGame?: boolean;
}

type BadgeDatabase = Pick<
  Prisma.TransactionClient,
  'badge' | 'userBadge' | 'profile' | 'savedWord' | 'gameSession' | 'userWordProgress'
>;

/**
 * Evaluates ALL badge thresholds for the given user and awards any that have
 * been newly reached. Already-earned badges are skipped.
 *
 * Returns an array of newly awarded Badge objects.
 */
export const evaluateBadges = async (
  userId: string,
  ctx: BadgeContext = {},
  database: BadgeDatabase = prisma,
) => {
  // ── Fetch all badges + already-earned ones ────────────────────────────────
  const [allBadges, earnedBadges] = await Promise.all([
    database.badge.findMany(),
    database.userBadge.findMany({
      where: { userId },
      select: { badgeId: true },
    }),
  ]);

  const earnedIds = new Set(earnedBadges.map((ub) => ub.badgeId));
  const unearnedBadges = allBadges.filter((b) => !earnedIds.has(b.id));

  if (unearnedBadges.length === 0) return [];

  // ── Fetch user stats needed for evaluation ────────────────────────────────
  const [profile, savedWordCount, gamesPlayedCount, masteredWordCount] =
    await Promise.all([
      database.profile.findUnique({ where: { userId } }),
      database.savedWord.count({ where: { userId } }),
      database.gameSession.count({ where: { userId, completed: true } }),
      database.userWordProgress.count({ where: { userId, level: 5 } }),
    ]);

  const streak = profile?.streak ?? 0;

  // ── Check each badge ──────────────────────────────────────────────────────
  const newlyEarned: typeof allBadges = [];

  for (const badge of unearnedBadges) {
    let qualifies = false;

    switch (badge.badgeType as BadgeType) {
      case 'STREAK':
        qualifies = streak >= badge.threshold;
        break;

      case 'WORDS_SAVED':
        qualifies = savedWordCount >= badge.threshold;
        break;

      case 'GAMES_PLAYED':
        qualifies = gamesPlayedCount >= badge.threshold;
        break;

      case 'PERFECT_GAME': {
        // Only a perfect game can earn a perfect-game badge. Threshold N counts
        // this game plus earlier sessions that finished at 100% accuracy.
        if (ctx.isPerfectGame !== true) break;
        if (badge.threshold <= 1) { qualifies = true; break; }
        const earlierPerfect = await database.gameSession.count({
          where: { userId, completed: true, resultJson: { path: ['accuracy'], equals: 100 } },
        });
        qualifies = earlierPerfect + 1 >= badge.threshold;
        break;
      }

      case 'MASTER_WORDS':
        qualifies = masteredWordCount >= badge.threshold;
        break;

      case 'COINS_EARNED':
        qualifies = (profile?.coins ?? 0) >= badge.threshold;
        break;

      case 'WORDS_REVIEWED': {
        const totalReviewed = await database.userWordProgress.count({
          where: { userId },
        });
        qualifies = totalReviewed >= badge.threshold;
        break;
      }

      default:
        break;
    }

    if (qualifies) {
      newlyEarned.push(badge);
    }
  }

  // ── Persist newly earned badges ───────────────────────────────────────────
  if (newlyEarned.length > 0) {
    await database.userBadge.createMany({
      data: newlyEarned.map((b) => ({
        userId,
        badgeId: b.id,
      })),
      skipDuplicates: true,
    });
  }

  return newlyEarned;
};

// ─── 5. Leaderboard ───────────────────────────────────────────────────────────

/**
 * Returns the current week's leaderboard for a given league tier,
 * sorted by (coinsEarned + xpEarned * 2) descending.
 */
export const getLeaderboard = async (league?: League, viewerId?: string) => {
  const { start } = getCurrentWeekBounds();

  const stats = await prisma.weeklyStat.findMany({
    where: {
      startDate: start,
      ...(league && {
        user: { profile: { league } },
      }),
    },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          // Only to derive the badge below — the expiry date itself is billing
          // information and never leaves the server on a public listing.
          tier: true,
          premiumUntil: true,
          profile: {
            select: { streak: true, coins: true, xp: true, league: true },
          },
        },
      },
    },
  });

  // Ranked by the score that is shown (and that the weekly league reset uses),
  // not by coins first — otherwise the order and the numbers disagree. The
  // score is derived, so the sort happens here; one week of one league is small.
  const score = (s: { coinsEarned: number; xpEarned: number }) => s.coinsEarned + s.xpEarned * 2;
  const ranked = [...stats]
    .sort((a, b) => score(b) - score(a) || b.xpEarned - a.xpEarned || b.gamesPlayed - a.gamesPlayed)
    .slice(0, 100);

  // Rows of learners the viewer blocked are dropped; the others keep their rank.
  const blocked = new Set(await blockedIdsFor(viewerId));
  return ranked.map((s, index) => ({
    rank: index + 1,
    userId: s.userId,
    username: s.user.username,
    // Computed, not read straight from the column: a lapsed subscription must
    // stop showing the badge the moment it expires.
    isPremium: effectiveTier(s.user) !== 'FREE',
    league: s.user.profile?.league,
    streak: s.user.profile?.streak ?? 0,
    weeklyCoins: s.coinsEarned,
    weeklyXp: s.xpEarned,
    weeklyGames: s.gamesPlayed,
    score: score(s),
  })).filter((row) => !blocked.has(row.userId));
};
