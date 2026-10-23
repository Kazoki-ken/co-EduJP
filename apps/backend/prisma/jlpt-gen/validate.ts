/**
 * Structural checks, run before anything is shown to a second model.
 *
 * These catch the failures that are cheap to catch: an answer index pointing
 * past the end of the list, a reading question whose options contain kanji, a
 * star question missing its star, a cloze passage that lost a blank. Whether
 * the answer is actually *right* is a different question, and is asked in
 * verify.ts.
 */
import { JlptQuestionType } from '@prisma/client';
import { Group, Q, offLevelKanji, isKanaOnly, looksUzbek } from './lib';

export type Issue = { question: number; message: string };

const dup = (xs: string[]) => new Set(xs.map((x) => x.trim())).size !== xs.length;

/** Particles never take a space before them on a printed paper. */
const PARTICLES = new Set('はがをにでへとのもやか'.split(''));

/** Checks every question shares, whatever the もんだい. */
const checkCommon = (q: Q, i: number, out: Issue[]) => {
  const at = (m: string) => out.push({ question: i + 1, message: m });

  if (!q.stem?.trim()) at('savol matni boʻsh');
  if (!Array.isArray(q.choices) || q.choices.length !== 4) {
    at(`4 ta variant kerak, ${q.choices?.length ?? 0} ta keldi`);
    return; // Everything below assumes four options.
  }
  if (q.choices.some((c) => !c?.trim())) at('boʻsh variant bor');
  if (dup(q.choices)) at('variantlar takrorlangan');
  if (!Number.isInteger(q.answer) || q.answer < 1 || q.answer > 4) {
    at(`javob raqami notoʻgʻri: ${q.answer}`);
  }
  if (!looksUzbek(q.why ?? '')) at('oʻzbekcha izoh yoʻq yoki juda qisqa');

  // A stem that quietly reaches for N3 kanji is the main drift signal.
  const off = offLevelKanji(q.stem);
  if (off.length) at(`N5 dan tashqari kanji: ${off.join('')}`);

  // Under pressure the model sometimes types a reading half in kana and half in
  // the Latin or Cyrillic alphabet — «なnaげつ», «яっつ». Options are pure
  // Japanese; stems may carry an A / B speaker label, so only Cyrillic is
  // ruled out there.
  // A lone capital is a label — 「Aの クラス」 on an information-search paper, or
  // an A / B speaker tag — so what is ruled out is lowercase Latin and any run
  // of two or more Latin letters, which is what a leaked romaji reading looks
  // like. Cyrillic has no business anywhere.
  const foreign = (s: string) => /[Ѐ-ӿ]/.test(s) || /[a-z]/.test(s) || /[A-Za-z]{2,}/.test(s);
  if (/[Ѐ-ӿ]/.test(q.stem)) at('savol matnida kirill harflari bor');
  q.choices.forEach((c, n) => {
    if (foreign(c)) at(`${n + 1}-variantda yapon boʻlmagan harf: «${c}»`);
  });

  // Exam papers space between phrases but keep a particle welded to the word
  // it follows — 「朝の おちゃ」, never 「朝 の おちゃ」.
  const loose = q.stem.match(/[\s　]([はがをにでへとのも])[\s　]/);
  if (loose) at(`zarracha «${loose[1]}» oldida ortiqcha boʻsh joy`);
};

/** Options must be readings — kana, and never the kanji being asked about. */
const checkKanjiReading = (q: Q, i: number, out: Issue[]) => {
  const at = (m: string) => out.push({ question: i + 1, message: m });

  if (!q.focus?.trim()) return at('focus (chizilgan soʻz) yoʻq');
  if (!q.stem.includes(q.focus)) at(`focus «${q.focus}» gapda topilmadi`);
  if (!/[一-鿿]/.test(q.focus)) at('focus da kanji yoʻq');

  q.choices.forEach((c, n) => {
    if (!isKanaOnly(c)) at(`${n + 1}-variant kana emas: «${c}»`);
  });

  // 「パンを 食べます」 with focus 「食」 asks for half a word: the reading of
  // 食べます is たべます, and an option of just た is not something the paper
  // would ever print. The tell is a lone kanji immediately followed by an
  // inflected ending — 食+べます, 休+みます, 新+しい. A compound noun such as
  // 朝ごはん also trails hiragana but is not inflected, so it stays allowed.
  const after = q.stem.slice(q.stem.indexOf(q.focus) + q.focus.length);
  const inflected = /^[぀-ゟ]{0,2}(ます|ました|ません|ない|くて|かった|[いくな]$)/.test(after);
  if (/^[一-鿿]$/.test(q.focus) && inflected) {
    at(`focus «${q.focus}» okurigana bilan boʻlishi kerak — soʻz «${q.focus}${after.slice(0, 4)}»`);
  }
};

