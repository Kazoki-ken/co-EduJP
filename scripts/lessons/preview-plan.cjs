#!/usr/bin/env node
/**
 * Read-only preview of what import-lessons.cjs would do, built from the public
 * API instead of the database — useful before anyone has server access.
 *
 *   node scripts/lessons/preview-plan.cjs .tmp/lessons/minna-04-06.json [https://edujp.uz]
 *
 * The public dictionary only lists official words, which is exactly the set
 * the importer considers. The server-side `plan` stays authoritative.
 */
const fs = require('node:fs');
const path = require('node:path');
const { planImport, summarise } = require('../../infra/vps/lesson-import-plan.cjs');

const [bundlePath, base = 'https://edujp.uz'] = process.argv.slice(2);
const bundle = JSON.parse(fs.readFileSync(bundlePath, 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      return await res.json();
    } catch (error) {
      if (attempt === 3) throw error;
      await sleep(1000 * (attempt + 1));
    }
  }
}

(async () => {
  const topics = await get(`${base}/api/books/${bundle.bookId}/topics`);
  const clash = bundle.lessons.filter((l) => topics.some((t) => t.name === l.topicName));
  if (clash.length) console.log(`WARNING: already in the book: ${clash.map((l) => l.topicName).join(', ')}`);

  const words = [...new Set(bundle.lessons.flatMap((l) => l.words.map((w) => w.japaneseWord)))];
  const existing = new Map();
  for (const word of words) {
    const res = await get(`${base}/api/words?search=${encodeURIComponent(word)}&limit=100`);
    for (const w of res.data ?? []) {
      if (w.japaneseWord !== word) continue;
      existing.set(w.id, {
        id: w.id, japaneseWord: w.japaneseWord, hiragana: w.hiragana, meaning: w.meaning,
        createdAt: w.createdAt, topicIds: (w.wordTopics ?? []).map((t) => t.topicId),
      });
    }
    await sleep(120);
  }

  const plan = planImport(bundle.lessons, [...existing.values()], topics.map((t) => t.id));
  console.table(summarise(plan));
  const out = bundlePath.replace(/\.json$/, '.preview.json');
  fs.writeFileSync(out, JSON.stringify(plan, null, 1));
  console.log(`Full plan: ${path.relative(process.cwd(), out)}`);
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
