#!/usr/bin/env node
/**
 * Writes data/minna-no-nihongo/lesson-NN.json (and the matching .csv) from
 * scripts/lessons/source/lesson-NN.cjs.
 *
 *   node scripts/lessons/build-lesson.cjs 11 12
 *
 * Then check with validate-lesson.cjs and bundle with build-bundle.cjs.
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

// Another book's lessons live in data/<LESSON_DATA>/ (default: Minna no Nihongo I).
const DATA = path.resolve(__dirname, '../../data', process.env.LESSON_DATA || 'minna-no-nihongo');

for (const n of process.argv.slice(2).map(Number)) {
  const nn = String(n).padStart(2, '0');
  const words = require(`./source/lesson-${nn}.cjs`);
  const json = path.join(DATA, `lesson-${nn}.json`);
  fs.writeFileSync(json, `${JSON.stringify(words, null, 2)}\n`);
  execFileSync(process.execPath, [path.resolve(__dirname, '../vocab-json-to-csv.js'), json, json.replace(/\.json$/, '.csv')], { stdio: 'inherit' });
}
