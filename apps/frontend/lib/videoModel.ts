/**
 * Kept in step with apps/expo-preview/src/lib/shorts-model.ts (the phone app):
 * the same subtitle timing, karaoke and speaking score on the website.
 */
/**
 * Darslar videos — pure helpers (no React, no native modules), so they can be
 * unit-tested in Node: subtitle timing, furigana/word tokens, and the
 * on-device speaking score.
 */

export type FuriganaSegment = { text: string; reading?: string };
export type ShortWordRef = { id: string; japaneseWord: string; hiragana: string | null; meaning: string; jlptLevel: string | null; partOfSpeech: string | null };
/**
 * A piece of a line. With `word` it opens the dictionary card; with only a
 * `note` (は — mavzu belgisi, a name) it opens the note; with neither it is
 * only timed text. startMs/endMs: when it is said, set by the admin; without
 * them the karaoke estimates the time from the line.
 */
export type ShortLineWord = {
  surface: string; charStart: number; charEnd: number; formNote: string | null; word: ShortWordRef | null;
  startMs?: number | null; endMs?: number | null; note?: string | null;
};

/** Whether tapping the piece opens anything: a dictionary card or a note. */
export const isTappable = (w: ShortLineWord | undefined): boolean => Boolean(w && (w.word || w.note?.trim()));
export type ShortLine = {
  id: string; idx: number; startMs: number; endMs: number;
  jp: string; kana: string; romaji: string | null; uz: string;
  furigana: FuriganaSegment[] | null; grammar: string | null; shadowing: boolean;
  words: ShortLineWord[];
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
  const chars = Array.from(line.jp);
  const wordAt = (charIndex: number) => {
    const index = line.words.findIndex(w => charIndex >= w.charStart && charIndex < w.charEnd);
    return index < 0 ? null : index;
  };
  const segments: FuriganaSegment[] = line.furigana?.length && line.furigana.map(s => s.text).join('') === line.jp
    ? line.furigana : [{ text: line.jp }];
  const tokens: LineToken[] = [];
  let cursor = 0;
  for (const segment of segments) {
    const length = Array.from(segment.text).length;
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

/** One unit of the karaoke subtitle: a dictionary word, a run of other text, or punctuation. */
export type TimedSegment = { tokens: LineToken[]; wordIndex: number | null; punct: boolean; startMs: number; endMs: number };
const PUNCT_ONLY = /^[\s、。，．,.!！?？「」『』（）()・…~〜"'“”‘’\-–—]+$/;
// Small kana join the mora before them (きゃ is one beat), so they add no time.
const SMALL_KANA = /[ぁぃぅぇぉゃゅょゎァィゥェォャュョヮ]/;
function beats(text: string): number {
  let n = 0;
  for (const ch of text) if (!SMALL_KANA.test(ch) && !PUNCT_ONLY.test(ch)) n++;
  return n;
}

function script(ch: string): string {
  if (/[ァ-ヺー]/.test(ch)) return 'kata';
  if (/[ぁ-ゖ]/.test(ch)) return 'hira';
  if (/[一-龯々〆]/.test(ch)) return 'kanji';
  return 'other';
}
/** Splits text where the script changes: カップをマシンに → カップ, を, マシン, に. */
function scriptRuns(text: string): string[] {
  const runs: string[] = [];
  let kind = '';
  for (const ch of text) {
    const k = script(ch);
    if (runs.length && k === kind) runs[runs.length - 1] += ch;
    else { runs.push(ch); kind = k; }
  }
  return runs;
}

/**
 * The line split into karaoke units with a time each, so the word being
 * spoken can be lit as the video plays. A piece the admin timed keeps its own
 * time; the rest is shared by spoken beats (kana of the reading where there is
 * furigana) inside the gaps around the timed pieces. Punctuation is a short
 * pause, and the end of the line keeps a little silence.
 */
export function lineTimeline(line: Pick<ShortLine, 'jp' | 'furigana' | 'words' | 'startMs' | 'endMs'>): TimedSegment[] {
  const groups: { tokens: LineToken[]; wordIndex: number | null; punct: boolean }[] = [];
  for (const token of lineTokens(line)) {
    // Plain text is split where punctuation starts or stops, so 「、」 is its own pause,
    // and where the script changes (カップ|を|マシン|に), so the light moves in small steps.
    const pieces = token.wordIndex === null && !token.reading
      ? token.text.split(/([\s、。，．,.!！?？「」『』（）()・…~〜]+)/).filter(Boolean).flatMap(piece => (PUNCT_ONLY.test(piece) ? [piece] : scriptRuns(piece)))
      : [token.text];
    for (const piece of pieces) {
      const unit: LineToken = pieces.length > 1 ? { text: piece, wordIndex: null } : token;
      const punct = PUNCT_ONLY.test(piece);
      const last = groups[groups.length - 1];
      // A dictionary word spread over several tokens stays one unit; other text does not merge.
      if (last && !punct && !last.punct && unit.wordIndex !== null && last.wordIndex === unit.wordIndex) last.tokens.push(unit);
      else groups.push({ tokens: [unit], wordIndex: unit.wordIndex, punct });
    }
  }
  const duration = Math.max(0, line.endMs - line.startMs);
  const weights = groups.map(g => (g.punct ? 0.6 : Math.max(1, g.tokens.reduce((sum, t) => sum + beats(t.reading ?? t.text), 0))));
  const timed = groups.map(g => {
    const w = g.wordIndex !== null ? line.words[g.wordIndex] : undefined;
    return w && w.startMs != null && w.endMs != null && w.endMs > w.startMs
      ? { startMs: Math.max(line.startMs, w.startMs), endMs: Math.min(line.endMs, w.endMs) } : null;
  });
  if (!timed.some(Boolean)) {
    const tail = Math.min(300, duration * 0.12);
    const total = weights.reduce((a, b) => a + b, 0) || 1;
    const span = duration - tail;
    let cursor = line.startMs;
    return groups.map((g, i) => {
      const startMs = cursor;
      cursor += (weights[i] / total) * span;
      return { ...g, startMs: Math.round(startMs), endMs: Math.round(cursor) };
    });
  }
  // Untimed units share the gap between the timed ones around them.
  const out: TimedSegment[] = [];
  let i = 0;
  while (i < groups.length) {
    const fixed = timed[i];
    if (fixed) { out.push({ ...groups[i], ...fixed }); i++; continue; }
    let j = i;
    while (j < groups.length && !timed[j]) j++;
    const from = out.length ? out[out.length - 1].endMs : line.startMs;
    const to = j < groups.length ? Math.max(from, timed[j]!.startMs) : line.endMs;
    const total = weights.slice(i, j).reduce((a, b) => a + b, 0) || 1;
    let cursor = from;
    for (let k = i; k < j; k++) {
      const startMs = cursor;
      cursor += (weights[k] / total) * (to - from);
      out.push({ ...groups[k], startMs: Math.round(startMs), endMs: Math.round(cursor) });
    }
    i = j;
  }
  return out;
}

/** Where a karaoke unit is relative to the playback position. */
export function karaokeState(segment: Pick<TimedSegment, 'startMs' | 'endMs'>, positionMs: number): 'past' | 'current' | 'future' {
  if (positionMs < segment.startMs) return 'future';
  return positionMs < segment.endMs ? 'current' : 'past';
}

const ROMAJI: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o', か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko', さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to', な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no', は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo', や: 'ya', ゆ: 'yu', よ: 'yo', ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro', わ: 'wa', を: 'o', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go', ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo', だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo', ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po', ゔ: 'vu',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o', ゎ: 'wa',
};
const YOON: Record<string, string> = { ゃ: 'a', ゅ: 'u', ょ: 'o' };

/** Hepburn romaji of a kana word (katakana too): あたためる → atatameru, きっぷ → kippu. */
export function kanaToRomaji(kana: string): string {
  const chars = Array.from(kana.normalize('NFKC').replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60)));
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i], next = chars[i + 1];
    if (ch === 'っ') { const following = next ? (ROMAJI[next] ?? '') : ''; out += following.startsWith('ch') ? 't' : following.charAt(0); continue; }
    if (ch === 'ー') { out += out.slice(-1).match(/[aeiou]/) ? out.slice(-1) : ''; continue; }
    const base = ROMAJI[ch];
    if (base === undefined) { out += ch; continue; }
    if (next && YOON[next]) {
      const stem = base.endsWith('i') ? base.slice(0, -1) : base;
      out += (/(sh|ch|j)$/.test(stem) ? stem : `${stem}y`) + YOON[next];
      i++;
      continue;
    }
    if (ch === 'ん' && next && /[aiueoy]/.test(ROMAJI[next]?.charAt(0) ?? '')) { out += "n'"; continue; }
    out += base;
  }
  return out;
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
  const x = Array.from(a), y = Array.from(b);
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
  const target = Array.from(kana), said = Array.from(normalizeJa(heard));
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

