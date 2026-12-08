/**
 * Turns the kanji prototype's browser globals (data.js, levels.js, strokes.js)
 * into rows for the Kanji tables. Kept free of I/O so it can be tested; the
 * file reading lives in prisma/kanji/build-data.ts.
 */

export interface ProtoKanji {
  on?: string; kun?: string; ro?: string; uz?: string; note?: string;
  parts?: (string | [string, string])[];
  ex?: [string, string, string, string][];
}
export interface ProtoCategory { id: string; name: string; icon: string; kanji: string }
export interface ProtoLevel { id: string; name: string; categories: ProtoCategory[] }
export interface ProtoStrokes { strokes: string[]; nums: { x: number; y: number; n: number }[]; comps?: [string, string, number[]][] }
export interface ProtoGlobals {
  LEVELS: ProtoLevel[];
  KANJI: Record<string, ProtoKanji>;
  PARTS: Record<string, string>;
  GEN?: { kanji: Record<string, ProtoKanji>; levels: Record<string, ProtoCategory[]> };
  STROKES: Record<string, ProtoStrokes>;
}

export interface KanjiPart { char: string; meaning: string; target: string | null }
export interface KanjiExample { word: string; kana: string; romaji: string; meaning: string }
export interface KanjiCategoryRow { id: string; level: string; slug: string; name: string; icon: string; order: number }
export interface KanjiRow {
  char: string; level: string; categoryId: string; order: number;
  meaning: string; onyomi: string; kunyomi: string; romaji: string; strokeCount: number; note: string | null;
  parts: KanjiPart[]; examples: KanjiExample[];
  strokes: { paths: string[]; nums: { x: number; y: number; n: number }[]; comps: [string, string, number[]][] };
}

/** Shortened radical shapes → the kanji they come from (from the prototype's app.js). */
export const VARIANT: Record<string, string> = {
  '亻': '人', '⺅': '人', '𠆢': '人', '氵': '水', '⺡': '水', '扌': '手', '⺘': '手', '忄': '心', '⺖': '心',
  '灬': '火', '⺣': '火', '刂': '刀', '⺉': '刀', '礻': '示', '⺭': '示', '衤': '衣', '⻂': '衣', '犭': '犬',
  '⺨': '犬', '飠': '食', '⻞': '食', '糹': '糸', '⺯': '糸', '訁': '言', '⻈': '言', '釒': '金', '⻐': '金',
  '⺼': '肉', '牜': '牛', '⺧': '牛', '𧾷': '足', '⻊': '足', '耂': '老', '⺹': '老', '⻏': '邑', '⺮': '竹',
  '⻗': '雨', '⺗': '心', '氺': '水', '⺶': '羊', '⺷': '羊', '⺩': '玉', '⺝': '月', '⻑': '長', '⻨': '麦', '⻩': '黄',
  '⻭': '歯', '⻤': '鬼', '⻲': '亀', '⻯': '竜', '⻘': '青', '⻝': '食', '⺪': '疋', '⺻': '聿',
};

const LEVEL_NAME = (id: string) => id.toUpperCase();

/** The prototype types a plain ' — the apps write o‘/g‘ with ‘ and every other apostrophe (ma’no) with ’. */
export function uzQuotes(s: string): string {
  return s.replace(/([oOgG])['‘’`ʻ]/g, '$1‘').replace(/(\p{L})['`ʼ](?=\p{L})/gu, '$1’');
}

export function buildKanjiData(g: ProtoGlobals): { categories: KanjiCategoryRow[]; kanji: KanjiRow[] } {
  const KANJI: Record<string, ProtoKanji> = { ...g.KANJI };
  for (const [k, v] of Object.entries(g.GEN?.kanji ?? {})) KANJI[k] = { ...(KANJI[k] ?? {}), ...v };

  // Same merge as app.js: generated categories join the hand-written ones of the level.
  const levels = g.LEVELS.map((lvl) => {
    const categories = lvl.categories.map((c) => ({ ...c }));
    for (const c of g.GEN?.levels[lvl.id] ?? []) {
      const same = categories.find((x) => x.id === c.id);
      if (same) { for (const k of c.kanji) if (!same.kanji.includes(k)) same.kanji += k; }
      else categories.push({ ...c });
    }
    return { ...lvl, categories };
  });

  // A kanji belongs to the first category that lists it.
  const loc = new Map<string, { level: string; categoryId: string; order: number }>();
  const categories: KanjiCategoryRow[] = [];
  for (const lvl of levels) {
    lvl.categories.forEach((c, i) => {
      const id = `${lvl.id}-${c.id}`;
      categories.push({ id, level: LEVEL_NAME(lvl.id), slug: c.id, name: uzQuotes(c.name), icon: c.icon, order: i });
      let order = 0;
      for (const k of c.kanji) if (!loc.has(k)) loc.set(k, { level: LEVEL_NAME(lvl.id), categoryId: id, order: order++ });
    });
  }

  const origOf = (k: string, c: string) => (g.STROKES[k]?.comps ?? []).find((x) => x[0] === c)?.[1] ?? '';
  const partTarget = (c: string, orig: string) => {
    const v = VARIANT[c] && loc.has(VARIANT[c]) ? VARIANT[c] : null;
    if (orig) return loc.has(orig) ? orig : v;
    return loc.has(c) ? c : v;
  };
  const resolvePart = (k: string, p: string | [string, string]): KanjiPart => {
    if (Array.isArray(p)) {
      const target = partTarget(p[0], '');
      return { char: p[0], meaning: uzQuotes(p[1] ?? ''), target: target && target !== k ? target : null };
    }
    const o = origOf(k, p);
    const own = KANJI[p]?.uz ?? '';
    const meaning = o
      ? (own ? `${KANJI[o]?.uz || g.PARTS[o] || '?'} (${p} shaklida)` : g.PARTS[p] || KANJI[o]?.uz || '')
      : own || g.PARTS[p] || '';
    const target = partTarget(p, o);
    return { char: p, meaning: uzQuotes(meaning), target: target && target !== k ? target : null };
  };

  const kanji: KanjiRow[] = [];
  for (const [k, place] of loc) {
    const d = KANJI[k];
    const s = g.STROKES[k];
    if (!d || !d.uz || !s?.strokes?.length) continue;
    kanji.push({
      char: k, level: place.level, categoryId: place.categoryId, order: place.order,
      meaning: uzQuotes(d.uz), onyomi: d.on ?? '', kunyomi: d.kun ?? '', romaji: d.ro ?? '',
      strokeCount: s.strokes.length, note: d.note?.trim() ? uzQuotes(d.note.trim()) : null,
      parts: (d.parts ?? []).map((p) => resolvePart(k, p)),
      examples: (d.ex ?? []).map(([word, kana, romaji, meaning]) => ({ word, kana, romaji, meaning: uzQuotes(meaning) })),
      strokes: { paths: s.strokes, nums: s.nums ?? [], comps: s.comps ?? [] },
    });
  }
  return { categories, kanji };
}
