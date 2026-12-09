import { FEATURES } from './features';

export type GameType = 'FLASHCARD' | 'TEST' | 'MATCH' | 'WRITE' | 'SHOOTER' | 'BLOCKS' | 'MIXED';

/** Kosmik is temporarily available only to administrators during testing. */
export const isGameLocked = (type: string, role?: string): boolean => type === 'SHOOTER' && role !== 'ADMIN';
/** Arcade games need Premium; the learning games are free (backend game-access.service.ts). */
export const isPremiumGame = (type: string): boolean => type === 'BLOCKS' || type === 'SHOOTER';

export interface SessionWord {
  id: string;
  japaneseWord: string;
  hiragana: string;
  meaning: string;
  exampleSentence?: string | null;
  exampleTranslation?: string | null;
}

export interface GameSession {
  sessionId: string;
  gameType: GameType;
  expiresAt: string;
  words: SessionWord[];
  reviewOnly?: boolean;
  rounds?: { index: number; kind: 'TEST' | 'MATCH' | 'WRITE'; wordIds: string[] }[];
  /** "kanji" sessions: word ids are kanji characters (GET /games/session?source=kanji). */
  source?: GameSource;
  kanjiMode?: KanjiGameMode | null;
  /** Kanji TEST: other kanji of the same level, extra answer options only. */
  distractors?: SessionWord[];
}

export type GameSource = 'words' | 'kanji';
export type KanjiGameMode = 'meaning' | 'reading';
/** Game types that can be played with kanji. */
export const KANJI_GAME_TYPES: GameType[] = ['FLASHCARD', 'TEST', 'MATCH'];

/** What a running game reports to the screen's top bar. */
export interface GameProgress { done: number; total: number; correct: number }

export interface GameAnswer { wordId: string; answer: string; timeMs: number; roundIndex?: number }

/** The current API grades odd BLOCKS positions as Japanese answers.
 * Keep choice-only questions compatible with that existing session contract.
 */
export function blocksAnswerPayload(word: SessionWord, wordIndex: number, choice: string, correct: boolean): string {
  if (!correct) return '';
  return wordIndex % 2 === 0 ? choice : word.japaneseWord;
}

export interface ArcadeSummary { score: number; detail: string; maxCombo?: number }

export interface GameResult {
  answerStats?: { total: number; correct: number; wrong: number; accuracy: number };
  sessionId: string;
  gameType: GameType;
  totalQuestions: number;
  answeredCount?: number;
  totalCorrect: number;
  accuracy: number;
  xpEarned: number;
  coinsEarned: number;
  badgesEarned: { id: string; name: string; icon?: string | null }[];
  /** One entry per asked item; `srs` is true when this answer moved the SRS level. */
  srsUpdates?: { wordId: string; correct: boolean; srs?: boolean; oldLevel: number; newLevel: number }[];
}

/** One name per game (docs/GAMES_UNIFIED.md). */
export const GAME_TITLES: Record<GameType, string> = {
  FLASHCARD: 'Flashcard', TEST: 'Variantli test', MATCH: 'Mos juftliklar', WRITE: 'Yozish amaliyoti',
  MIXED: 'Aralash mashq', BLOCKS: 'Blok jumboq', SHOOTER: 'Kosmik otishma',
};
/** Short names for "<Game> tugadi" on the end screen. */
export const GAME_SHORT_TITLES: Record<GameType, string> = {
  FLASHCARD: 'Flashcard', TEST: 'Test', MATCH: 'Mos juftliklar', WRITE: 'Yozish',
  MIXED: 'Aralash mashq', BLOCKS: 'Blok jumboq', SHOOTER: 'Kosmik otishma',
};

/** Games left out of every list in this build (FEATURES.kosmik); a deep link to one goes back. */
export const isGameHidden = (type: string): boolean => type === 'SHOOTER' && !FEATURES.kosmik;
