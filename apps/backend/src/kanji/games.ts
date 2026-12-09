import type { GameSession, GameType, Prisma } from '@prisma/client';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { catalog, correctAnswer, kanjiSet, type QuizType, type SetQuery } from './service';
import { applySrs } from './srs';

/**
 * Kanji in the shared game engine (/api/games/session?source=kanji).
 *
 * A kanji session is a normal GameSession whose wordIds are kanji characters.
 * The client receives the same SessionWord shape as for words, so every game
 * component, header and result screen is shared. The "meaning" field always
 * holds the answer the game expects (the meaning, or the reading in hiragana for
 * a reading test), and grading compares against exactly that.
 */

export const KANJI_GAME_TYPES: GameType[] = ['FLASHCARD', 'TEST', 'MATCH'];
export const FLASHCARD_UNKNOWN = '__FLASHCARD_UNKNOWN__';

export interface KanjiSessionWord {
  id: string;
  japaneseWord: string;
  hiragana: string;
  meaning: string;
  exampleSentence: string | null;
  exampleTranslation: string | null;
}

type CatalogKanji = Awaited<ReturnType<typeof catalog>>['list'][number];

/** Readings to show under a kanji: "キュウ · やす(む)". */
const readingLine = (k: CatalogKanji) => [k.onyomi, k.kunyomi].filter((r) => r && !/^[—–\-\s]+$/.test(r)).join(' · ');

/** What a game asks about a kanji, in the SessionWord shape the word games use. */
export function kanjiAsWord(k: CatalogKanji, gameType: GameType, mode: QuizType): KanjiSessionWord {
  if (gameType === 'FLASHCARD') {
    // Front: the kanji and its readings; back: the full meaning and the romaji.
    return { id: k.char, japaneseWord: k.char, hiragana: readingLine(k), meaning: k.meaning, exampleSentence: null, exampleTranslation: k.romaji };
  }
  if (gameType === 'TEST' && mode === 'reading') {
    // hiragana equals the kanji so the reading is not printed under the question.
    return { id: k.char, japaneseWord: k.char, hiragana: k.char, meaning: correctAnswer(k, 'reading'), exampleSentence: null, exampleTranslation: k.meaning };
  }
  return { id: k.char, japaneseWord: k.char, hiragana: readingLine(k), meaning: correctAnswer(k, 'meaning'), exampleSentence: null, exampleTranslation: null };
}

export interface KanjiSessionOptions {
  userId: string;
  gameType: GameType;
  set: SetQuery;
  mode: QuizType;
}

/** The kanji a session asks about plus same-level distractors for the answer options. */
export async function kanjiSessionWords(opts: KanjiSessionOptions) {
  if (!KANJI_GAME_TYPES.includes(opts.gameType)) throw createError('Bu o‘yin kanji bilan ishlamaydi.', 400);
  const cat = await catalog();
  const { results } = await kanjiSet(opts.userId, opts.set);
  const min = opts.gameType === 'MATCH' ? 2 : 1;
  if (results.length < min) {
    const error = createError(opts.set.source === 'saved'
      ? 'Bu o‘yin uchun saqlangan kanji yo‘q. Kanji kartasidagi belgi tugmasi bilan kanjilarni saqlang.'
      : opts.set.source === 'due' ? 'Hozir takrorlash vaqti kelgan kanji yo‘q.' : 'Bu to‘plamda kanji yetarli emas.', 400);
    error.code = 'NOT_ENOUGH_KANJI';
    throw error;
  }
  const chars = results.map((r) => r.char);
  const words = chars.map((c) => kanjiAsWord(cat.byChar.get(c)!, opts.gameType, opts.mode));
  const levels = new Set(chars.map((c) => cat.byChar.get(c)!.level));
  const picked = new Set(chars);
  const answers = new Set(words.map((w) => w.meaning));
  const distractors = cat.list
    .filter((k) => levels.has(k.level) && !picked.has(k.char))
    .sort(() => Math.random() - 0.5)
    .map((k) => kanjiAsWord(k, opts.gameType, opts.mode))
    .filter((w) => w.meaning && !answers.has(w.meaning) && (answers.add(w.meaning), true))
    .slice(0, 12);
  return { chars, words, distractors };
}

export interface KanjiSrsUpdate {
  wordId: string; correct: boolean; srs: boolean;
  oldLevel: number; newLevel: number; oldXp: number; newXp: number; nextReviewDate: Date;
}

/**
 * Grades a kanji session with the same rules as words: every answer for a
 * kanji must be right, and only TEST moves the SRS (FLASHCARD and MATCH are
 * practice). A kanji joins the SRS only once both writing exercises are done,
 * so unlearned kanji are graded without an SRS change.
 */
export async function gradeKanjiSession(userId: string, session: Pick<GameSession, 'wordIds' | 'gameType' | 'kanjiMode'>, answers: { wordId: string; answer: string }[], now: Date) {
  const cat = await catalog();
  const mode: QuizType = session.kanjiMode === 'reading' ? 'reading' : 'meaning';
  const asked = new Set(session.wordIds);
  const byChar = new Map<string, string[]>();
  for (const a of answers) {
    if (!asked.has(a.wordId)) continue;
    byChar.set(a.wordId, [...(byChar.get(a.wordId) ?? []), a.answer]);
  }
  const progress = new Map((await prisma.userKanjiProgress.findMany({ where: { userId, kanjiChar: { in: session.wordIds } } })).map((p) => [p.kanjiChar, p]));
  const affectsSrs = session.gameType === 'TEST';
  const srsUpdates: KanjiSrsUpdate[] = [];
  const writes: Prisma.UserKanjiProgressUpdateArgs[] = [];
  let totalCorrect = 0;

  for (const [char, given] of byChar) {
    const k = cat.byChar.get(char);
    if (!k) continue;
    const expected = kanjiAsWord(k, session.gameType, mode).meaning;
    const correct = session.gameType === 'FLASHCARD'
      ? given.every((g) => g !== FLASHCARD_UNKNOWN)
      : given.every((g) => g.trim() === expected);
    if (correct) totalCorrect++;
    const p = progress.get(char);
    const srs = affectsSrs && !!p?.learnedAt;
    const oldLevel = p?.learnedAt ? p.level : 0;
    const oldXp = p?.learnedAt ? p.xp : 0;
    if (srs && p) {
      const next = applySrs({ level: p.level, xp: p.xp, nextReviewDate: p.nextReviewDate }, correct, now);
      writes.push({ where: { userId_kanjiChar: { userId, kanjiChar: char } }, data: { ...next, lastReviewedAt: now } });
      srsUpdates.push({ wordId: char, correct, srs, oldLevel, newLevel: next.level, oldXp, newXp: next.xp, nextReviewDate: next.nextReviewDate! });
    } else {
      srsUpdates.push({ wordId: char, correct, srs: false, oldLevel, newLevel: oldLevel, oldXp, newXp: oldXp, nextReviewDate: p?.nextReviewDate ?? now });
    }
  }

  // Same denominator rule as words: every kanji the server put in the session.
  const totalQuestions = asked.size;
  return {
    srsUpdates, totalCorrect, totalQuestions, answeredCount: byChar.size,
    accuracy: totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0,
    isPerfect: totalQuestions > 0 && totalCorrect === totalQuestions,
    learnedUp: srsUpdates.filter((u) => u.srs && u.newLevel > u.oldLevel).length,
    apply: async (tx: Prisma.TransactionClient) => { for (const w of writes) await tx.userKanjiProgress.update(w); },
  };
}
