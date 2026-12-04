/**
 * Adds textbook lessons to an existing official book, as new topics.
 *
 *   node import-lessons.cjs plan     <bundle.json>                 # read-only
 *   node import-lessons.cjs apply    <bundle.json> <undo.json> [ids.json]  # one transaction
 *   node import-lessons.cjs rollback <undo.json>                   # reverse an apply
 *
 * The bundle is built locally by scripts/lessons/build-bundle.cjs. Matching
 * rules live in lesson-import-plan.cjs (shared with the local preview).
 *
 * `apply` writes the undo file BEFORE touching the database: the previous
 * content of every word it rewrites, and the ids it is about to create. Ids are
 * generated here rather than by Prisma for exactly that reason.
 *
 * Runs on the server (uses the backend's node_modules and .env) or locally
 * from the repo root against the development database.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { planImport, summarise, CONTENT_FIELDS } = require('./lesson-import-plan.cjs');

// The live backend: release layout (current/) first, the old single-checkout layout second.
const remoteRoot = ['/var/www/vocabjp/current/apps/backend', '/var/www/vocabjp/apps/backend'].find((dir) => fs.existsSync(`${dir}/.env`));
const remote = Boolean(remoteRoot);
// Dependencies are hoisted to the workspace root, so resolve them from the backend upwards.
const dependency = (name) => require(remote ? require.resolve(name, { paths: [remoteRoot] }) : name);
dependency('dotenv').config({ path: remote ? `${remoteRoot}/.env` : path.resolve('apps/backend/.env') });
const { PrismaClient, Prisma } = dependency('@prisma/client');
const prisma = new PrismaClient();

const JSON_FIELDS = new Set(['kanjiInfo', 'additionalExamples', 'compounds']);
const newId = () => 'c' + crypto.randomBytes(12).toString('hex');

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

/** Prisma needs DbNull, not null, to clear a Json column. */
const forWrite = (content) => {
  const data = {};
  for (const f of CONTENT_FIELDS) {
    const v = content[f];
    data[f] = JSON_FIELDS.has(f) && (v === null || v === undefined) ? Prisma.DbNull : v;
  }
  return data;
};

async function loadState(db, bundle) {
  const book = await db.book.findUnique({
    where: { id: bundle.bookId },
    include: { topics: { select: { id: true, name: true, _count: { select: { wordTopics: true } } } } },
  });
  if (!book) throw new Error(`Book ${bundle.bookId} not found.`);
  if (book.title !== bundle.bookTitle) throw new Error(`Book title is "${book.title}", bundle expects "${bundle.bookTitle}".`);

  const clashes = bundle.lessons
    .map((l) => book.topics.find((t) => t.name === l.topicName))
    .filter(Boolean);
  if (clashes.length) {
    throw new Error(`Topics already exist in the book: ${clashes.map((t) => `${t.name} (${t._count.wordTopics} words)`).join(', ')}. Nothing changed.`);
  }

  const words = [...new Set(bundle.lessons.flatMap((l) => l.words.map((w) => w.japaneseWord)))];
  const rows = await db.word.findMany({
    where: { japaneseWord: { in: words }, isUserCreated: false },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, japaneseWord: true, hiragana: true, meaning: true, createdAt: true, wordTopics: { select: { topicId: true } } },
  });
  const existing = rows.map(({ wordTopics, ...w }) => ({ ...w, topicIds: wordTopics.map((t) => t.topicId) }));
  // Other official books' lesson cards are linked or left alone, never rewritten.
  const otherBookTopics = await db.topic.findMany({
    where: { bookId: { not: book.id }, book: { authorId: null } },
    select: { id: true },
  });
  const plan = planImport(bundle.lessons, existing, book.topics.map((t) => t.id), otherBookTopics.map((t) => t.id), { isolated: bundle.isolated === true });
  return { book, existing, plan };
}

function printPlan(plan) {
  console.table(summarise(plan));
  for (const { topicName, actions } of plan) {
    for (const a of actions) {
      if (a.action === 'REPLACE_DICTIONARY') {
        console.log(`${topicName}  REPLACE  ${a.japaneseWord}  "${a.previousMeanings[0]}" -> "${a.meaning}"${a.alsoReplace.length ? `  (+${a.alsoReplace.length} copies)` : ''}`);
      } else if (a.action === 'CREATE' && a.reason !== 'new word') {
        console.log(`${topicName}  CREATE   ${a.japaneseWord}  (${a.reason})`);
      } else if (a.action === 'LINK_BOOK_WORD') {
        console.log(`${topicName}  LINK     ${a.japaneseWord}  (already in the book, same meaning)`);
      } else if (a.action === 'LINK_OTHER_BOOK') {
        console.log(`${topicName}  LINKOTHER ${a.japaneseWord}  (card of another book, same meaning, unchanged)`);
      }
    }
  }
}

/**
 * Ids for a re-import (rebuilding a server from the lesson files): either the
 * undo file of the original import, whose ids are used in the same order
 * (only when the plan matches it exactly), or { createdByWord: { 見ます: id } }.
 * Keeping the original ids keeps image files and later patches attached.
 */
