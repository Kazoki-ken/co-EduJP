/**
 * Pure planning logic for adding textbook lessons to an existing book.
 *
 * No database access here, so the same rules run in the server-side importer
 * (import-lessons.cjs) and in the local preview that reads the public API.
 *
 * Rules for each lesson word, in order:
 *
 *  1. The book already holds the same word with the same reading
 *     (a lesson repeat such as あります in lessons 9 and 10):
 *       - same meaning      → LINK the existing lesson word, change nothing;
 *       - different meaning → CREATE a separate word for this lesson's sense
 *                             (そちら, ～から, すみません), so an earlier
 *                             lesson's card is never rewritten.
 *  2. The dictionary holds the word with the same reading → REPLACE its
 *     content with the lesson's, keeping its id so learners' saves and SRS
 *     progress stay attached, and LINK it. Every same-reading copy is
 *     rewritten, so the themed topics that hold duplicates all show the
 *     corrected entry; the oldest copy is the one linked to the lesson.
 *  3. Otherwise (absent, or only present with another reading, e.g. 何 read
 *     なん vs なに) → CREATE a new word.
 *
 * A word marked `newCard: true` skips all of this and is always CREATED —
 * for homonyms such as コート (palto) vs the dictionary's コート (kort).
 *
 * Learner-created words are never candidates — the caller passes official
 * words only.
 *
 * Words already in ANOTHER official book (Minna no Nihongo I seen from
 * Minna no Nihongo II) are that book's lesson cards, so rule 2 never rewrites
 * them: same meaning → LINK_OTHER_BOOK (the card is shared, unchanged);
 * different meaning → CREATE a separate card. Plain dictionary copies of the
 * same word are still REPLACEd as before.
 */

/** Content columns the lesson file owns. id, imageUrl, authorId, createdAt and homonyms are kept. */
const CONTENT_FIELDS = [
  'hiragana', 'meaning', 'exampleSentence', 'exampleTranslation',
  'partOfSpeech', 'jlptLevel', 'frequency', 'pitchAccent',
  'teForm', 'taForm', 'naiForm', 'masuForm',
  'kanjiInfo', 'additionalExamples', 'synonyms', 'antonyms', 'nuance', 'compounds',
];

const foldKana = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** Reading key: kana folded, brackets/space/punctuation dropped. */
const readingKey = (s) =>
  foldKana(String(s ?? '').normalize('NFKC'))
    .replace(/[\s\[\]［］()（）。、.,~～!?！？…・]/g, '');

