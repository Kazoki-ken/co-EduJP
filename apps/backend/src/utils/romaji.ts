/**
 * Romaji → kana, so a learner without a Japanese keyboard can search the
 * dictionary by typing "taberu" or "mizu".
 *
 * Hepburn spellings and the usual keyboard spellings (si, ti, tu, hu, zi) are
 * both accepted. The result is null when the text is not romaji at all — an
 * Uzbek search word like "kitob" ends in a lone "b" and is left to the
 * meaning search alone.
 */

const SYLLABLES: Record<string, string> = {
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  sa: 'さ', shi: 'し', si: 'し', su: 'す', se: 'せ', so: 'そ',
  za: 'ざ', ji: 'じ', zi: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  ta: 'た', chi: 'ち', ti: 'ち', tsu: 'つ', tu: 'つ', te: 'て', to: 'と',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', fu: 'ふ', hu: 'ふ', he: 'へ', ho: 'ほ',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  wa: 'わ', wo: 'を',
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ', gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ', she: 'しぇ', sya: 'しゃ', syu: 'しゅ', syo: 'しょ',
  ja: 'じゃ', ju: 'じゅ', jo: 'じょ', je: 'じぇ', jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ', zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ',
  cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ', che: 'ちぇ', tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ', hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ',
  bya: 'びゃ', byu: 'びゅ', byo: 'びょ', pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
  mya: 'みゃ', myu: 'みゅ', myo: 'みょ', rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
  fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ', va: 'ゔぁ', vi: 'ゔぃ', vu: 'ゔ', ve: 'ゔぇ', vo: 'ゔぉ',
  '-': 'ー',
};

const VOWELS = new Set(['a', 'i', 'u', 'e', 'o']);

/** Converts romaji to hiragana, or returns null if `input` is not romaji. */
export function romajiToHiragana(input: string): string | null {
  const text = input.trim().toLowerCase().replace(/\s+/g, '').replace(/’/g, "'");
  if (!text || !/^[a-z'-]+$/.test(text) || !/[aiueo]/.test(text)) return null;

  let out = '';
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const next = text[i + 1];

    if (c === "'") { i += 1; continue; }

    // Syllabic n: "nn", "n'", or n not followed by a vowel or y. Before a
    // vowel, Hepburn "nn" is ん + a na-row syllable: konnichiwa → こんにちわ.
    if (c === 'n') {
      if (next === 'n') {
        const after = text[i + 2];
        out += 'ん';
        i += after && (VOWELS.has(after) || after === 'y') ? 1 : 2;
        continue;
      }
      if (next === "'") { out += 'ん'; i += 2; continue; }
      if (next === undefined || (!VOWELS.has(next) && next !== 'y')) { out += 'ん'; i += 1; continue; }
    }
    // Hepburn writes ん before b/m/p as m: shimbun, sampo.
    if (c === 'm' && next && 'bmp'.includes(next) && !(next === 'm' && VOWELS.has(text[i + 2] ?? ''))) {
      out += 'ん'; i += 1; continue;
    }
    // Doubled consonant → small tsu (kk, tt, ss, tch, pp).
    if (next && c === next && !VOWELS.has(c) && c !== 'n' && c !== '-') { out += 'っ'; i += 1; continue; }
    if (c === 't' && next === 'c' && text[i + 2] === 'h') { out += 'っ'; i += 1; continue; }

    const three = text.slice(i, i + 3);
    const two = text.slice(i, i + 2);
    const match = SYLLABLES[three] ? three : SYLLABLES[two] ? two : SYLLABLES[c] ? c : null;
    if (!match) return null;
    out += SYLLABLES[match];
    i += match.length;
  }
  return out;
}

/** Hiragana → katakana (same sounds, other script). */
export const toKatakana = (hiragana: string): string =>
  hiragana.replace(/[ぁ-ゖ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60));

/**
 * Katakana as loanwords are usually written: a repeated vowel becomes the
 * long mark, so "koohii" also finds コーヒー.
 */
export function toLoanwordKatakana(romaji: string): string | null {
  const longMarked = romaji.trim().toLowerCase().replace(/([aiueo])\1/g, '$1-');
  const kana = romajiToHiragana(longMarked);
  return kana ? toKatakana(kana) : null;
}

/** Every kana spelling worth searching for a romaji query (none for non-romaji). */
export function romajiSearchVariants(input: string): string[] {
  const hiragana = romajiToHiragana(input);
  if (!hiragana) return [];
  const variants = new Set([hiragana, toKatakana(hiragana)]);
  const loan = toLoanwordKatakana(input);
  if (loan) variants.add(loan);
  return [...variants];
}
