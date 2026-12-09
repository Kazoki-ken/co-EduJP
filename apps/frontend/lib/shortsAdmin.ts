/**
 * Darslar (video) admin helpers: transcript and subtitle import, inline
 * furigana notation, time formatting. Pure functions, no React
 * (tested by scripts/shorts-admin.test.cjs).
 */

export type FuriganaSegment = { text: string; reading?: string };
/**
 * A piece of a line: a dictionary card, a new word still under review, a
 * piece with only a note (は — mavzu belgisi; Said — ism), or only a time.
 */
export type EditorWord = {
  key: string;
  wordId: string | null; candidateId: string | null;
  surface: string;
  /** Where it sits in the line (characters); keeps two は apart. */
  charStart: number;
  formNote: string;
  /** When it is said (video time, ms); null = estimated by the app. */
  startMs: number | null; endMs: number | null;
  note: string;
  label: string; pending: boolean;
  /** Found by reading only: check it. */
  guess?: boolean;
};

export const pieceKind = (w: Pick<EditorWord, 'wordId' | 'candidateId' | 'note'>): 'word' | 'pending' | 'note' | 'plain' =>
  w.wordId ? 'word' : w.candidateId ? 'pending' : w.note.trim() ? 'note' : 'plain';
export type EditorLine = {
  key: string; startMs: number; endMs: number;
  /** Japanese with inline readings: 温[あたた]めてください */
  marked: string; kana: string; romaji: string; uz: string; grammar: string; shadowing: boolean; words: EditorWord[];
};
export type EditorQuestion = { key: string; prompt: string; choices: string[]; correctIdx: number; lineIdx: number | null };

let counter = 0;
export const lineKey = () => `l${Date.now().toString(36)}${(counter++).toString(36)}`;

export const emptyLine = (startMs: number, endMs: number, marked = ''): EditorLine =>
  ({ key: lineKey(), startMs, endMs, marked, kana: '', romaji: '', uz: '', grammar: '', shadowing: true, words: [] });

const STAMP = /(\d{1,2}:)?(\d{1,2}):(\d{2})[.,](\d{1,3})/;
function stampToMs(stamp: string): number | null {
  const m = STAMP.exec(stamp.trim());
  if (!m) return null;
  const hours = m[1] ? Number(m[1].slice(0, -1)) : 0;
  return ((hours * 60 + Number(m[2])) * 60 + Number(m[3])) * 1000 + Number(m[4].padEnd(3, '0'));
}

