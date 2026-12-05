/**
 * Video Shorts — pure helpers (no React, no native modules), so they can be
 * unit-tested in Node: subtitle timing, furigana/word tokens, and the
 * on-device speaking score.
 */

export type FuriganaSegment = { text: string; reading?: string };
export type ShortWordRef = { id: string; japaneseWord: string; hiragana: string | null; meaning: string; jlptLevel: string | null; partOfSpeech: string | null };
export type ShortLine = {
  id: string; idx: number; startMs: number; endMs: number;
  jp: string; kana: string; romaji: string | null; uz: string;
  furigana: FuriganaSegment[] | null; shadowing: boolean;
  words: { surface: string; charStart: number; charEnd: number; word: ShortWordRef }[];
};
export type LineToken = { text: string; reading?: string; wordIndex: number | null };

/**
 * The line to highlight at a playback position. Between two lines the
 * previous one stays lit, so the list does not flicker during pauses.
 */
export function activeLineIndex(lines: Pick<ShortLine, 'startMs' | 'endMs'>[], positionMs: number): number {
  let found = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startMs <= positionMs) found = i;
    else break;
  }
  return found;
}

/**
 * Splits a line into display tokens: each keeps its furigana reading whole and
 * knows which dictionary word (if any) it belongs to. A ruby segment is never
 * split; it joins the word of its first character.
 */
export function lineTokens(line: Pick<ShortLine, 'jp' | 'furigana' | 'words'>): LineToken[] {
  const chars = [...line.jp];
  const wordAt = (charIndex: number) => {
    const index = line.words.findIndex(w => charIndex >= w.charStart && charIndex < w.charEnd);
    return index < 0 ? null : index;
  };
  const segments: FuriganaSegment[] = line.furigana?.length && line.furigana.map(s => s.text).join('') === line.jp
    ? line.furigana : [{ text: line.jp }];
  const tokens: LineToken[] = [];
  let cursor = 0;
  for (const segment of segments) {
    const length = [...segment.text].length;
    if (segment.reading) {
      tokens.push({ text: segment.text, reading: segment.reading, wordIndex: wordAt(cursor) });
    } else {
      for (let i = 0; i < length; i++) {
        const wordIndex = wordAt(cursor + i);
        const last = tokens[tokens.length - 1];
        const ch = chars[cursor + i];
        if (last && !last.reading && last.wordIndex === wordIndex && i > 0) last.text += ch;
        else tokens.push({ text: ch, wordIndex });
      }
    }
    cursor += length;
  }
  return tokens;
}

const KATAKANA = /[ァ-ヶ]/g;
const NOISE = /[\s、。，．,.!！?？「」『』（）()・…~〜"'“”‘’\-–—]/g;

/** NFKC, katakana → hiragana, punctuation and spaces removed. */
export function normalizeJa(text: string): string {
  return text.normalize('NFKC').replace(KATAKANA, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60)).replace(NOISE, '').toLowerCase();
}

function levenshtein(a: string[], b: string[]): number {
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length];
}

/** 0..1 similarity of two already-normalized strings. */
export function similarity(a: string, b: string): number {
  const x = [...a], y = [...b];
  const longest = Math.max(x.length, y.length);
  return longest === 0 ? 0 : 1 - levenshtein(x, y) / longest;
}

/**
 * Speaking score 0..100: the best of every recognizer alternative against
 * both the written line and its kana reading (recognizers return kanji or
 * kana unpredictably).
 */
export function speechScore(heard: string[], line: Pick<ShortLine, 'jp' | 'kana'>): number {
  const targets = [normalizeJa(line.jp), normalizeJa(line.kana)].filter(Boolean);
  let best = 0;
  for (const alternative of heard) {
    const said = normalizeJa(alternative);
    if (!said) continue;
    for (const target of targets) best = Math.max(best, similarity(said, target));
  }
  return Math.round(best * 100);
}

/**
 * Which kana of the reading the learner said, by longest common subsequence,
 * for the green/red feedback under the line.
 */
export function heardMarks(kana: string, heard: string): boolean[] {
  const target = [...kana], said = [...normalizeJa(heard)];
  const keep = target.map(ch => normalizeJa(ch) !== '');
  const t = target.map(ch => normalizeJa(ch));
  const table = Array.from({ length: t.length + 1 }, () => new Array<number>(said.length + 1).fill(0));
  for (let i = t.length - 1; i >= 0; i--) {
    for (let j = said.length - 1; j >= 0; j--) {
      table[i][j] = t[i] && t[i] === said[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const marks = target.map((_, i) => !keep[i]);
  let i = 0, j = 0;
  while (i < t.length && j < said.length) {
    if (t[i] && t[i] === said[j]) { marks[i] = true; i++; j++; }
    else if (table[i + 1][j] >= table[i][j + 1]) i++;
    else j++;
  }
  return marks;
}

export function scoreVerdict(score: number): { label: string; tone: 'great' | 'good' | 'retry' } {
  if (score >= 85) return { label: 'A’lo!', tone: 'great' };
  if (score >= 60) return { label: 'Yaxshi, yana bir bor', tone: 'good' };
  return { label: 'Qayta urinib ko‘ring', tone: 'retry' };
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
