/**
 * How a reply is read by Supertonic: split into Japanese and Uzbek runs, each
 * run cut into short pieces (one synthesis each, so the first one plays while
 * the rest are still being made), Uzbek written the way the chosen voice can
 * read it, and expression tags (<laugh>…) kept only where they work.
 *
 * No React Native imports: tested in Node.
 */
import type { Language } from './engine';

/** Supertonic 3's expression tags. */
export const EXPRESSION_TAGS = ['laugh', 'breath', 'sigh', 'surprise', 'scream', 'throatclear', 'sad', 'angry', 'cough', 'yawn'] as const;
const TAG = /<([a-z]+)>/g;
/** Text for the screen and for other voices: no tags, no doubled spaces. */
export function stripTags(text: string) { return text.replace(TAG, ' ').replace(/\s{2,}/g, ' ').replace(/\s+([,.!?、。！？])/g, '$1').trim(); }

/** How Uzbek is read: by the Turkish voice (respelled), or by the Japanese voice as katakana or as written. */
export type UzbekMode = 'turkish' | 'katakana' | 'latin';
export type Piece = { text: string; lang: Language };

const JAPANESE = /[぀-ヿ㐀-䶿一-鿿ｦ-ﾟ]/;
const LATIN = /[A-Za-zÀ-ɏʻʼ‘’']/;

/** Applies `fn` to the words around the tags, leaving the tags as they are. */
const aroundTags = (fn: (s: string) => string) => (s: string) => s.split(/(<[a-z]+>)/).map(p => /^<[a-z]+>$/.test(p) ? p : fn(p)).join('');

/** Uzbek Latin spelled the way the Turkish voice pronounces it. */
export const uzbekForTurkish = aroundTags(s => s
  .replace(/[ʻʼ‘’`]/g, "'")
  .replace(/([oO])'/g, '$1').replace(/([gG])'/g, '$1')
  .replace(/sh/g, 'ş').replace(/Sh|SH/g, 'Ş').replace(/ch/g, 'ç').replace(/Ch|CH/g, 'Ç')
  .replace(/j/g, 'c').replace(/J/g, 'C').replace(/q/g, 'k').replace(/Q/g, 'K')
  .replace(/x/g, 'h').replace(/X/g, 'H').replace(/'/g, ''));

// Uzbek Latin → katakana, the way a Japanese speaker would write it down.
const ROW: Record<string, string[]> = { // a i u e o
  '': ['ア', 'イ', 'ウ', 'エ', 'オ'], b: ['バ', 'ビ', 'ブ', 'ベ', 'ボ'], d: ['ダ', 'ディ', 'ドゥ', 'デ', 'ド'],
  f: ['ファ', 'フィ', 'フ', 'フェ', 'フォ'], g: ['ガ', 'ギ', 'グ', 'ゲ', 'ゴ'], G: ['ガ', 'ギ', 'グ', 'ゲ', 'ゴ'],
  h: ['ハ', 'ヒ', 'フ', 'ヘ', 'ホ'], x: ['ハ', 'ヒ', 'フ', 'ヘ', 'ホ'], j: ['ジャ', 'ジ', 'ジュ', 'ジェ', 'ジョ'],
  k: ['カ', 'キ', 'ク', 'ケ', 'コ'], q: ['カ', 'キ', 'ク', 'ケ', 'コ'], l: ['ラ', 'リ', 'ル', 'レ', 'ロ'], r: ['ラ', 'リ', 'ル', 'レ', 'ロ'],
  m: ['マ', 'ミ', 'ム', 'メ', 'モ'], n: ['ナ', 'ニ', 'ヌ', 'ネ', 'ノ'], p: ['パ', 'ピ', 'プ', 'ペ', 'ポ'],
  s: ['サ', 'スィ', 'ス', 'セ', 'ソ'], S: ['シャ', 'シ', 'シュ', 'シェ', 'ショ'], C: ['チャ', 'チ', 'チュ', 'チェ', 'チョ'],
  t: ['タ', 'ティ', 'トゥ', 'テ', 'ト'], v: ['ヴァ', 'ヴィ', 'ヴ', 'ヴェ', 'ヴォ'], w: ['ワ', 'ウィ', 'ウ', 'ウェ', 'ウォ'], y: ['ヤ', 'イ', 'ユ', 'イェ', 'ヨ'],
  z: ['ザ', 'ズィ', 'ズ', 'ゼ', 'ゾ'], N: ['ンガ', 'ンギ', 'ング', 'ンゲ', 'ンゴ'],
};
const CODA: Record<string, string> = { b: 'ブ', d: 'ド', f: 'フ', g: 'グ', G: 'グ', h: 'フ', x: 'フ', j: 'ジ', k: 'ク', q: 'ク', l: 'ル', r: 'ル', m: 'ム', n: 'ン',
  p: 'プ', s: 'ス', S: 'シュ', C: 'チ', t: 'ト', v: 'ヴ', w: 'ウ', y: 'イ', z: 'ズ', N: 'ング', c: 'ク' };
const VOWEL: Record<string, number> = { a: 0, i: 1, u: 2, e: 3, o: 4, O: 4 };
const PUNCT: Record<string, string> = { '?': '？', '!': '！', '.': '。', ',': '、', ':': '、', ';': '、', '-': '' };
export const uzbekAsKatakana = aroundTags(part => part.split(/(\s+)/).map(word => {
  const w = word.toLowerCase().replace(/[ʻʼ‘’`]/g, "'")
    .replace(/o'/g, 'O').replace(/g'/g, 'G').replace(/sh/g, 'S').replace(/ch/g, 'C').replace(/ng(?![aeiouO])/g, 'N').replace(/'/g, '');
  let out = '';
  for (let i = 0; i < w.length; i++) {
    const c = w[i], next = w[i + 1];
    if (c in VOWEL) { out += ROW[''][VOWEL[c]]; continue; }
    if (c in ROW) {
      if (next in VOWEL) { out += ROW[c][VOWEL[next]]; i++; continue; }
      if (next === c && c !== 'n') { out += 'ッ'; continue; } // a doubled consonant
      out += CODA[c]; continue;
    }
    out += PUNCT[c] ?? CODA[c] ?? c;
  }
  return out;
}).join('').replace(/\s+/g, ' '));

