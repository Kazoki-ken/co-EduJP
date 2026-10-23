/**
 * Builders for lesson source files. They emit entries with the same field
 * order and shapes as the hand-written lesson JSON (see lesson-10.json), so a
 * generated lesson diffs cleanly against the earlier ones.
 */
const fs = require('node:fs');
const path = require('node:path');

// Another book's lessons live in data/<LESSON_DATA>/ (default: Minna no Nihongo I).
const DATA = path.resolve(__dirname, '../../../data', process.env.LESSON_DATA || 'minna-no-nihongo');

/** Example sentence with its full kana reading in brackets, as the app shows it. */
const ex = (sentence, reading, translation) => ({ sentence: `${sentence}(${reading})`, translation });

/** One kanji breakdown. Use '-' when a kanji has no common kun reading. */
const k = (kanji, meaning, kunReading, onReading, strokes) => ({ kanji, meaning, kunReading, onReading, strokes });

/** A compound or related word. */
const c = (word, hiragana, meaning) => ({ word, hiragana, meaning });

function word(w) {
  const out = {
    japaneseWord: w.japaneseWord,
    hiragana: w.hiragana,
    meaning: w.meaning,
    partOfSpeech: w.partOfSpeech,
    jlptLevel: w.jlptLevel ?? 'N5',
    frequency: w.frequency,
    pitchAccent: w.pitchAccent ?? '',
  };
  if (w.forms) {
    const [teForm, taForm, naiForm, masuForm] = w.forms;
    Object.assign(out, { teForm, taForm, naiForm, masuForm });
  }
  Object.assign(out, {
    exampleSentence: w.example.sentence,
    exampleTranslation: w.example.translation,
    additionalExamples: w.more,
    synonyms: w.synonyms ?? [],
    antonyms: w.antonyms ?? [],
    nuance: w.nuance,
    compounds: w.compounds ?? [],
    kanjiInfo: w.kanjiInfo ?? [],
  });
  // Import hint, not content: always give this word its own card instead of
  // rewriting a same-spelled dictionary word (see lesson-import-plan.cjs).
  if (w.newCard) out.newCard = true;
  return out;
}

/**
 * Reuses an entry from an earlier lesson unchanged. The importer then links
 * the existing card (same word, reading and meaning) instead of creating a
 * second copy of it.
 */
function fromLesson(n, japaneseWord) {
  return fromBook(process.env.LESSON_DATA || 'minna-no-nihongo', n, japaneseWord);
}

/**
 * Same as fromLesson, but for a lesson of another book — Minna no Nihongo II
 * reusing a Minna no Nihongo I card: fromBook('minna-no-nihongo', 6, '見ます').
 * The importer links that book's card (LINK_OTHER_BOOK) and never rewrites it.
 */
function fromBook(folder, n, japaneseWord) {
  const file = path.resolve(__dirname, '../../../data', folder, `lesson-${String(n).padStart(2, '0')}.json`);
  const found = JSON.parse(fs.readFileSync(file, 'utf8')).find((w) => w.japaneseWord === japaneseWord);
  if (!found) throw new Error(`${japaneseWord} not found in ${folder} lesson ${n}`);
  return found;
}

module.exports = { word, ex, k, c, fromLesson, fromBook };
