/**
 * Video Shorts admin helpers: subtitle file import, inline furigana notation
 * and time formatting. Pure functions, no React.
 */

export type FuriganaSegment = { text: string; reading?: string };
export type EditorWord = { wordId: string; surface: string; charStart: number; charEnd: number; label: string };
export type EditorLine = {
  key: string; startMs: number; endMs: number;
  /** Japanese with inline readings: 温[あたた]めてください */
  marked: string; kana: string; romaji: string; uz: string; shadowing: boolean; words: EditorWord[];
};

let counter = 0;
export const lineKey = () => `l${Date.now().toString(36)}${(counter++).toString(36)}`;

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
    lines.push({ key: lineKey(), startMs, endMs, marked: text, kana: '', romaji: '', uz: '', shadowing: true, words: [] });
  }
  return lines.sort((a, b) => a.startMs - b.startMs);
}

const KANJI = /[㐀-䶿一-鿿豈-﫿々〆ヶ]/;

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

/** Character offsets of a word inside the line (first occurrence). */
export function locate(jp: string, surface: string): { charStart: number; charEnd: number } | null {
  const chars = Array.from(jp), target = Array.from(surface);
  for (let i = 0; i + target.length <= chars.length; i++) {
    if (target.every((ch, j) => chars[i + j] === ch)) return { charStart: i, charEnd: i + target.length };
  }
  return null;
}