/** Splits a reply into Japanese and Uzbek runs. Tags, spaces and punctuation stay with the run they are in. */
export function splitRuns(text: string): { lang: 'ja' | 'uz'; text: string }[] {
  const out: { lang: 'ja' | 'uz'; text: string }[] = [];
  let lang: 'ja' | 'uz' | null = null, run = '';
  const flush = () => { const t = run.trim(); if (lang && /[\p{L}\p{N}]/u.test(t.replace(TAG, ''))) out.push({ lang, text: t }); else if (t && out.length) out[out.length - 1].text += ` ${t}`; run = ''; };
  // Tags are taken whole, so their letters do not count as Uzbek.
  for (const token of text.match(/<[a-z]+>|[\s\S]/gu) ?? []) {
    const kind = token.length > 1 ? null : JAPANESE.test(token) ? 'ja' : LATIN.test(token) ? 'uz' : null;
    if (kind && lang && kind !== lang) {
      // Tags just before the switch open the next run ("…ね！ <sigh> Voy…").
      const lead = run.match(/(?:\s*<[a-z]+>)+\s*$/)?.[0] ?? '';
      run = run.slice(0, run.length - lead.length); flush(); run = lead.trimStart();
    }
    if (kind) lang = kind;
    run += token;
  }
  flush();
  return out.reduce<typeof out>((list, s) => {
    const last = list[list.length - 1];
    if (last?.lang === s.lang) last.text += ` ${s.text}`; else list.push({ ...s });
    return list;
  }, []);
}

/** Sentences of one run, merged so no piece is tiny; each piece is one synthesis. */
function sentences(text: string, max: number): string[] {
  const parts = text.match(/[^。！？!?.…]+[。！？!?.…」』]*\s*/g)?.map(s => s.trim()).filter(Boolean) ?? [text];
  const out: string[] = [];
  for (const part of parts) {
    const last = out[out.length - 1];
    const bare = (s: string) => s.replace(TAG, '').trim();
    if (last !== undefined && (bare(part).length < 8 || bare(last).length < 8) && last.length + part.length < max) out[out.length - 1] = `${last} ${part}`;
    else out.push(part);
  }
  return out;
}

export type ReadOptions = { uzbek: UzbekMode; /** Tags that work in Uzbek; the rest are dropped there. */ uzbekTags: readonly string[] };
/** The pieces to synthesize, in order. */
export function readingPieces(reply: string, options: ReadOptions): Piece[] {
  const known = new Set<string>(EXPRESSION_TAGS);
  const uzTags = new Set(options.uzbekTags.filter(t => known.has(t)));
  const pieces: Piece[] = [];
  for (const run of splitRuns(reply)) {
    let text = run.text.replace(TAG, (tag, name: string) => (run.lang === 'ja' ? known.has(name) : uzTags.has(name)) ? ` ${tag} ` : ' ').replace(/\s+/g, ' ').trim();
    let lang: Language = 'ja';
    if (run.lang === 'uz') {
      if (options.uzbek === 'turkish') { text = uzbekForTurkish(text); lang = 'tr'; }
      else if (options.uzbek === 'katakana') text = uzbekAsKatakana(text);
    }
    for (const piece of sentences(text, lang === 'ja' ? 110 : 260)) if (piece.replace(TAG, '').trim()) pieces.push({ text: piece, lang });
  }
  return pieces;
}
