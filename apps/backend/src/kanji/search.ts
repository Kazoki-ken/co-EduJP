/**
 * Kanji search, ported from the prototype: a kanji typed in the query wins,
 * kana matches readings, anything else matches romaji or the Uzbek meaning.
 */

export interface SearchableKanji { char: string; meaning: string; romaji: string; onyomi: string; kunyomi: string; rank: number }

const norm = (s: string) => s.toLowerCase().replace(/[ʻʼ‘’`´]/g, "'").replace(/ー/g, '').normalize('NFKC');
export const toHiragana = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** Readings as plain hiragana: "やす(む)・やす(まる)" → ["やすむ", "やすまる"]. */
export function readingsOf(k: Pick<SearchableKanji, 'onyomi' | 'kunyomi'>): string[] {
  // "—" marks a kanji with no on or no kun reading; it is not a reading.
  const parts = [k.onyomi, k.kunyomi].filter((r) => r && !/^[—–\-\s]+$/.test(r));
  return toHiragana(parts.join('・')).replace(/[()（）\-.—–]/g, '').split(/[・、,\s]+/).filter(Boolean);
}

export function searchKanji(raw: string, pool: SearchableKanji[], limit = 30): SearchableKanji[] {
  const q = norm(raw.trim());
  if (!q) return [];
  const byChar = new Map(pool.map((k) => [k.char, k]));
  const typed = [...new Set([...raw])].filter((c) => byChar.has(c));
  if (typed.length) return typed.map((c) => byChar.get(c)!).slice(0, limit);

  const kana = /[぀-ヿ]/.test(q) ? toHiragana(q) : null;
  const scored: [SearchableKanji, number][] = [];
  for (const k of pool) {
    let score = 0;
    if (kana) {
      const rd = readingsOf(k);
      if (rd.includes(kana)) score = 3; else if (rd.some((r) => r.startsWith(kana))) score = 2;
    } else {
      const uz = norm(k.meaning).split(/[;,]\s*/);
      const ro = norm(k.romaji).split(/\s*·\s*/);
      if (uz.includes(q) || ro.includes(q)) score = 3;
      else if (uz.some((w) => w.startsWith(q)) || ro.some((r) => r.startsWith(q))) score = 2;
      else if (q.length > 2 && norm(k.meaning).includes(q)) score = 1;
    }
    if (score) scored.push([k, score]);
  }
  return scored.sort((a, b) => b[1] - a[1] || a[0].rank - b[0].rank).slice(0, limit).map(([k]) => k);
}