/** .srt or .vtt text → timed lines (Japanese text only; other fields empty). */
export function parseSubtitles(source: string): EditorLine[] {
  const blocks = source.replace(/\r/g, '').replace(/^﻿?WEBVTT[^\n]*\n/, '').split(/\n{2,}/);
  const lines: EditorLine[] = [];
  for (const block of blocks) {
    const rows = block.split('\n').map(r => r.trim()).filter(Boolean);
    const timeRow = rows.findIndex(r => r.includes('-->'));
    if (timeRow < 0) continue;
    const [from, to] = rows[timeRow].split('-->');
    const startMs = stampToMs(from), endMs = stampToMs(to);
    const text = rows.slice(timeRow + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    if (startMs === null || endMs === null || !text) continue;
    lines.push(emptyLine(startMs, endMs, text));
  }
  return lines.sort((a, b) => a.startMs - b.startMs);
}

const CLOCK = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$/;
const clockMs = (m: RegExpExecArray) => ((Number(m[1] ?? 0) * 60 + Number(m[2])) * 60 + Number(m[3])) * 1000;
// Screen-reader labels YouTube puts next to the times ("4 seconds", "1 minute, 2 seconds").
const SPOKEN_TIME = /^\d+\s*(seconds?|minutes?|hours?|soniya|daqiqa|soat|秒|分|секунд\S*|минут\S*)(,?\s*\d+\s*\S+)*$/i;

/**
 * Text copied from YouTube's "Show transcript" panel → timed lines. Accepts a
 * time on its own line followed by the text, or "0:04 text" on one line. Each
 * line ends where the next begins; the last one gets `lastMs` (default 3 s).
 */
export function parseTranscript(source: string, lastMs = 3000): EditorLine[] {
  const cues: { startMs: number; text: string[] }[] = [];
  for (const raw of source.replace(/\r/g, '').split('\n')) {
    const row = raw.trim();
    if (!row || SPOKEN_TIME.test(row)) continue;
    const alone = CLOCK.exec(row);
    if (alone) { cues.push({ startMs: clockMs(alone), text: [] }); continue; }
    const inline = /^((?:\d{1,2}:)?\d{1,2}:\d{2})\s+(.+)$/.exec(row);
    if (inline) { cues.push({ startMs: clockMs(CLOCK.exec(inline[1])!), text: [inline[2]] }); continue; }
    cues[cues.length - 1]?.text.push(row);
  }
  const timed = cues.map(c => ({ startMs: c.startMs, text: c.text.join(' ').replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim() }))
    .filter(c => c.text)
    .sort((a, b) => a.startMs - b.startMs);
  return timed.map((c, i) => emptyLine(c.startMs, i + 1 < timed.length ? Math.max(c.startMs + 300, timed[i + 1].startMs) : c.startMs + lastMs, c.text));
}

const KANJI = /[㐀-䶿一-鿿豈-﫿々〆ヶ]/;

/**
 * Inline notation → plain text + furigana segments. A reading in [brackets]
 * belongs to the run of kanji right before it: 温[あたた]めて.
 */
export function parseMarked(marked: string): { jp: string; furigana: FuriganaSegment[] | null } {
  const segments: FuriganaSegment[] = [];
  let plain = '';
  const chars = Array.from(marked);
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] === '[') {
      const close = chars.indexOf(']', i);
      if (close < 0) { plain += chars.slice(i).join(''); break; }
      const reading = chars.slice(i + 1, close).join('');
      const base = Array.from(plain);
      let start = base.length;
      while (start > 0 && KANJI.test(base[start - 1])) start--;
      if (start < base.length && reading) {
        if (start > 0) segments.push({ text: base.slice(0, start).join('') });
        segments.push({ text: base.slice(start).join(''), reading });
        plain = '';
      }
      i = close;
      continue;
    }
    plain += chars[i];
  }
  if (plain) segments.push({ text: plain });
  const jp = segments.map(s => s.text).join('');
  return { jp, furigana: segments.some(s => s.reading) ? mergePlain(segments) : null };
}

function mergePlain(segments: FuriganaSegment[]): FuriganaSegment[] {
  const out: FuriganaSegment[] = [];
  for (const s of segments) {
    const last = out[out.length - 1];
    if (last && !last.reading && !s.reading) last.text += s.text; else out.push({ ...s });
  }
  return out;
}

/** Segments → inline notation, for editing a saved line. */
export function toMarked(jp: string, furigana: FuriganaSegment[] | null | undefined): string {
  if (!furigana?.length || furigana.map(s => s.text).join('') !== jp) return jp;
  return furigana.map(s => (s.reading ? `${s.text}[${s.reading}]` : s.text)).join('');
}

/** Kana reading from the notation: kanji runs replaced by their readings. */
export function kanaFromMarked(marked: string): string {
  const { furigana, jp } = parseMarked(marked);
  if (!furigana) return KANJI.test(jp) ? '' : jp;
  const text = furigana.map(s => s.reading ?? s.text).join('');
  return KANJI.test(text) ? '' : text;
}

export function formatMs(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  const m = Math.floor(total / 60000), s = Math.floor((total % 60000) / 1000), t = Math.floor((total % 1000) / 100);
  return `${m}:${String(s).padStart(2, '0')}.${t}`;
}

export function parseTime(text: string): number | null {
  const m = /^(?:(\d+):)?(\d+(?:\.\d+)?)$/.exec(text.trim());
  if (!m) return null;
  return Math.round(((m[1] ? Number(m[1]) * 60 : 0) + Number(m[2])) * 1000);
}

