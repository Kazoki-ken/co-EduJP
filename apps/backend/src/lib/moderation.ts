import prisma from './prisma';
import { createError } from '../middleware/error.middleware';

/**
 * Text filter for what other learners can see: usernames and the names,
 * descriptions and cards of shared (public) books and topics. Apple guideline
 * 1.2 asks apps with user-generated content to filter objectionable material
 * before it is posted; reports and blocking handle what slips through.
 *
 * Matching is per word, after lower-casing and dropping apostrophes and
 * separators, so a stem never fires inside an innocent longer word of another
 * language ("class", "skyline"). STEMS match the start of a word, WORDS match
 * a whole word. Admins can add words in Sozlamalar → `moderation_words`
 * (comma separated) without a deploy.
 */

const STEMS = [
  // English
  'fuck', 'motherfuck', 'shit', 'bitch', 'cunt', 'nigger', 'nigga', 'faggot', 'whore', 'slut', 'asshole', 'bastard',
  // Russian, Cyrillic and Latin spellings
  'хуй', 'хуе', 'хуё', 'хуя', 'пизд', 'ебат', 'ебал', 'ебан', 'ёбан', 'еблан', 'бляд', 'блят', 'мудак', 'мудил', 'пидор', 'пидар', 'залуп', 'гандон', 'шлюх',
  'xuy', 'pizd', 'yebat', 'blyad', 'blyat', 'mudak', 'pidor', 'pidar', 'zalup', 'gandon', 'shlyux',
  // Uzbek
  'sikay', 'sikam', 'sikib', 'sikish', 'sikdi', 'sikvor', 'qotoq', 'qotaq', 'jalab', 'dalbayob', 'onangni', 'fohisha', 'qanjiq',
  'сикай', 'сикам', 'сикиш', 'жалаб', 'далбаёб', 'онангни', 'фоҳиша', 'қанжиқ',
];
const WORDS = ['dick', 'pussy', 'fag', 'сука', 'бля', 'suka', 'blya', 'sik', 'ske', 'скей', 'сик'];

/** Lower case, no apostrophes (o‘, ʼ, '), every other non-letter splits words. */
export const moderationTokens = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[‘’ʻʼ'`]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

const CACHE_TTL_MS = 30_000;
let extra: { words: string[]; readAt: number } | null = null;

const extraWords = async (): Promise<string[]> => {
  if (extra && Date.now() - extra.readAt < CACHE_TTL_MS) return extra.words;
  try {
    const row = await prisma.siteConfiguration.findUnique({ where: { key: 'moderation_words' } });
    const words = (row?.value ?? '').split(',').map((w) => moderationTokens(w).join('')).filter(Boolean);
    extra = { words, readAt: Date.now() };
    return words;
  } catch {
    return extra?.words ?? [];
  }
};

/** Called by the admin config writer so new words apply at once. */
export const invalidateModerationCache = (): void => { extra = null; };

/** Whether any of the texts contains a filtered word. */
export const hasObjectionableText = (texts: Array<string | null | undefined>, added: string[] = []): boolean => {
  for (const text of texts) {
    if (!text) continue;
    const tokens = moderationTokens(text);
    // Also the whole text glued together, so "f u c k" or "f.u.c.k" is caught.
    const glued = tokens.filter((t) => t.length === 1).join('');
    for (const token of glued.length >= 3 ? [...tokens, glued] : tokens) {
      if (WORDS.includes(token) || added.includes(token)) return true;
      if (STEMS.some((stem) => token.startsWith(stem))) return true;
    }
  }
  return false;
};

/** Throws 400 when shared text contains a filtered word. The word itself is not echoed back. */
export const assertCleanText = async (texts: Array<string | null | undefined>, what = 'Matnda'): Promise<void> => {
  if (hasObjectionableText(texts, await extraWords())) {
    throw createError(`${what} nomaqbul so‘z bor. Uni o‘zgartirib, qayta urinib ko‘ring.`, 400);
  }
};