function reusedIds(plan, reuse) {
  const createKeys = [];
  const createWords = new Map();
  for (const { actions } of plan) {
    for (const a of actions) {
      if (a.action !== 'CREATE' || createWords.has(a.key)) continue;
      createKeys.push(a.key);
      createWords.set(a.key, a.japaneseWord);
    }
  }
  const replaceIds = plan.flatMap((p) => p.actions.filter((a) => a.action === 'REPLACE_DICTIONARY').flatMap((a) => [a.wordId, ...a.alsoReplace]));
  if (!reuse) {
    return { topicIds: new Map(plan.map((p) => [p.topicName, newId()])), createdIds: new Map(createKeys.map((k) => [k, newId()])) };
  }
  if (reuse.createdWordIds) {
    const sameReplace = JSON.stringify([...new Set(replaceIds)].sort()) === JSON.stringify([...new Set(reuse.replaced.map((w) => w.id))].sort());
    if (reuse.topicIds.length !== plan.length || reuse.createdWordIds.length !== createKeys.length || !sameReplace) {
      throw new Error(`Plan differs from the original import (topics ${plan.length}/${reuse.topicIds.length}, created ${createKeys.length}/${reuse.createdWordIds.length}, same replaced words: ${sameReplace}). Nothing changed.`);
    }
    return {
      topicIds: new Map(plan.map((p, i) => [p.topicName, reuse.topicIds[i]])),
      createdIds: new Map(createKeys.map((k, i) => [k, reuse.createdWordIds[i]])),
    };
  }
  const used = new Set();
  const createdIds = new Map(createKeys.map((k) => {
    const id = reuse.createdByWord?.[createWords.get(k)];
    if (id && !used.has(id)) { used.add(id); return [k, id]; }
    return [k, newId()];
  }));
  console.log(`Reused ${used.size} of ${createKeys.length} created word ids.`);
  return { topicIds: new Map(plan.map((p) => [p.topicName, newId()])), createdIds };
}

async function apply(bundle, undoPath, idsPath) {
  const { book, plan } = await loadState(prisma, bundle);
  printPlan(plan);

  // Fix every id up front so the undo file is complete before the first write.
  const { topicIds, createdIds } = reusedIds(plan, idsPath ? readJson(idsPath) : null);

  const replaceIds = plan.flatMap((p) => p.actions.filter((a) => a.action === 'REPLACE_DICTIONARY').flatMap((a) => [a.wordId, ...a.alsoReplace]));
  const before = await prisma.word.findMany({ where: { id: { in: replaceIds } } });
  const undo = {
    version: 1,
    createdAt: new Date().toISOString(),
    bookId: book.id,
    topicIds: [...topicIds.values()],
    createdWordIds: [...createdIds.values()],
    replaced: before.map((w) => Object.fromEntries([['id', w.id], ...CONTENT_FIELDS.map((f) => [f, w[f]])])),
  };
  fs.writeFileSync(undoPath, JSON.stringify(undo), { mode: 0o600, flag: 'wx' });
  console.log(`Undo file written: ${undoPath}`);

  await prisma.$transaction(async (tx) => {
    // Re-plan inside the transaction: the database must still look the same.
    const fresh = await loadState(tx, bundle);
    if (JSON.stringify(fresh.plan) !== JSON.stringify(plan)) throw new Error('Database changed since planning; nothing written.');

    for (const { topicName, actions } of plan) {
      const topicId = topicIds.get(topicName);
      await tx.topic.create({ data: { id: topicId, name: topicName, bookId: book.id } });
      const links = [];
      for (const a of actions) {
        let wordId = a.wordId;
        if (a.action === 'CREATE') {
          wordId = createdIds.get(a.key);
          await tx.word.create({ data: { id: wordId, japaneseWord: a.japaneseWord, ...forWrite(a.content) } });
        } else if (a.action === 'REPLACE_DICTIONARY') {
          await tx.word.updateMany({ where: { id: { in: [a.wordId, ...a.alsoReplace] } }, data: forWrite(a.content) });
        } else if (a.action === 'LINK_BOOK_WORD' && !wordId) {
          wordId = createdIds.get(a.runKey);
        }
        links.push({ wordId, topicId, sortOrder: a.sortOrder });
      }
      await tx.wordTopic.createMany({ data: links });
      const linked = await tx.wordTopic.count({ where: { topicId } });
      if (linked !== actions.length) throw new Error(`${topicName}: ${linked} links, expected ${actions.length}. Rolling back.`);
    }
  }, { maxWait: 10000, timeout: 120000, isolationLevel: 'Serializable' });

  console.log(`IMPORTED=true TOPICS=${plan.length} WORDS=${plan.reduce((n, p) => n + p.actions.length, 0)}`);
}

async function rollback(undoPath) {
  const undo = readJson(undoPath);
  await prisma.$transaction(async (tx) => {
    const elsewhere = await tx.wordTopic.count({
      where: { wordId: { in: undo.createdWordIds }, topicId: { notIn: undo.topicIds } },
    });
    if (elsewhere) throw new Error(`${elsewhere} created words are now linked outside these topics; resolve by hand.`);
    await tx.wordTopic.deleteMany({ where: { topicId: { in: undo.topicIds } } });
    await tx.word.deleteMany({ where: { id: { in: undo.createdWordIds } } });
    await tx.topic.deleteMany({ where: { id: { in: undo.topicIds } } });
    for (const w of undo.replaced) {
      const { id, ...content } = w;
      await tx.word.update({ where: { id }, data: forWrite(content) });
    }
  }, { maxWait: 10000, timeout: 120000 });
  console.log(`ROLLED_BACK=true TOPICS=${undo.topicIds.length} CREATED_WORDS=${undo.createdWordIds.length} RESTORED=${undo.replaced.length}`);
}

async function main() {
  const [mode, file, second, idsFile] = process.argv.slice(2);
  if (mode === 'rollback') return rollback(file);
  const bundle = readJson(file);
  if (bundle.version !== 1) throw new Error('Unsupported bundle format.');
  if (mode === 'plan') return printPlan((await loadState(prisma, bundle)).plan);
  if (mode === 'apply') {
    if (!second) throw new Error('apply needs an undo file path.');
    return apply(bundle, second, idsFile);
  }
  throw new Error('Use plan, apply or rollback.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