/** Character offsets of a word inside the line (first occurrence at or after `from`). */
export function locate(jp: string, surface: string, from = 0): { charStart: number; charEnd: number } | null {
  const chars = Array.from(jp), target = Array.from(surface);
  if (!target.length) return null;
  for (let i = Math.max(0, from); i + target.length <= chars.length; i++) {
    if (target.every((ch, j) => chars[i + j] === ch)) return { charStart: i, charEnd: i + target.length };
  }
  return null;
}

const fitsAt = (jp: string, surface: string, at: number) => {
  const chars = Array.from(jp), target = Array.from(surface);
  return at >= 0 && target.length > 0 && target.every((ch, j) => chars[at + j] === ch);
};

/**
 * Pieces in line order, each pinned to its characters. After the Japanese
 * text is edited a piece keeps its place if it still fits there, else moves
 * to the next free occurrence; one that no longer appears is `missing`.
 */
export function placeWords<T extends Pick<EditorWord, 'surface' | 'charStart'>>(jp: string, words: T[]): { placed: (T & { charEnd: number })[]; missing: T[] } {
  const placed: (T & { charEnd: number })[] = [];
  const missing: T[] = [];
  let free = 0;
  for (const w of [...words].sort((a, b) => a.charStart - b.charStart)) {
    const at = w.charStart >= free && fitsAt(jp, w.surface, w.charStart) ? { charStart: w.charStart, charEnd: w.charStart + Array.from(w.surface).length } : locate(jp, w.surface, free);
    if (!at) { missing.push(w); continue; }
    placed.push({ ...w, ...at });
    free = at.charEnd;
  }
  return { placed, missing };
}

/** First place for a new piece that does not overlap the others, or null. */
export function freeSpot(jp: string, words: Pick<EditorWord, 'surface' | 'charStart'>[], surface: string): number | null {
  const taken = placeWords(jp, words).placed;
  for (let from = 0; ;) {
    const at = locate(jp, surface, from);
    if (!at) return null;
    if (!taken.some(t => at.charStart < t.charEnd && t.charStart < at.charEnd)) return at.charStart;
    from = at.charStart + 1;
  }
}

/**
 * Tap timing: the n-th tap is when the n-th piece starts; each piece ends
 * where the next starts, the last at `endTap` (or the line's end). Taps are
 * kept inside the line and never go backwards.
 */
export function timesFromTaps(taps: number[], count: number, line: { startMs: number; endMs: number }, endTap?: number | null): { startMs: number; endMs: number }[] {
  const clamp = (t: number) => Math.min(line.endMs, Math.max(line.startMs, Math.round(t)));
  // A start never reaches the line's end, so every piece lasts at least 1 ms.
  const starts: number[] = [];
  for (let i = 0; i < Math.min(count, taps.length); i++) starts.push(Math.min(line.endMs - 1, Math.max(clamp(taps[i]), starts[i - 1] ?? line.startMs)));
  const last = endTap != null ? clamp(endTap) : line.endMs;
  return starts.map((start, i) => {
    const end = i + 1 < starts.length ? starts[i + 1] : Math.max(last, start + 1);
    return { startMs: start, endMs: Math.min(line.endMs, Math.max(end, start + 1)) };
  });
}

export const DIFFICULTY_LABEL = { EASY: 'Oson', MEDIUM: 'O‘rtacha', HARD: 'Qiyin' } as const;
export type Difficulty = keyof typeof DIFFICULTY_LABEL;

/** Sections on the app's Video screen; stored in `topic`. */
export const CATEGORY_LABEL: Record<string, string> = { ANIME: 'Anime', MUSIC: 'Musiqa', FOOD: 'Ovqat', TRAVEL: 'Sayohat', DAILY: 'Kundalik hayot' };

/** YouTube id from a link or a bare id (the server checks it again). */
export function youtubeIdFrom(source: string): string | null {
  const s = source.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = /(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live|v)\/)([\w-]{11})/.exec(s);
  return m ? m[1] : null;
}
