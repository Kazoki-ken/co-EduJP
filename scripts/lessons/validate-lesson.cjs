#!/usr/bin/env node
/**
 * Checks prepared lesson files against the conventions every imported lesson
 * follows, before they are bundled for the server.
 *
 *   node scripts/lessons/validate-lesson.cjs 7 8
 *
 * Errors block an import; warnings are worth a look but can be intentional.
 */
const fs = require('node:fs');
const path = require('node:path');

// Another book's lessons live in data/<LESSON_DATA>/ (default: Minna no Nihongo I).
const DATA = path.resolve(__dirname, '../../data', process.env.LESSON_DATA || 'minna-no-nihongo');

const PARTS_OF_SPEECH = new Set([
  'ot', "fe'l", 'i-sifat', 'na-sifat', 'ravish', 'olmosh', 'ibora',
  "qo'shimcha", 'undov', "bog'lovchi", 'zarracha', 'son',
]);
const FREQUENCIES = new Set(['Top 100', 'Top 500', 'Top 1000', 'Top 2000', 'Top 5000', 'Boshqa']);
const PITCH = /^[⓪①②③④⑤⑥⑦]?$/;
const KANJI = /[一-鿿々]/g;
const KANA_ONLY = /^[぀-ヿー…～~\[\]［］()（）、。・\s?？!！]+$/;
/** Sentences written only in kana need no reading in brackets. */
const KANJI_RE = /[一-鿿]/;
const WITH_READING = /。?\s*[（(][^）)]+[）)]$/;

function checkLesson(n) {
  const file = path.join(DATA, `lesson-${String(n).padStart(2, '0')}.json`);
  const words = JSON.parse(fs.readFileSync(file, 'utf8'));
  const errors = [];
  const warnings = [];
  const seen = new Map();

  words.forEach((w, i) => {
    const at = `#${i + 1} ${w.japaneseWord}`;
    const err = (m) => errors.push(`${at}: ${m}`);
    const warn = (m) => warnings.push(`${at}: ${m}`);

    for (const f of ['japaneseWord', 'hiragana', 'meaning', 'partOfSpeech', 'jlptLevel', 'frequency', 'exampleSentence', 'exampleTranslation', 'nuance']) {
      if (typeof w[f] !== 'string' || !w[f].trim()) err(`${f} is empty`);
    }
    if (w.japaneseWord?.length > 100) err('japaneseWord longer than 100');
    if (w.meaning?.length > 500) err('meaning longer than 500');
    if (w.meaning && /`/.test(w.meaning)) err('meaning uses a backtick instead of an apostrophe');
    if (w.partOfSpeech && !PARTS_OF_SPEECH.has(w.partOfSpeech)) err(`unknown partOfSpeech "${w.partOfSpeech}"`);
    if (w.jlptLevel && !/^N[1-5]$/.test(w.jlptLevel)) err(`bad jlptLevel "${w.jlptLevel}"`);
    if (w.frequency && !FREQUENCIES.has(w.frequency)) err(`bad frequency "${w.frequency}"`);
    if (!PITCH.test(w.pitchAccent ?? '')) err(`bad pitchAccent "${w.pitchAccent}"`);
    if (w.hiragana && !KANA_ONLY.test(w.hiragana.replace(/[a-zA-Z]/g, ''))) warn(`hiragana contains non-kana "${w.hiragana}"`);

    if (w.exampleSentence && KANJI_RE.test(w.exampleSentence) && !WITH_READING.test(w.exampleSentence.trim())) warn('exampleSentence has no (reading)');
    const extra = w.additionalExamples;
    if (!Array.isArray(extra) || extra.length !== 2) err('additionalExamples must hold exactly 2 entries');
    else extra.forEach((e, k) => {
      if (!e.sentence || !e.translation) err(`additionalExamples[${k}] incomplete`);
      else if (KANJI_RE.test(e.sentence) && !WITH_READING.test(e.sentence.trim())) warn(`additionalExamples[${k}] has no (reading)`);
    });

    for (const f of ['synonyms', 'antonyms']) if (!Array.isArray(w[f])) err(`${f} must be an array`);
    if (!Array.isArray(w.compounds)) err('compounds must be an array');
    else w.compounds.forEach((c, k) => { if (!c.word || !c.hiragana || !c.meaning) err(`compounds[${k}] incomplete`); });

    const kanji = [...new Set(w.japaneseWord?.match(KANJI) ?? [])];
    const listed = new Set((w.kanjiInfo ?? []).map((k) => k.kanji));
    if (!Array.isArray(w.kanjiInfo)) err('kanjiInfo must be an array');
    for (const k of kanji) if (!listed.has(k) && k !== '々') err(`kanjiInfo is missing ${k}`);
    // The word page lists kanjiInfo under the headword, so a kanji that the
    // headword does not show (分 for わかります) reads as a mistake.
    for (const k of listed) if (!kanji.includes(k)) err(`kanjiInfo describes ${k}, which the headword does not contain`);
    (w.kanjiInfo ?? []).forEach((k) => {
      if (!k.kanji || !k.meaning || !Number.isInteger(k.strokes)) err(`kanjiInfo ${k.kanji ?? '?'} incomplete`);
    });

    if (w.partOfSpeech === "fe'l") {
      for (const f of ['teForm', 'taForm', 'naiForm', 'masuForm']) if (!w[f]) err(`verb without ${f}`);
    }

    const key = `${w.japaneseWord}|${w.hiragana}`;
    if (seen.has(key)) warn(`duplicate of #${seen.get(key)}`);
    seen.set(key, i + 1);
  });

  return { n, count: words.length, errors, warnings };
}

const lessons = process.argv.slice(2).map(Number);
if (!lessons.length) {
  console.error('Usage: node scripts/lessons/validate-lesson.cjs <lesson> [lesson...]');
  process.exit(1);
}

let failed = false;
for (const n of lessons) {
  const { count, errors, warnings } = checkLesson(n);
  console.log(`\n${n}-dars: ${count} words, ${errors.length} errors, ${warnings.length} warnings`);
  errors.forEach((e) => console.log(`  ERROR ${e}`));
  warnings.forEach((w) => console.log(`  warn  ${w}`));
  if (errors.length) failed = true;
}
process.exitCode = failed ? 1 : 0;
