#!/usr/bin/env node
/**
 * Packs prepared lesson files into the bundle infra/vps/import-lessons.cjs reads.
 *
 *   node scripts/lessons/build-bundle.cjs 4 5 6
 *
 * Writes .tmp/lessons/minna-04-06.json. Topic names follow the live book:
 * "<n>-dars".
 */
const fs = require('node:fs');
const path = require('node:path');

// Defaults are Minna no Nihongo I; another official book is chosen with
// LESSON_BOOK_ID + LESSON_BOOK_TITLE (exact title on the site) + LESSON_DATA.
const BOOK = {
  id: process.env.LESSON_BOOK_ID || 'cmsn8dh0o0000qzq9e51y5tko',
  title: process.env.LESSON_BOOK_TITLE || 'Minna no Nihongo I',
};
const DATA = path.resolve(__dirname, '../../data', process.env.LESSON_DATA || 'minna-no-nihongo');
// A book that continues another one keeps the textbook's lesson numbers in its
// files (Minna II: lesson-26…50) but numbers its topics from 1 on the site:
// LESSON_TOPIC_OFFSET=25 turns lesson 26 into the topic "1-dars".
const TOPIC_OFFSET = Number(process.env.LESSON_TOPIC_OFFSET || 0);

const lessons = process.argv.slice(2).map(Number);
if (!lessons.length || lessons.some((n) => !Number.isInteger(n) || n < 1)) {
  console.error('Usage: node scripts/lessons/build-bundle.cjs <lesson> [lesson...]');
  process.exit(1);
}

const bundle = {
  version: 1,
  bookId: BOOK.id,
  bookTitle: BOOK.title,
  // LESSON_ISOLATED=1: never link another official book's card — a word
  // Minna I already has still gets its own Minna II card (see the planner).
  isolated: process.env.LESSON_ISOLATED === '1',
  lessons: lessons.map((n) => ({
    topicName: `${n - TOPIC_OFFSET}-dars`,
    words: JSON.parse(fs.readFileSync(path.join(DATA, `lesson-${String(n).padStart(2, '0')}.json`), 'utf8')),
  })),
};

const pad = (n) => String(n).padStart(2, '0');
const out = path.resolve(__dirname, `../../.tmp/lessons/minna-${pad(lessons[0])}-${pad(lessons.at(-1))}.json`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(bundle));
console.log(`${bundle.lessons.map((l) => `${l.topicName}: ${l.words.length}`).join(', ')} → ${path.relative(process.cwd(), out)}`);
