/**
 * Inline furigana, the way the editor and the video package write it: the
 * reading in [brackets] right after the kanji it belongs to — 来[き]ました,
 * 少々[しょうしょう]. Same rules as the admin editor (frontend lib/shortsAdmin.ts).
 */

export type FuriganaSegment = { text: string; reading?: string };

const KANJI = /[㐀-䶿一-鿿豈-﫿々〆ヶ]/;

/** Inline notation → plain text + furigana segments (null when there is no reading). */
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
  if (!segments.some(s => s.reading)) return { jp, furigana: null };
  const merged: FuriganaSegment[] = [];
  for (const s of segments) {
    const last = merged[merged.length - 1];
    if (last && !last.reading && !s.reading) last.text += s.text; else merged.push({ ...s });
  }
  return { jp, furigana: merged };
}

/** The whole line in kana: kanji runs replaced by their readings; '' if a kanji has none. */
export function kanaFromMarked(marked: string): string {
  const { furigana, jp } = parseMarked(marked);
  const text = furigana ? furigana.map(s => s.reading ?? s.text).join('') : jp;
  return KANJI.test(text) ? '' : text;
}

/** Kanji still without a reading, for the error message. */
export function kanjiWithoutReading(marked: string): string[] {
  const { furigana, jp } = parseMarked(marked);
  const bare = furigana ? furigana.filter(s => !s.reading).map(s => s.text).join('') : jp;
  return [...new Set([...bare].filter(ch => KANJI.test(ch)))];
}