/** The reverse: the stem is kana, and exactly one option is the real spelling. */
const checkKanjiWriting = (q: Q, i: number, out: Issue[]) => {
  const at = (m: string) => out.push({ question: i + 1, message: m });

  if (!q.focus?.trim()) return at('focus (chizilgan soʻz) yoʻq');
  if (!q.stem.includes(q.focus)) at(`focus «${q.focus}» gapda topilmadi`);
  if (!isKanaOnly(q.focus)) at('focus kana boʻlishi kerak');

  // Distractors are deliberately wrong spellings, so only the key is held to
  // the N5 kanji list.
  const off = offLevelKanji(q.choices[q.answer - 1] ?? '');
  if (off.length) at(`toʻgʻri javobda N5 dan tashqari kanji: ${off.join('')}`);
};

/** Fill-in items need exactly one blank, and options short enough to be one. */
const checkFill = (q: Q, i: number, out: Issue[]) => {
  const at = (m: string) => out.push({ question: i + 1, message: m });

  const blanks = (q.stem.match(/（\s*）/g) ?? []).length;
  if (blanks !== 1) at(`gapda bitta （　） boʻlishi kerak, ${blanks} ta topildi`);
  if (q.choices.some((c) => c.length > 14)) at('variant juda uzun — bu boʻlim uchun soʻz kerak');
};

/** The star item: four fragments, four slots, one of them starred. */
const checkOrder = (q: Q, i: number, out: Issue[]) => {
  const at = (m: string) => out.push({ question: i + 1, message: m });

  if (!q.stem.includes('★')) return at('★ belgisi yoʻq');
  const slots = (q.stem.match(/＿＿/g) ?? []).length + (q.stem.match(/★/g) ?? []).length;
  if (slots !== 4) at(`4 ta boʻsh joy kerak, ${slots} ta topildi`);
  if (q.choices.some((c) => c.length > 12)) at('boʻlak juda uzun');
  if (!q.why.includes('To‘g‘ri gap:')) at('toʻgʻri gap izohda koʻrsatilmagan');
};

/** Reading items live or die on the passage, so it is checked here too. */
const checkPassage = (g: Group, min: number, out: Issue[], cloze = false) => {
  const at = (m: string) => out.push({ question: 0, message: m });

  const text = g.passage ?? '';
  if (text.length < min) at(`matn juda qisqa (${text.length} belgi, kamida ${min} kerak)`);

  const off = offLevelKanji(text);
  if (off.length) at(`matnda N5 dan tashqari kanji: ${off.join('')}`);

  // Each cloze question IS its blank — its stem is the marker. Reading the
  // markers off the questions rather than assuming 1…N means the check still
  // holds after the paper is renumbered to its real question numbers.
  if (cloze) {
    for (const q of g.questions) {
      const marker = q.stem.trim();
      const hits = (text.match(new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) ?? []).length;
      if (hits !== 1) at(`matnda ${marker} bir marta boʻlishi kerak, ${hits} marta topildi`);
    }
  }
};

/** Every issue found in one もんだい. An empty array means it may proceed. */
export const validateGroup = (g: Group): Issue[] => {
  const out: Issue[] = [];

  if (!g.questions?.length) {
    out.push({ question: 0, message: 'savol yoʻq' });
    return out;
  }

  // Fifteen papers on fifteen themes still tempt the model into asking the
  // same thing twice inside one もんだい — あけます next to しめます, おきます
  // twice. Cheaper to reject the group than to hand-edit it later.
  const seenStem = new Set<string>();
  const seenFocus = new Set<string>();
  g.questions.forEach((q, i) => {
    const stem = fingerprint(q);
    if (seenStem.has(stem)) out.push({ question: i + 1, message: 'savol shu もんだい ichida takrorlangan' });
    seenStem.add(stem);

    if (q.focus) {
      if (seenFocus.has(q.focus)) {
        out.push({ question: i + 1, message: `«${q.focus}» shu もんだい ichida ikki marta soʻralgan` });
      }
      seenFocus.add(q.focus);
    }
  });

  g.questions.forEach((q, i) => {
    checkCommon(q, i, out);
    if (!Array.isArray(q.choices) || q.choices.length !== 4) return;

    switch (g.type) {
      case JlptQuestionType.KANJI_READING:
        checkKanjiReading(q, i, out);
        break;
      case JlptQuestionType.KANJI_WRITING:
        checkKanjiWriting(q, i, out);
        break;
      case JlptQuestionType.CONTEXT_FILL:
      case JlptQuestionType.GRAMMAR_FILL:
        checkFill(q, i, out);
        break;
      case JlptQuestionType.SENTENCE_ORDER:
        checkOrder(q, i, out);
        break;
      default:
        break;
    }
  });

  switch (g.type) {
    case JlptQuestionType.CLOZE_PASSAGE:
      checkPassage(g, 100, out, true);
      break;
    case JlptQuestionType.READING_SHORT:
    case JlptQuestionType.INFO_SEARCH:
      checkPassage(g, 55, out);
      break;
    case JlptQuestionType.READING_MID:
      checkPassage(g, 150, out);
      break;
    default:
      break;
  }

  return out;
};

/**
 * Cross-paper duplicate check.
 *
 * Fifteen papers written one after another drift towards the same handful of
 * sentences, so a stem that already exists elsewhere is rejected even when it
 * is perfectly good Japanese.
 */
export const fingerprint = (q: Q) => q.stem.replace(/[\s　]/g, '');