/** Every dictionary word of a video once, in order of first appearance. */
export function videoWords(lines: Pick<ShortLine, 'idx' | 'words'>[]): { word: ShortWordRef; surface: string; formNote: string | null; lineIdx: number }[] {
  const seen = new Set<string>();
  const out: { word: ShortWordRef; surface: string; formNote: string | null; lineIdx: number }[] = [];
  for (const line of lines) for (const w of line.words) {
    if (!w.word || seen.has(w.word.id)) continue;
    seen.add(w.word.id);
    out.push({ word: w.word, surface: w.surface, formNote: w.formNote, lineIdx: line.idx });
  }
  return out;
}

/** Share of each line in the clip, for the progress bar split at sentence boundaries. */
export function lineSegments(lines: Pick<ShortLine, 'startMs' | 'endMs'>[], positionMs: number): { weight: number; filled: number }[] {
  return lines.map(line => {
    const length = Math.max(1, line.endMs - line.startMs);
    return { weight: length, filled: Math.min(1, Math.max(0, (positionMs - line.startMs) / length)) };
  });
}

export const DIFFICULTY = {
  EASY: { label: 'Oson', color: '#C3D383' },
  MEDIUM: { label: 'O‘rtacha', color: '#F0BC63' },
  HARD: { label: 'Qiyin', color: '#F2A08E' },
} as const;
export type Difficulty = keyof typeof DIFFICULTY;
