/**
 * Kana typing without a Japanese keyboard: the 12-key (flick) layout of the
 * on-screen keyboard, the 小゛゜ modifier, hiragana ⇄ katakana, and a small
 * romaji → kana converter for physical keyboards ("taberu" → たべる).
 *
 * Pure functions only; the React state lives in hooks/useKanaComposer.ts.
 * Mirrored in apps/expo-preview/src/lib/kana-input.ts — change both together.
 */

export type FlickDir = 'center' | 'left' | 'up' | 'right' | 'down';
export const FLICK_DIRS: FlickDir[] = ['center', 'left', 'up', 'right', 'down'];

export interface KanaKey {
  id: string;
  /** Characters per flick direction: center, left, up, right, down (null = none). */
  flick: [string, string | null, string | null, string | null, string | null];
  /** What repeated taps cycle through. */
  cycle: string[];
}

const rowKey = (id: string, chars: string): KanaKey => {
  const c = Array.from(chars);
  return { id, flick: [c[0], c[1], c[2], c[3], c[4]], cycle: c };
};

/** The 3 × 4 kana block, row by row (小 and the punctuation key sit in the last row). */
export const KANA_KEYS: Record<string, KanaKey> = {
  a: rowKey('a', 'あいうえお'),
  ka: rowKey('ka', 'かきくけこ'),
  sa: rowKey('sa', 'さしすせそ'),
  ta: rowKey('ta', 'たちつてと'),
  na: rowKey('na', 'なにぬねの'),
  ha: rowKey('ha', 'はひふへほ'),
  ma: rowKey('ma', 'まみむめも'),
  ya: { id: 'ya', flick: ['や', null, 'ゆ', null, 'よ'], cycle: ['や', 'ゆ', 'よ'] },
  ra: rowKey('ra', 'らりるれろ'),
  wa: { id: 'wa', flick: ['わ', 'を', 'ん', 'ー', null], cycle: ['わ', 'を', 'ん', 'ー'] },
  punct: { id: 'punct', flick: ['、', '。', '？', '！', null], cycle: ['、', '。', '？', '！'] },
};

// ─── Hiragana ⇄ katakana ─────────────────────────────────────────────────────

/** Hiragana (ぁ–ゖ) → katakana; everything else is left alone. */
export const toKatakana = (s: string) =>
  s.replace(/[ぁ-ゖ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60));

export const toHiragana = (s: string) =>
  s.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));

export type KanaScript = 'hira' | 'kata';
export const inScript = (s: string, script: KanaScript) => (script === 'kata' ? toKatakana(s) : s);

// ─── 小゛゜: small kana, dakuten, handakuten ─────────────────────────────────

const MODIFIER_CYCLES = [
  'あぁ', 'いぃ', 'うぅゔ', 'えぇ', 'おぉ',
  'かが', 'きぎ', 'くぐ', 'けげ', 'こご',
  'さざ', 'しじ', 'すず', 'せぜ', 'そぞ',
  'ただ', 'ちぢ', 'つっづ', 'てで', 'とど',
  'はばぱ', 'ひびぴ', 'ふぶぷ', 'へべぺ', 'ほぼぽ',
  'やゃ', 'ゆゅ', 'よょ', 'わゎ',
];
const MODIFIER_NEXT = new Map<string, string>();
for (const cycle of MODIFIER_CYCLES) {
  const c = Array.from(cycle);
  c.forEach((ch, i) => MODIFIER_NEXT.set(ch, c[(i + 1) % c.length]));
}

/** か → が → か, は → ば → ぱ → は, つ → っ → づ → つ … in either script; null if the kana has no variant. */
export function modifyKana(ch: string): string | null {
  const isKata = /[ァ-ヶ]/.test(ch);
  const next = MODIFIER_NEXT.get(isKata ? toHiragana(ch) : ch);
  if (!next) return null;
  return isKata ? toKatakana(next) : next;
}

// ─── Romaji → hiragana ───────────────────────────────────────────────────────