const meaningKey = (s) =>
  String(s ?? '').normalize('NFKC').toLowerCase().replace(/[‘’ʻʼ`´]/g, "'").replace(/\s+/g, ' ').trim();

/** Word content as it will be written, with nulls for absent optional fields. */
const contentOf = (w) => {
  const out = {};
  for (const f of CONTENT_FIELDS) {
    if (f === 'synonyms' || f === 'antonyms') out[f] = Array.isArray(w[f]) ? w[f] : [];
    else out[f] = w[f] === undefined || w[f] === '' ? null : w[f];
  }
  return out;
};

/**
 * @param lessons   [{ topicName, words: [lessonWord] }]
 * @param existing  official words whose japaneseWord appears in the lessons:
 *                  [{ id, japaneseWord, hiragana, meaning, createdAt, topicIds: [] }]
 * @param bookTopicIds  ids of every topic already in the target book
 * @param otherBookTopicIds  ids of every topic in the other official books
 * @param options.isolated  the book shares no card with other books: a word
 *                          that another book already has always gets a card
 *                          of its own here (Minna II next to Minna I)
 */
function planImport(lessons, existing, bookTopicIds, otherBookTopicIds = [], options = {}) {
  const inBook = new Set(bookTopicIds);
  const inOtherBook = new Set(otherBookTopicIds);
  const isOtherBookCard = (c) => c.topicIds.some((t) => inOtherBook.has(t));
  const byWord = new Map();
  for (const w of existing) {
    if (!byWord.has(w.japaneseWord)) byWord.set(w.japaneseWord, []);
    byWord.get(w.japaneseWord).push(w);
  }

  // Words created earlier in this same run count as "already in the book" for
  // later lessons, so a repeat inside one batch links instead of duplicating.
  const createdInRun = new Map(); // japaneseWord -> [{ key, reading, meaning }]

  const plan = [];
  for (const lesson of lessons) {
    const actions = [];
    lesson.words.forEach((word, index) => {
      const reading = readingKey(word.hiragana || word.japaneseWord);
      const meaning = meaningKey(word.meaning);
      const sortOrder = index + 1;
      const base = { japaneseWord: word.japaneseWord, hiragana: word.hiragana, meaning: word.meaning, sortOrder };

      // A lesson word spelled like an unrelated dictionary word (コート "coat"
      // vs コート "tennis court") must not overwrite it: the lesson marks it
      // `newCard` and it always gets a card of its own.
      if (word.newCard) {
        const key = `${lesson.topicName}#${sortOrder}`;
        actions.push({ ...base, action: 'CREATE', key, reason: 'marked newCard (homonym)', content: contentOf(word) });
        remember(word, reading, key);
        return;
      }

      const runCopies = (createdInRun.get(word.japaneseWord) ?? []).filter((c) => c.reading === reading);
      const candidates = (byWord.get(word.japaneseWord) ?? []).filter(
        (c) => readingKey(c.hiragana || c.japaneseWord) === reading,
      );
      const bookCopies = candidates.filter((c) => c.topicIds.some((t) => inBook.has(t)));

      const sameSense = [...bookCopies.map((c) => ({ ...c, run: false })), ...runCopies.map((c) => ({ ...c, run: true }))]
        .find((c) => meaningKey(c.meaning) === meaning);
      if (sameSense) {
        actions.push({ ...base, action: 'LINK_BOOK_WORD', wordId: sameSense.run ? null : sameSense.id, runKey: sameSense.run ? sameSense.key : null });
        return;
      }
      if (bookCopies.length || runCopies.length) {
        const key = `${lesson.topicName}#${sortOrder}`;
        actions.push({ ...base, action: 'CREATE', key, reason: 'book already has this word with another meaning', content: contentOf(word) });
        remember(word, reading, key);
        return;
      }

      const outside = candidates.filter((c) => !c.topicIds.some((t) => inBook.has(t)));
      const otherBook = outside.filter(isOtherBookCard);
      const sameOtherBook = [...otherBook]
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt) || (a.id < b.id ? -1 : 1))
        .find((c) => meaningKey(c.meaning) === meaning);
      if (sameOtherBook && !options.isolated) {
        actions.push({ ...base, action: 'LINK_OTHER_BOOK', wordId: sameOtherBook.id });
        return;
      }

      const dictionary = outside.filter((c) => !isOtherBookCard(c));
      if (dictionary.length && !otherBook.length) {
        const ordered = [...dictionary].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt) || (a.id < b.id ? -1 : 1));
        actions.push({
          ...base,
          action: 'REPLACE_DICTIONARY',
          wordId: ordered[0].id,
          alsoReplace: ordered.slice(1).map((c) => c.id),
          previousMeanings: ordered.map((c) => c.meaning),
          content: contentOf(word),
        });
        return;
      }

      const otherReadings = (byWord.get(word.japaneseWord) ?? []).length;
      const key = `${lesson.topicName}#${sortOrder}`;
      actions.push({
        ...base,
        action: 'CREATE',
        key,
        reason: otherBook.length
          ? (sameOtherBook ? 'another book has this word; isolated book, own card' : 'another book has this word with another meaning')
          : otherReadings ? 'exists only with another reading' : 'new word',
        content: contentOf(word),
      });
      remember(word, reading, key);
    });
    plan.push({ topicName: lesson.topicName, actions });
  }
  return plan;

  function remember(word, reading, key) {
    if (!createdInRun.has(word.japaneseWord)) createdInRun.set(word.japaneseWord, []);
    createdInRun.get(word.japaneseWord).push({ key, reading, meaning: meaningKey(word.meaning) });
  }
}

function summarise(plan) {
  return plan.map(({ topicName, actions }) => {
    const count = (a) => actions.filter((x) => x.action === a).length;
    return {
      topic: topicName,
      words: actions.length,
      create: count('CREATE'),
      replaceDictionary: count('REPLACE_DICTIONARY'),
      extraCopiesReplaced: actions.reduce((n, x) => n + (x.alsoReplace?.length ?? 0), 0),
      linkBookWord: count('LINK_BOOK_WORD'),
      linkOtherBook: count('LINK_OTHER_BOOK'),
    };
  });
}

module.exports = { planImport, summarise, readingKey, meaningKey, contentOf, CONTENT_FIELDS };
