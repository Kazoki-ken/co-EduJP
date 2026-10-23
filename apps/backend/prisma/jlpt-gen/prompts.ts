/**
 * One prompt per もんだい type.
 *
 * Two rules shape all of them:
 *
 *  - The model is never asked which option is correct. It returns the correct
 *    answer and the distractors in separate fields, and this file shuffles
 *    them into a numbered list. A model that mislabels an index is a common
 *    failure; a model that cannot say which of its own fields is the answer is
 *    not.
 *  - Word order questions are built from the sentence, not guessed. The model
 *    gives the four fragments and the order they belong in, and the star
 *    answer is computed here.
 */
import { askJson, GEN_MODEL, Q, offLevelKanji, isKanaOnly, looksUzbek } from './lib';

// ─── Shuffling ────────────────────────────────────────────────────────────────

/**
 * Deterministic shuffle. A fixed seed means re-running the importer on the
 * same JSON puts the options in the same places, so a checked answer key stays
 * valid.
 */
const shuffle = <T>(items: T[], seed: number): T[] => {
  const out = [...items];
  let s = seed || 1;
  const rand = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/**
 * Turns a correct answer plus distractors into a numbered, shuffled option list.
 *
 * Options are trimmed on the way through: a stray trailing space is invisible
 * in the JSON but shows up as a ragged option on the paper, and would also
 * defeat the duplicate check.
 */
const options = (correct: string, distractors: string[], seed: number) => {
  const key = (correct ?? '').trim();
  const all = shuffle([key, ...(distractors ?? []).map((d) => (d ?? '').trim())], seed);
  return { choices: all, answer: all.indexOf(key) + 1 };
};

const N5_RULES = `
STRICT JLPT N5 CONSTRAINTS:
- Vocabulary and grammar must not exceed JLPT N5 (roughly Minna no Nihongo 1-25).
- Allowed kanji only: 一二三四五六七八九十百千万円口目耳手足人子女男父母先生学校友本日月火水木金土山川天気雨空花国会社車駅電店名語何前後上下中外右左東西南北時分半週年今毎間午食飲買見聞書読話出入立休行来帰大小高安新古長多少白道田開閉方勉強朝昼夜夕魚赤青黒言曜元明親切辞便利質問階
  Any other kanji MUST be written in hiragana instead.
- Use spaces between phrases, the way N5 exam papers are typeset:
  「わたしは まいあさ 六時に おきます。」
  A particle stays attached to the word before it. Write 「朝の おちゃ」, never
  「朝 の おちゃ」. Never put a space before は・が・を・に・で・へ・と・の・も・から・まで.
- Within one もんだい, no two questions may test the same word, the same word
  family, or the same sentence pattern. 「まどを あけます」 and 「まどを しめます」
  in the same もんだい is a mistake; so is asking about おきます twice.
- Polite form (ます/です). No casual form, no keigo, no passive, no causative,
  no conditional 〜ば, no 〜ようだ / 〜そうだ / 〜らしい.
- Every "why" field is written in UZBEK (latin alphabet), one or two short
  sentences explaining why the correct option is correct.
- Return raw JSON only. No markdown fences, no commentary.
`;

const avoidLine = (avoid: string[]) =>
  avoid.length
    ? `\nDo NOT reuse any of these words as the tested item (they appeared in earlier papers):\n${avoid.join('、')}\n`
    : '';

/**
 * Pins a もんだい to its own kanji.
 *
 * Without this, every もんだい of a paper on "school" tests 先生 and 学校, because
 * they are written at the same time and none of them knows what the others
 * chose.
 */
const useLine = (use: string[]) =>
  use.length
    ? `\nUSE THESE KANJI, one per question, in this order: ${use.join('、')}\n` +
      `Build a natural sentence around a common N5 word written with each one. If a\n` +
      `kanji genuinely cannot carry an N5 question, pick a different N5 word — but do\n` +
      `not fall back on the same few words for every question.\n`
    : '';

// ─── 文字・語彙 ───────────────────────────────────────────────────────────────

/** 漢字読み — the kanji is printed, the learner picks how it is read. */
export const genKanjiReading = async (theme: string, avoid: string[], use: string[], count: number, seed: number) => {
  const data = await askJson<{ items: { sentence: string; focus: string; reading: string; distractors: string[]; why: string }[] }>(
    GEN_MODEL,
    `You are writing the 漢字読み (kanji reading) section of a JLPT N5 practice paper.

Write ${count} questions on the theme: ${theme}.

Each question is one short N5 sentence containing a kanji word. The learner must
pick how that word is read.

For each item return:
  "sentence"    – the full sentence, with the tested word written in kanji
  "focus"       – the tested word EXACTLY as it appears inside "sentence",
                  INCLUDING its okurigana. For 「パンを 食べます。」 the focus is
                  「食べます」, never the bare 「食」. For a noun it is the whole
                  noun: 「学校」, 「日よう日」.
  "reading"     – the correct reading of the WHOLE focus, hiragana only
                  (focus 「食べます」 → reading 「たべます」)
  "distractors" – 3 WRONG readings, hiragana only. Make them plausible:
                  wrong okurigana, wrong on/kun reading, dakuten confusion,
                  long/short vowel confusion. They must be real-looking kana,
                  never nonsense, and must all differ from each other and from
                  the correct reading.
  "why"         – Uzbek explanation.
${useLine(use)}${avoidLine(avoid)}${N5_RULES}
JSON shape: {"items":[{"sentence":"","focus":"","reading":"","distractors":["","",""],"why":""}]}`,
    { maxTokens: 8000 },
  );

  return data.items.map((it, i): Q => {
    const { choices, answer } = options(it.reading, it.distractors, seed + i);
    return { stem: it.sentence, focus: it.focus, choices, answer, why: it.why };
  });
};

/** 表記 — the reading is printed in kana, the learner picks the kanji spelling. */
export const genKanjiWriting = async (theme: string, avoid: string[], use: string[], count: number, seed: number) => {
  const data = await askJson<{ items: { sentence: string; focusKana: string; correct: string; distractors: string[]; why: string }[] }>(
    GEN_MODEL,
    `You are writing the 表記 (kanji writing) section of a JLPT N5 practice paper.

Write ${count} questions on the theme: ${theme}.

Each question is one short N5 sentence in which the tested word is written in
HIRAGANA. The learner must pick how that word is written in kanji (or katakana,
for loanwords).

For each item return:
  "sentence"    – the full sentence, with the tested word in hiragana
  "focusKana"   – the tested word EXACTLY as it appears inside "sentence" (kana)
  "correct"     – the correct written form
  "distractors" – 3 WRONG written forms. Use visually similar kanji
                  (学/宇, 校/枚, 会/公, 社/仕, 見/貝), or for katakana words
                  swap ツ/ソ, シ/ン, ワ/ウ. They must look like real writing
                  mistakes, and must all differ from each other.
  "why"         – Uzbek explanation.
${useLine(use)}${avoidLine(avoid)}${N5_RULES}
NOTE: the distractor forms are deliberately wrong spellings, so they may contain
kanji outside the N5 list. Only "sentence" and "correct" must obey the kanji rule.

JSON shape: {"items":[{"sentence":"","focusKana":"","correct":"","distractors":["","",""],"why":""}]}`,
    { maxTokens: 8000 },
  );

  return data.items.map((it, i): Q => {
    const { choices, answer } = options(it.correct, it.distractors, seed + i);
    return { stem: it.sentence, focus: it.focusKana, choices, answer, why: it.why };
  });
};

/** 文脈規定 — pick the word that fits the blank. */
export const genContextFill = async (theme: string, avoid: string[], count: number, seed: number) => {
  const data = await askJson<{ items: { sentence: string; correct: string; distractors: string[]; why: string }[] }>(
    GEN_MODEL,
    `You are writing the 文脈規定 (context / vocabulary fill) section of a JLPT N5 paper.

Write ${count} questions on the theme: ${theme}.

Each question is one short N5 sentence with exactly one blank written as （　）.
The learner picks the VOCABULARY item that fits. This tests word meaning, not
grammar — so never make the answer a particle or a verb ending.

For each item return:
  "sentence"    – the sentence, containing exactly one （　）
  "correct"     – the word that fits
  "distractors" – 3 words of the SAME part of speech that are grammatically
                  possible in the slot but wrong in meaning. Exactly one option
                  may be correct.
  "why"         – Uzbek explanation.
${avoidLine(avoid)}${N5_RULES}
JSON shape: {"items":[{"sentence":"","correct":"","distractors":["","",""],"why":""}]}`,
    { maxTokens: 8000 },
  );

  return data.items.map((it, i): Q => {
    const { choices, answer } = options(it.correct, it.distractors, seed + i);
    return { stem: it.sentence, choices, answer, why: it.why };
  });
};

/** 言い換え類義 — pick the sentence that means roughly the same. */
export const genParaphrase = async (theme: string, avoid: string[], count: number, seed: number) => {
  const data = await askJson<{ items: { sentence: string; correct: string; distractors: string[]; why: string }[] }>(
    GEN_MODEL,
    `You are writing the 言い換え類義 (paraphrase) section of a JLPT N5 paper.

Write ${count} questions on the theme: ${theme}.

Each question shows one short N5 sentence. The learner picks the sentence that
means almost the same thing.

For each item return:
  "sentence"    – the original sentence
  "correct"     – a sentence with nearly the same meaning, worded differently
                  (e.g. 「へやが きれいです」 → 「へやを そうじしました」)
  "distractors" – 3 sentences of similar length and style whose meaning is
                  clearly different. They must be natural Japanese, not broken.
  "why"         – Uzbek explanation.
${avoidLine(avoid)}${N5_RULES}
JSON shape: {"items":[{"sentence":"","correct":"","distractors":["","",""],"why":""}]}`,
    { maxTokens: 8000 },
  );

  return data.items.map((it, i): Q => {
    const { choices, answer } = options(it.correct, it.distractors, seed + i);
    return { stem: it.sentence, choices, answer, why: it.why };
  });
};

// ─── 文法 ─────────────────────────────────────────────────────────────────────

/** 文の文法1 — pick the particle or verb form. */
export const genGrammarFill = async (theme: string, avoid: string[], count: number, seed: number) => {
  const data = await askJson<{ items: { sentence: string; correct: string; distractors: string[]; why: string }[] }>(
    GEN_MODEL,
    `You are writing the 文の文法1 (grammar fill) section of a JLPT N5 paper.

Write ${count} questions on the theme: ${theme}.

Each question is one short N5 sentence with exactly one blank written as （　）.
The learner picks the correct GRAMMAR item — a particle (は が を に で へ と から
まで や も ね よ か), a verb/adjective form (ます・ません・ました・て form・た form・
ない form・たい・ましょう), a counter, or a question word (なに だれ どこ いつ
どう どれ いくつ いくら どうして).

Vary what is tested: roughly half particles, half forms and question words.
Several items should be short A / B dialogues, as the real paper has.

For each item return:
  "sentence"    – the sentence, containing exactly one （　）
  "correct"     – the item that belongs in the blank
  "distractors" – 3 wrong items of the same kind (particle vs particle, form vs
                  form). Exactly one option may be correct.
  "why"         – Uzbek explanation.
${avoidLine(avoid)}${N5_RULES}
JSON shape: {"items":[{"sentence":"","correct":"","distractors":["","",""],"why":""}]}`,
    { maxTokens: 9000 },
  );

  return data.items.map((it, i): Q => {
    const { choices, answer } = options(it.correct, it.distractors, seed + i);
    return { stem: it.sentence, choices, answer, why: it.why };
  });
};

/**
 * 文の文法2 — the four fragments are ordered, and the answer is whichever one
 * lands on ★. Built from the model's ordering rather than from its opinion
 * about which index is right.
 */
export const genSentenceOrder = async (theme: string, count: number, seed: number) => {
  const data = await askJson<{
    items: { prefix: string; suffix: string; parts: string[]; correctOrder: number[]; starSlot: number; why: string }[];
  }>(
    GEN_MODEL,
    `You are writing the 文の文法2 (word order / ★) section of a JLPT N5 paper.

Write ${count} questions on the theme: ${theme}.

Each question is one N5 sentence broken into four fragments that the learner
must put in order. Four blanks sit between a fixed opening and a fixed ending.

For each item return:
  "prefix"       – the text BEFORE the four blanks (may be "", may include a
                   speaker line like 「A「すみません、」)
  "suffix"       – the text AFTER the four blanks (e.g. 「ください。」)
  "parts"        – the four fragments in SCRAMBLED order, as the learner sees
                   them. Each is a short chunk such as 「を」「しんごう」「右」「に」
  "correctOrder" – four numbers, 1-based indexes into "parts", giving the order
                   the fragments must go in so that
                   prefix + parts[correctOrder] joined + suffix is a correct,
                   natural N5 sentence
  "starSlot"     – which of the four blanks carries the ★ (2 or 3; never 1 or 4)
  "why"          – Uzbek explanation of WHY the fragments go in that order
                   (which word modifies which, which particle attaches where).
                   Do NOT restate the finished sentence — it is appended
                   automatically, and repeating it reads as a stutter.

The scrambled "parts" order must NOT already be the correct order.
${N5_RULES}
JSON shape: {"items":[{"prefix":"","suffix":"","parts":["","","",""],"correctOrder":[1,2,3,4],"starSlot":2,"why":""}]}`,
    { maxTokens: 9000 },
  );

  return data.items.map((it): Q => {
    const parts = (it.parts ?? []).map((p) => (p ?? '').trim());

    // Render the blanks with ★ sitting in its slot, matching the printed paper.
    const slots = [1, 2, 3, 4].map((s) => (s === it.starSlot ? '★' : '＿＿')).join(' ');
    const stem = `${it.prefix ?? ''} ${slots} ${it.suffix ?? ''}`.replace(/\s+/g, ' ').trim();

    // The fragment that ends up on the starred blank is the answer.
    const answer = it.correctOrder?.[it.starSlot - 1] ?? 0;
    const sentence = (it.correctOrder ?? []).map((n) => parts[n - 1] ?? '?').join(' ');

    return {
      stem,
      choices: parts,
      answer,
      why: `${it.why} To‘g‘ri gap: ${it.prefix ?? ''} ${sentence} ${it.suffix ?? ''}`.replace(/\s+/g, ' ').trim(),
      order: {
        prefix: it.prefix ?? '',
        suffix: it.suffix ?? '',
        parts,
        correctOrder: it.correctOrder,
        starSlot: it.starSlot,
      },
    };
  });
};

/** 文章の文法 — one short text with consecutive blanks. */
export const genCloze = async (theme: string, count: number, seed: number) => {
  const data = await askJson<{
    title: string;
    passage: string;
    items: { correct: string; distractors: string[]; why: string }[];
  }>(
    GEN_MODEL,
    `You are writing the 文章の文法 (cloze passage) section of a JLPT N5 paper.

Write ONE short N5 text (about 120-160 characters, 4-6 sentences) on the theme:
${theme}. It reads like a learner's short composition or diary entry.

The text contains exactly ${count} blanks, written literally as 【1】【2】…【${count}】,
in order. Each blank is filled by a grammar item — a particle, a verb or
adjective form, a conjunction (でも, それから, だから), or a short phrase.

Return:
  "title"   – a short Japanese title for the text
  "passage" – the text, containing 【1】 … 【${count}】 exactly once each
  "items"   – ${count} entries, in blank order. Each has:
      "correct"     – what belongs in that blank
      "distractors" – 3 wrong options of the same kind
      "why"         – Uzbek explanation

Every blank must be answerable from the text around it.
${N5_RULES}
JSON shape: {"title":"","passage":"","items":[{"correct":"","distractors":["","",""],"why":""}]}`,
    { maxTokens: 9000 },
  );

  const questions = data.items.map((it, i): Q => {
    const { choices, answer } = options(it.correct, it.distractors, seed + i);
    return { stem: `【${i + 1}】`, choices, answer, why: it.why };
  });

  const passage = data.title ? `${data.title}\n\n${data.passage}` : data.passage;
  return { passage, questions };
};

// ─── 読解 ─────────────────────────────────────────────────────────────────────

/** 短文 — a notice, note or e-mail with one question. */
export const genReadingShort = async (theme: string, kind: string, seed: number) => {
  const data = await askJson<{ passage: string; question: string; correct: string; distractors: string[]; why: string }>(
    GEN_MODEL,
    `You are writing a 短文 (short reading) item for a JLPT N5 paper.

Write ONE short N5 text of about 70-110 characters, on the theme: ${theme}.
Format it as: ${kind}.
Open with a bracketed line of context when it helps, written exactly like this,
with no quotation marks around it:
（つくえの 上に、田中さんの メモが あります。）

Then write ONE comprehension question about it.

Return:
  "passage"     – the text
  "question"    – the question, in Japanese
  "correct"     – the correct answer, a short Japanese sentence
  "distractors" – 3 wrong answers. Each must be plausible to someone who only
                  half-read the text — mention things the text mentions, but be
                  wrong about them. Never make a distractor also true.
  "why"         – Uzbek explanation, quoting the part of the text that decides it.
${N5_RULES}
JSON shape: {"passage":"","question":"","correct":"","distractors":["","",""],"why":""}`,
    { maxTokens: 6000 },
  );

  const { choices, answer } = options(data.correct, data.distractors, seed);
  return {
    passage: data.passage,
    questions: [{ stem: data.question, choices, answer, why: data.why }] as Q[],
  };
};

/** 中文 — a longer text with two questions. */
export const genReadingMid = async (theme: string, seed: number) => {
  const data = await askJson<{
    passage: string;
    items: { question: string; correct: string; distractors: string[]; why: string }[];
  }>(
    GEN_MODEL,
    `You are writing a 中文 (medium reading) item for a JLPT N5 paper.

Write ONE N5 text of about 200-260 characters, in three short paragraphs, on the
theme: ${theme}. It is a first-person account — something that happened, how the
writer felt, how it turned out.

Then write TWO comprehension questions about it. One asks about a reason or a
fact stated in the text; the other asks how the writer feels or what they do now.

Return:
  "passage" – the text, paragraphs separated by a blank line
  "items"   – 2 entries, each with "question", "correct", "distractors" (3), "why" (Uzbek)

Each question must be answerable from the text alone, and exactly one option
may be correct.
${N5_RULES}
JSON shape: {"passage":"","items":[{"question":"","correct":"","distractors":["","",""],"why":""}]}`,
    { maxTokens: 8000 },
  );

  const questions = data.items.map((it, i): Q => {
    const { choices, answer } = options(it.correct, it.distractors, seed + i);
    return { stem: it.question, choices, answer, why: it.why };
  });

  return { passage: data.passage, questions };
};

/** 情報検索 — find the answer in a notice, timetable or price list. */
export const genInfoSearch = async (theme: string, seed: number) => {
  const data = await askJson<{ passage: string; question: string; correct: string; distractors: string[]; why: string }>(
    GEN_MODEL,
    `You are writing an 情報検索 (information search) item for a JLPT N5 paper.

Write ONE notice, timetable or price list laid out as plain text, on the theme:
${theme}. It must have a title, a separator line of ─ characters, and four
labelled rows (A/B/C/D, or four classes, times, plans or prices), each with two
or three pieces of information — day, time, price, who it is for.

Then write ONE question describing a person with TWO constraints (for example:
free only on Saturday, and a complete beginner). Exactly one row satisfies both.

Return:
  "passage"     – the notice
  "question"    – the situation and the question, in Japanese
  "correct"     – the row that fits, given as its SHORT label only, the way the
                  printed paper lists it: 「Aの クラス」「Bの クラス」…
                  Never repeat the row's times or price in the option.
  "distractors" – the other 3 rows, labelled the same short way
  "why"         – Uzbek explanation naming both constraints.
${N5_RULES}
JSON shape: {"passage":"","question":"","correct":"","distractors":["","",""],"why":""}`,
    { maxTokens: 6000 },
  );

  const { choices, answer } = options(data.correct, data.distractors, seed);
  return {
    passage: data.passage,
    questions: [{ stem: data.question, choices, answer, why: data.why }] as Q[],
  };
};

// Re-exported so the validator can use them without importing lib twice.
export { offLevelKanji, isKanaOnly, looksUzbek };