const ROMAJI: Record<string, string> = {
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  sa: 'さ', si: 'し', shi: 'し', su: 'す', se: 'せ', so: 'そ',
  za: 'ざ', zi: 'じ', ji: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  ta: 'た', ti: 'ち', chi: 'ち', tu: 'つ', tsu: 'つ', te: 'て', to: 'と',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', hu: 'ふ', fu: 'ふ', he: 'へ', ho: 'ほ',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  la: 'ら', li: 'り', lu: 'る', le: 'れ', lo: 'ろ',
  wa: 'わ', wi: 'うぃ', we: 'うぇ', wo: 'を',
  nn: 'ん', "n'": 'ん', xn: 'ん',
  fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ',
  va: 'ゔぁ', vi: 'ゔぃ', vu: 'ゔ', ve: 'ゔぇ', vo: 'ゔぉ',
  je: 'じぇ', she: 'しぇ', che: 'ちぇ', ti_: 'てぃ', thi: 'てぃ', dhi: 'でぃ', twu: 'とぅ',
  xa: 'ぁ', xi: 'ぃ', xu: 'ぅ', xe: 'ぇ', xo: 'ぉ',
  xya: 'ゃ', xyu: 'ゅ', xyo: 'ょ', xtu: 'っ', xtsu: 'っ', xwa: 'ゎ',
  '-': 'ー', ',': '、', '.': '。', '?': '？', '!': '！', '[': '「', ']': '」',
};
// きゃ-style combinations.
for (const [head, kana] of Object.entries({
  ky: 'き', gy: 'ぎ', sy: 'し', sh: 'し', zy: 'じ', jy: 'じ', j: 'じ', ty: 'ち', ch: 'ち', cy: 'ち',
  dy: 'ぢ', ny: 'に', hy: 'ひ', by: 'び', py: 'ぴ', my: 'み', ry: 'り', ly: 'り',
})) {
  ROMAJI[`${head}a`] = `${kana}ゃ`;
  ROMAJI[`${head}u`] = `${kana}ゅ`;
  ROMAJI[`${head}o`] = `${kana}ょ`;
}
delete ROMAJI.ti_;

const PREFIXES = new Set<string>();
for (const key of Object.keys(ROMAJI)) for (let i = 1; i < key.length; i++) PREFIXES.add(key.slice(0, i));

const VOWEL_OR_Y = /[aiueoy]/;
const CONSONANT = /[bcdfghjklmpqrstvwxz]/;

/** Characters the romaji converter consumes when typed on a physical keyboard. */
export const isRomajiChar = (ch: string) => /^[a-z'\-,.?!\[\]]$/i.test(ch);

/**
 * Converts as much of `buffer` as is unambiguous. `rest` is the tail that could
 * still become something else ("k", "ky", "n"), kept as the pending part.
 */
export function romajiToKana(buffer: string): { out: string; rest: string } {
  let s = buffer.toLowerCase();
  let out = '';
  while (s.length) {
    // ん before a consonant: "kanji" → かんじ (but "nya" stays に + ゃ).
    if (s[0] === 'n' && s.length > 1 && s[1] !== 'n' && s[1] !== "'" && !VOWEL_OR_Y.test(s[1])) {
      out += 'ん'; s = s.slice(1); continue;
    }
    // "nn": ん, but "konnichiwa" keeps its に (ん + に), as Japanese IMEs do.
    if (s.startsWith('nn')) {
      if (s.length === 2) break;
      out += 'ん'; s = s.slice(VOWEL_OR_Y.test(s[2]) ? 1 : 2); continue;
    }
    // Double consonant → っ: "kitte" → きって.
    if (s.length > 1 && s[0] === s[1] && s[0] !== 'n' && CONSONANT.test(s[0])) {
      out += 'っ'; s = s.slice(1); continue;
    }
    let matched = false;
    for (let len = Math.min(4, s.length); len > 0; len--) {
      const part = s.slice(0, len);
      if (ROMAJI[part]) { out += ROMAJI[part]; s = s.slice(len); matched = true; break; }
    }
    if (matched) continue;
    if (PREFIXES.has(s)) break; // still being typed
    out += s[0]; s = s.slice(1); // not romaji: keep as typed
  }
  return { out, rest: s };
}

/** Ends a romaji buffer: a lone trailing "n" is ん, anything else stays as typed. */
export const flushRomaji = (rest: string) => (rest === 'n' || rest === 'nn' ? 'ん' : rest);
