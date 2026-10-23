// Keep this grading mirror aligned with apps/backend/src/utils/answerCheck.ts.
export interface GradableWord { japaneseWord: string; hiragana?: string | null; meaning: string }
export type AnswerDirection = 'toMeaning' | 'toJapanese';

const foldKana = (value: string): string => value.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));

export function normaliseAnswer(value: string): string {
  return foldKana(value.normalize('NFKC').toLowerCase().replace(/[‘’ʻʼ`´]/g, "'").replace(/[.,;:!?"“”()[\]{}]/g, ' ').replace(/\s+/g, ' ').trim());
}

export function acceptedAnswers(word: GradableWord, direction: AnswerDirection = 'toMeaning'): Set<string> {
  const variants = new Set<string>();
  const add = (value?: string | null) => { if (value) { const normalised = normaliseAnswer(value); if (normalised) variants.add(normalised); } };
  add(word.japaneseWord); add(word.hiragana);
  if (direction === 'toJapanese') return variants;
  add(word.meaning);
  for (const part of word.meaning.split(/[,;/|]/)) { add(part); add(part.replace(/\([^)]*\)/g, ' ')); }
  add(word.meaning.replace(/\([^)]*\)/g, ' '));
  return variants;
}

export function isAnswerCorrect(word: GradableWord, answer: string, direction: AnswerDirection = 'toMeaning'): boolean {
  const submitted = normaliseAnswer(answer ?? '');
  return !!submitted && acceptedAnswers(word, direction).has(submitted);
}
