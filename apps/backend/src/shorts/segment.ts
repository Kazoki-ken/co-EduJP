import { z } from 'zod';
import prisma from '../lib/prisma';

/**
 * «Avtomatik ajratish» in the video editor: a subtitle line split into the
 * pieces a learner can tap, each matched to an official dictionary card where
 * one fits. No morphological analyser: the longest dictionary spelling (or a
 * verb form the card lists: て, た, ない, ます) wins at each position, small
 * grammar words get a ready Uzbek note, and whatever is left is offered as an
 * unknown piece for the admin to link, add as a new word or explain.
 * It only suggests: nothing is written until the admin saves the video.
 */

/** Grammar words that are explained, not saved to a word list. */
export const GRAMMAR_NOTES: Record<string, string> = {
  'は': 'wa — mavzu belgisi: gap nima haqida ekanini ko‘rsatadi («…ga kelsak»). Yozilishi は, o‘qilishi «wa».',
  'が': 'ga — ega belgisi: ish-harakatni kim/nima qilayotganini ko‘rsatadi.',
  'を': 'o — to‘ldiruvchi belgisi: harakat nimaga qaratilganini ko‘rsatadi (…ni).',
  'に': 'ni — joy, vaqt yoki yo‘nalish: …ga, …da (soat 7 da, maktabga).',
  'で': 'de — harakat joyi yoki vosita: …da, …bilan (do‘konda, avtobusda).',
  'へ': 'e — yo‘nalish: …ga, …tomon. Yozilishi へ, o‘qilishi «e».',
  'の': 'no — qaratqich: …ning (私の — mening).',
  'も': 'mo — ham: …ham (私も — men ham).',
  'と': 'to — …bilan; yoki otlarni bog‘laydi: …va….',
  'か': 'ka — so‘roq belgisi: gapni savolga aylantiradi.',
  'ね': 'ne — tasdiq kutish: …-a?, shunday emasmi?',
  'よ': 'yo — ta’kid: suhbatdoshga yangi ma’lumot berish (…-da!).',
  'や': 'ya — sanash: …va… kabilar (to‘liq bo‘lmagan ro‘yxat).',
  'から': 'kara — …dan (boshlanish) yoki …gani uchun (sabab).',
  'まで': 'made — …gacha.',
  'より': 'yori — …dan ko‘ra (taqqoslash).',
  'です': 'desu — muloyim «…dir»: gapni hurmat bilan tugatadi.',
  'でした': 'deshita — です ning o‘tgan zamoni: «…edi».',
  'だ': 'da — です ning oddiy (norasmiy) shakli: «…dir».',
  'ます': 'masu — fe’lning muloyim shakli qo‘shimchasi.',
  'ました': 'mashita — muloyim o‘tgan zamon: «…di».',
  'ません': 'masen — muloyim inkor: «…maydi».',
  'ください': 'kudasai — «…ing, iltimos»: muloyim iltimos.',
  'けど': 'kedo — «lekin», «…-u»: yumshoq qarama-qarshilik.',
  'でも': 'demo — «lekin», «ammo» (gap boshida).',
  'ので': 'node — «…gani uchun»: sabab, muloyim.',
  'でしょう': 'deshō — «…bo‘lsa kerak» yoki «…-a?»: taxmin, tasdiq kutish.',
  'ましょう': 'mashō — «…aylik!»: taklif.',
  'ませんか': 'masen ka — «…maysizmi?»: muloyim taklif.',
  'たい': 'tai — «…gim keladi»: istak (食べたい — yegim keladi).',
  'って': 'tte — «…deb»: so‘zlashuvda gapni keltirish.',
};

/** Endings that join an unknown verb stem instead of standing alone. */
const VERB_ENDINGS = new Set(['ます', 'ました', 'ません']);

export type DictEntry = { id: string; japaneseWord: string; hiragana: string | null; meaning: string; teForm?: string | null; taForm?: string | null; naiForm?: string | null; masuForm?: string | null };
export type Piece = {
  surface: string; charStart: number; charEnd: number;
  /** word: a dictionary card · note: a grammar word with a ready note · unknown: for the admin */
  kind: 'word' | 'note' | 'unknown';
  wordId?: string; label?: string; formNote?: string; note?: string;
  /** Matched by reading only (はい could be 灰): the admin should check it. */
  guess?: boolean;
};

type Hit = { entry: DictEntry; formNote?: string; byReading?: boolean };
export type DictIndex = { spelling: Map<string, Hit>; reading: Map<string, Hit>; longest: number };

const PUNCT = /[\s、。，．,.!！?？「」『』（）()・…~〜～"'“”‘’\-–—]/;
const SPECIAL = /[～〜~]/g;

/**
 * 暇[な] → 暇, 暇な · ～から → から · [～を]ください → ください (a particle in
 * front stays its own piece) · plain spellings as they are.
 */
export function spellings(word: string): string[] {
  const bare = word.replace(SPECIAL, '').trim();
  const out = new Set<string>();
  const withoutOptional = bare.replace(/\[[^\]]*\]/g, '');
  const withOptional = bare.startsWith('[') ? '' : bare.replace(/[[\]]/g, '');
  for (const s of [withoutOptional, withOptional]) if (s && !/[[\]（）()/、,]/.test(s)) out.add(s);
  return [...out];
}

