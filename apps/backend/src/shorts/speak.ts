import { z } from 'zod';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';

/**
 * «Gapirib ko'r»: the learner reads one line aloud and the phone's own speech
 * recognizer (Apple / Android, on the device where it can) writes down what it
 * heard. Only that text comes here; the score, the syllable marks and the tip
 * are worked out from it with no paid AI call.
 */
export const speakHeardSchema = z.object({
  lineIdx: z.number().int().min(0).max(1999),
  heard: z.string().max(400),
}).strict();

const KATAKANA = /[ァ-ヶ]/g;
const NOISE = /[\s、。，．,.!！?？「」『』（）()・…~〜"'“”‘’\-–—]/g;
export function normalizeJa(text: string): string {
  return text.normalize('NFKC').replace(KATAKANA, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60)).replace(NOISE, '').toLowerCase();
}
function levenshtein(a: string[], b: string[]): number {
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    previous = current;
  }
  return previous[b.length];
}
/** 0..100: how close what was heard is to the line, against both its kanji and kana forms. */
export function speechScore(heard: string, line: { jp: string; kana: string }): number {
  const said = [...normalizeJa(heard)];
  if (!said.length) return 0;
  let best = 0;
  for (const target of [normalizeJa(line.jp), normalizeJa(line.kana)]) {
    const t = [...target];
    const longest = Math.max(t.length, said.length);
    if (longest) best = Math.max(best, 1 - levenshtein(said, t) / longest);
  }
  return Math.round(best * 100);
}
/** For each character of the kana reading: was it heard (longest common subsequence)? Punctuation counts as heard. */
export function heardMarks(kana: string, heard: string): boolean[] {
  const target = [...kana], said = [...normalizeJa(heard)];
  const t = target.map(ch => normalizeJa(ch));
  const table = Array.from({ length: t.length + 1 }, () => new Array<number>(said.length + 1).fill(0));
  for (let i = t.length - 1; i >= 0; i--) for (let j = said.length - 1; j >= 0; j--) {
    table[i][j] = t[i] && t[i] === said[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  }
  const marks = t.map(ch => ch === '');
  let i = 0, j = 0;
  while (i < t.length && j < said.length) {
    if (t[i] && t[i] === said[j]) { marks[i] = true; i++; j++; }
    else if (table[i + 1][j] >= table[i][j + 1]) i++;
    else j++;
  }
  return marks;
}

type Furigana = { text: string; reading?: string }[] | null;

/**
 * The recognizer writes kanji where it can; the marks are drawn over the
 * line's kana. Kanji the line itself uses are turned into its own readings,
 * so 「温めて」 heard counts as 「あたためて」.
 */
export function toLineReading(heard: string, furigana: Furigana): string {
  let text = heard.normalize('NFKC');
  const pieces = (furigana ?? []).filter(p => p.reading && p.text !== p.reading).sort((a, b) => b.text.length - a.text.length);
  for (const piece of pieces) text = text.split(piece.text).join(piece.reading!);
  return text;
}

/** One short tip in Uzbek, from which syllables were not heard. */
export function speakTip(kana: string, marks: boolean[], score: number, heard: string): string {
  if (!normalizeJa(heard)) return 'Ovoz eshitilmadi. Telefonni yaqinroq tutib, balandroq va aniq ayting.';
  if (score >= 90) return 'Juda yaxshi! Endi shu gapni videodagi tezlikda aytib ko‘ring.';
  const missed: string[] = [];
  const chars = [...kana];
  let run = '';
  chars.forEach((ch, i) => {
    if (!marks[i] && normalizeJa(ch)) run += ch;
    else if (run) { missed.push(run); run = ''; }
  });
  if (run) missed.push(run);
  const named = missed.slice(0, 3).map(part => `«${part}»`).join(', ');
  if (!named) return 'Yaxshi! Har bir bo‘g‘inni teng uzunlikda, shoshilmasdan ayting.';
  return `${named} aniq eshitilmadi. Avval karnay tugmasi bilan tinglang, keyin sekinroq, har bir bo‘g‘inni teng uzunlikda ayting.`;
}

export async function checkHeard(userId: string, shortId: string, input: z.infer<typeof speakHeardSchema>) {
  const line = await prisma.shortLine.findFirst({
    where: { shortId, idx: input.lineIdx, short: { status: 'PUBLISHED' } },
    select: { jp: true, kana: true, furigana: true },
  });
  if (!line) throw createError('Gap topilmadi.', 404);
  const reading = toLineReading(input.heard, line.furigana as Furigana);
  const score = Math.max(speechScore(input.heard, line), speechScore(reading, line));
  const marks = heardMarks(line.kana, reading);

  const existing = await prisma.shortProgress.findUnique({ where: { userId_shortId: { userId, shortId } }, select: { bestSpeakScore: true } });
  const best = Math.max(existing?.bestSpeakScore ?? 0, score);
  await prisma.shortProgress.upsert({
    where: { userId_shortId: { userId, shortId } },
    create: { userId, shortId, bestSpeakScore: score },
    update: { bestSpeakScore: best },
  });
  return { score, heard: input.heard, marks, tip: speakTip(line.kana, marks, score, input.heard), bestSpeakScore: best };
}