/** Builds the lookup once per dictionary load. */
export function buildIndex(words: DictEntry[]): DictIndex {
  const spelling = new Map<string, Hit>();
  const reading = new Map<string, Hit>();
  const put = (map: Map<string, Hit>, key: string | null | undefined, hit: Hit) => {
    const k = key?.trim();
    if (k && !map.has(k)) map.set(k, hit);
  };
  // Base spellings first, so a card's own spelling beats another card's verb form.
  for (const entry of words) for (const s of spellings(entry.japaneseWord)) put(spelling, s, { entry });
  for (const entry of words) {
    put(spelling, entry.teForm, { entry, formNote: 'て-shakl' });
    put(spelling, entry.taForm, { entry, formNote: 'た-shakl (o‘tgan zamon)' });
    put(spelling, entry.naiForm, { entry, formNote: 'ない-shakl (inkor)' });
    put(spelling, entry.masuForm, { entry, formNote: 'ます-shakl (muloyim)' });
    const stem = entry.masuForm?.trim().endsWith('ます') ? entry.masuForm.trim().slice(0, -2) : null;
    if (stem) {
      put(spelling, `${stem}ました`, { entry, formNote: 'ました (muloyim o‘tgan zamon)' });
      put(spelling, `${stem}ません`, { entry, formNote: 'ません (muloyim inkor)' });
      put(spelling, `${stem}たい`, { entry, formNote: 'たい (istak: …gim keladi)' });
    }
    // Readings only for words written with kanji, and never one or two kana: わた would be 綿.
    if (entry.hiragana && entry.hiragana !== entry.japaneseWord) {
      for (const r of spellings(entry.hiragana)) if ([...r].length >= 3) put(reading, r, { entry, byReading: true });
    }
  }
  let longest = 1;
  for (const k of [...spelling.keys(), ...reading.keys()]) longest = Math.max(longest, [...k].length);
  return { spelling, reading, longest: Math.min(longest, 16) };
}

function script(ch: string): string {
  if (/[ァ-ヺー]/.test(ch)) return 'kata';
  if (/[ぁ-ゖ]/.test(ch)) return 'hira';
  if (/[㐀-䶿一-鿿々〆ヶ]/.test(ch)) return 'kanji';
  return 'other';
}

/** Splits a line into pieces; punctuation is never a piece. */
export function segmentLine(jp: string, index: DictIndex): Piece[] {
  const chars = [...jp];
  const pieces: Piece[] = [];
  let unknownStart = -1;
  const flushUnknown = (end: number) => {
    if (unknownStart < 0) return;
    // Split where the script changes: 名前 | サイド stay whole, one piece each.
    let start = unknownStart;
    while (start < end) {
      let stop = start + 1;
      const kind = script(chars[start]);
      while (stop < end && script(chars[stop]) === kind) stop++;
      pieces.push({ surface: chars.slice(start, stop).join(''), charStart: start, charEnd: stop, kind: 'unknown' });
      start = stop;
    }
    unknownStart = -1;
  };
  let i = 0;
  while (i < chars.length) {
    if (PUNCT.test(chars[i])) { flushUnknown(i); i++; continue; }
    let found: Piece | null = null;
    let guess: Piece | null = null;
    for (let len = Math.min(index.longest, chars.length - i); len >= 1 && !found; len--) {
      const slice = chars.slice(i, i + len);
      if (slice.some(ch => PUNCT.test(ch))) continue;
      const text = slice.join('');
      const hit = index.spelling.get(text);
      const note = GRAMMAR_NOTES[text];
      // ます after an unknown stem belongs to that verb: いります stays one piece.
      if (note && VERB_ENDINGS.has(text) && unknownStart >= 0 && !hit) continue;
      // A one-kana grammar word beats a one-kana card (は is a particle, not 歯).
      if (note && (!hit || len === 1)) found = { surface: text, charStart: i, charEnd: i + len, kind: 'note', note };
      else if (hit) found = piece(text, i, len, hit);
      else if (!guess && index.reading.has(text)) guess = piece(text, i, len, index.reading.get(text)!);
    }
    // A reading-only match (はいります as 入ります) never beats a spelled word
    // or a grammar word starting at the same place: 袋|は|いります.
    if (!found && guess && !GRAMMAR_NOTES[chars[i]]) found = guess;
    if (found) { flushUnknown(i); pieces.push(found); i = found.charEnd; }
    else { if (unknownStart < 0) unknownStart = i; i++; }
  }
  flushUnknown(chars.length);
  return pieces;
}

function piece(text: string, at: number, len: number, hit: Hit): Piece {
  const w = hit.entry;
  return {
    surface: text, charStart: at, charEnd: at + len, kind: 'word', wordId: w.id,
    label: `${w.japaneseWord}${w.hiragana && w.hiragana !== w.japaneseWord ? ` (${w.hiragana})` : ''} — ${w.meaning}`,
    ...(hit.formNote && { formNote: hit.formNote }),
    ...(hit.byReading && { guess: true }),
  };
}

// ── Dictionary, loaded once and kept for a few minutes ─────────────────────

let cached: { at: number; entries: DictEntry[]; index: DictIndex } | null = null;
const TTL = 5 * 60 * 1000;

/** Called when the dictionary changes (a candidate approved). */
export function forgetDictionary() { cached = null; }

/** Every official card (oldest first) and the lookup built from them; shared with the package import. */
export async function dictionary(): Promise<{ entries: DictEntry[]; index: DictIndex }> {
  if (cached && Date.now() - cached.at < TTL) return cached;
  const entries = await prisma.word.findMany({
    where: { isUserCreated: false },
    select: { id: true, japaneseWord: true, hiragana: true, meaning: true, teForm: true, taForm: true, naiForm: true, masuForm: true },
    orderBy: { createdAt: 'asc' },
  });
  cached = { at: Date.now(), entries, index: buildIndex(entries) };
  return cached;
}

export const segmentSchema = z.object({ jp: z.string().trim().min(1).max(300) });

export async function segment(input: z.infer<typeof segmentSchema>) {
  return { pieces: segmentLine(input.jp, (await dictionary()).index) };
}
