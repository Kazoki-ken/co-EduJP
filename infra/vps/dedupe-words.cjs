/**
 * Merges duplicate official dictionary words.
 *
 *   node dedupe-words.cjs plan     <report.json>               # read-only
 *   node dedupe-words.cjs apply    <report.json> <undo.json>   # one transaction
 *   node dedupe-words.cjs rollback <undo.json>
 *
 * Two official words are duplicates when their japaneseWord and hiragana are
 * equal after trimming. Learners' own words (isUserCreated) are never touched.
 *
 * Rules agreed with the owner (2026-10-18):
 *   - A word that sits in a lesson of an official book is never deleted, even
 *     when it duplicates another lesson's word. Thematic topics without a book
 *     do not protect a copy; their links move to the keeper instead.
 *   - Every other copy is merged into one keeper and then deleted. The keeper
 *     is the earliest book word of the group, or — when no copy is in a book —
 *     the copy with the most learner data, then the richest content, then the
 *     oldest.
 *   - Nothing a learner owns is lost: saved words, SRS progress, notes and
 *     links from their own topics move to the keeper. When the learner already
 *     has the keeper, the higher SRS level is kept.
 *   - A keeper without a picture takes the picture of a deleted copy.
 */
const fs = require('node:fs');
const path = require('node:path');

// The live backend: release layout (current/) first, the old single-checkout layout second.
const remoteRoot = ['/var/www/vocabjp/current/apps/backend', '/var/www/vocabjp/apps/backend'].find((dir) => fs.existsSync(`${dir}/.env`));
const remote = Boolean(remoteRoot);
// Dependencies are hoisted to the workspace root, so resolve them from the backend upwards.
const dependency = (name) => require(remote ? require.resolve(name, { paths: [remoteRoot] }) : name);
dependency('dotenv').config({ path: remote ? `${remoteRoot}/.env` : path.resolve('apps/backend/.env') });
const { PrismaClient, Prisma } = dependency('@prisma/client');
const prisma = new PrismaClient();

const key = (w) => `${w.japaneseWord.trim()}\u0000${(w.hiragana ?? '').trim()}`;
const richness = (w) =>
  (w.exampleSentence ? 2 : 0) + (w.imageUrl ? 2 : 0) + (w.kanjiInfo ? 1 : 0) +
  (w.partOfSpeech ? 1 : 0) + (w.additionalExamples ? 1 : 0) + (w.compounds ? 1 : 0);

/** Builds the merge plan from the current database state. */
async function buildPlan(db) {
  const words = await db.word.findMany({
    where: { isUserCreated: false },
    select: {
      id: true, japaneseWord: true, hiragana: true, meaning: true, imageUrl: true, createdAt: true,
      exampleSentence: true, kanjiInfo: true, partOfSpeech: true, additionalExamples: true, compounds: true,
      wordTopics: { select: { topicId: true, topic: { select: { authorId: true, name: true, book: { select: { title: true } } } } } },
      _count: { select: { savedWords: true, userProgress: true, wordNotes: true } },
    },
  });

  const groups = new Map();
  for (const w of words) {
    const k = key(w);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(w);
  }

  const merges = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    // Only lessons of an official book are protected. Thematic official topics
    // (no book) are not: their links simply move to the keeper.
    const inBook = (w) => w.wordTopics.some((link) => link.topic.authorId === null && link.topic.book !== null);
    const protectedWords = group.filter(inBook).sort((a, b) => a.createdAt - b.createdAt);
    const learnerData = (w) => w._count.savedWords + w._count.userProgress + w._count.wordNotes;
    const keeper = protectedWords[0] ?? [...group].sort((a, b) =>
      learnerData(b) - learnerData(a) || richness(b) - richness(a) || a.createdAt - b.createdAt)[0];
    const remove = group.filter((w) => w !== keeper && !inBook(w));
    if (!remove.length) continue;
    merges.push({
      keeper: { id: keeper.id, japaneseWord: keeper.japaneseWord, hiragana: keeper.hiragana, meaning: keeper.meaning, inBook: inBook(keeper), imageUrl: keeper.imageUrl },
      keptBookCopies: protectedWords.filter((w) => w !== keeper).map((w) => w.id),
      remove: remove.map((w) => ({
        id: w.id, meaning: w.meaning, imageUrl: w.imageUrl,
        saved: w._count.savedWords, progress: w._count.userProgress, notes: w._count.wordNotes,
        topics: w.wordTopics.length,
      })),
    });
  }
  merges.sort((a, b) => b.remove.length - a.remove.length);
  return merges;
}

function summarise(merges) {
  const removed = merges.flatMap((m) => m.remove);
  return {
    groups: merges.length,
    wordsToDelete: removed.length,
    keepersInBooks: merges.filter((m) => m.keeper.inBook).length,
    savedWordsToMove: removed.reduce((n, w) => n + w.saved, 0),
    progressRowsToMove: removed.reduce((n, w) => n + w.progress, 0),
    notesToMove: removed.reduce((n, w) => n + w.notes, 0),
    topicLinksToMove: removed.reduce((n, w) => n + w.topics, 0),
    picturesInherited: merges.filter((m) => !m.keeper.imageUrl && m.remove.some((w) => w.imageUrl)).length,
  };
}

/** Where duplicate words live: which official topics/books, how many copies. */
async function stats() {
  const words = await prisma.word.findMany({
    where: { isUserCreated: false },
    select: { japaneseWord: true, hiragana: true, wordTopics: { select: { topic: { select: { authorId: true, name: true, bookId: true, book: { select: { title: true, authorId: true } } } } } } },
  });
  const groups = new Map();
  for (const w of words) { const k = key(w); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(w); }
  const dup = [...groups.values()].filter((g) => g.length > 1).flat();
  const place = (w) => w.wordTopics.length === 0 ? 'no topic'
    : w.wordTopics.map((l) => l.topic.book ? `book:${l.topic.book.title}` : `${l.topic.authorId === null ? 'official' : 'user'} topic without book`).sort()[0];
  const tally = {};
  for (const w of dup) tally[place(w)] = (tally[place(w)] ?? 0) + 1;
  const topicTally = {};
  for (const w of dup) for (const l of w.wordTopics) if (!l.topic.book) topicTally[l.topic.name] = (topicTally[l.topic.name] ?? 0) + 1;
  console.log(JSON.stringify({ officialWords: words.length, duplicateCopies: dup.length, byPlace: tally, topTopicsWithoutBook: Object.entries(topicTally).sort((a, b) => b[1] - a[1]).slice(0, 25) }, null, 2));
}

async function plan(reportPath) {
  const merges = await buildPlan(prisma);
  const summary = summarise(merges);
  fs.writeFileSync(reportPath, JSON.stringify({ summary, merges }, null, 1));
  console.log(JSON.stringify(summary, null, 2));
  console.log('Largest groups:');
  for (const m of merges.slice(0, 15)) {
    console.log(`  ${m.keeper.japaneseWord} (${m.keeper.hiragana ?? ''}) keep ${m.keeper.inBook ? 'book card' : 'dictionary card'} "${m.keeper.meaning}", delete ${m.remove.length}`);
  }
  console.log(`Report written: ${reportPath}`);
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function apply(reportPath, undoPath) {
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  const undo = { version: 1, createdAt: new Date().toISOString(), words: [], wordTopics: [], savedWords: [], progress: [], notes: [], created: [], keeperImages: [] };

  await prisma.$transaction(async (tx) => {
    const fresh = await buildPlan(tx);
    if (!same(fresh, report.merges)) throw new Error('Database changed since planning; run plan again. Nothing written.');

    for (const m of fresh) {
      const keeperId = m.keeper.id;
      const ids = m.remove.map((w) => w.id);
      const words = await tx.word.findMany({ where: { id: { in: ids } } });
      const links = await tx.wordTopic.findMany({ where: { wordId: { in: ids } } });
      const saved = await tx.savedWord.findMany({ where: { wordId: { in: ids } } });
      const progress = await tx.userWordProgress.findMany({ where: { wordId: { in: ids } } });
      const notes = await tx.userWordNote.findMany({ where: { wordId: { in: ids } } });
      undo.words.push(...words); undo.wordTopics.push(...links); undo.savedWords.push(...saved);
      undo.progress.push(...progress); undo.notes.push(...notes);

      for (const l of links) {
        const exists = await tx.wordTopic.findUnique({ where: { wordId_topicId: { wordId: keeperId, topicId: l.topicId } } });
        if (!exists) {
          await tx.wordTopic.create({ data: { wordId: keeperId, topicId: l.topicId, sortOrder: l.sortOrder } });
          undo.created.push({ table: 'wordTopic', wordId: keeperId, topicId: l.topicId });
        }
      }
      for (const s of saved) {
        const exists = await tx.savedWord.findUnique({ where: { userId_wordId: { userId: s.userId, wordId: keeperId } } });
        if (!exists) {
          await tx.savedWord.create({ data: { userId: s.userId, wordId: keeperId, savedAt: s.savedAt } });
          undo.created.push({ table: 'savedWord', userId: s.userId, wordId: keeperId });
        }
      }
      for (const p of progress) {
        const exists = await tx.userWordProgress.findUnique({ where: { userId_wordId: { userId: p.userId, wordId: keeperId } } });
        if (!exists) {
          await tx.userWordProgress.create({ data: { userId: p.userId, wordId: keeperId, xp: p.xp, level: p.level, nextReviewDate: p.nextReviewDate, lastReviewedAt: p.lastReviewedAt } });
          undo.created.push({ table: 'userWordProgress', userId: p.userId, wordId: keeperId });
        } else if (p.level > exists.level || (p.level === exists.level && p.xp > exists.xp)) {
          await tx.userWordProgress.update({ where: { userId_wordId: { userId: p.userId, wordId: keeperId } }, data: { xp: p.xp, level: p.level, nextReviewDate: p.nextReviewDate, lastReviewedAt: p.lastReviewedAt } });
          undo.created.push({ table: 'userWordProgressUpdated', before: exists });
        }
      }
      for (const n of notes) {
        const exists = await tx.userWordNote.findUnique({ where: { userId_wordId: { userId: n.userId, wordId: keeperId } } });
        if (!exists) {
          await tx.userWordNote.create({ data: { userId: n.userId, wordId: keeperId, note: n.note } });
          undo.created.push({ table: 'userWordNote', userId: n.userId, wordId: keeperId });
        }
      }
      if (!m.keeper.imageUrl) {
        const picture = words.find((w) => w.imageUrl)?.imageUrl;
        if (picture) {
          await tx.word.update({ where: { id: keeperId }, data: { imageUrl: picture } });
          undo.keeperImages.push({ id: keeperId, imageUrl: null });
        }
      }
      await tx.word.deleteMany({ where: { id: { in: ids } } }); // cascades the moved join rows
    }
  }, { maxWait: 10000, timeout: 600000, isolationLevel: 'Serializable' });

  fs.writeFileSync(undoPath, JSON.stringify(undo), { mode: 0o600, flag: 'wx' });
  console.log(`MERGED=true DELETED_WORDS=${undo.words.length} CREATED_ROWS=${undo.created.length}`);
  console.log(`Undo file written: ${undoPath}`);
}

const JSON_FIELDS = ['kanjiInfo', 'additionalExamples', 'compounds', 'homonyms'];
const restoreWord = (w) => Object.fromEntries(Object.entries(w).map(([k, v]) => [k, JSON_FIELDS.includes(k) && v === null ? Prisma.DbNull : v]));

async function rollback(undoPath) {
  const undo = JSON.parse(fs.readFileSync(undoPath, 'utf8'));
  await prisma.$transaction(async (tx) => {
    for (const c of undo.created) {
      if (c.table === 'wordTopic') await tx.wordTopic.deleteMany({ where: { wordId: c.wordId, topicId: c.topicId } });
      if (c.table === 'savedWord') await tx.savedWord.deleteMany({ where: { userId: c.userId, wordId: c.wordId } });
      if (c.table === 'userWordProgress') await tx.userWordProgress.deleteMany({ where: { userId: c.userId, wordId: c.wordId } });
      if (c.table === 'userWordNote') await tx.userWordNote.deleteMany({ where: { userId: c.userId, wordId: c.wordId } });
      if (c.table === 'userWordProgressUpdated') {
        const { userId, wordId, ...data } = c.before;
        await tx.userWordProgress.update({ where: { userId_wordId: { userId, wordId } }, data });
      }
    }
    for (const k of undo.keeperImages) await tx.word.update({ where: { id: k.id }, data: { imageUrl: k.imageUrl } });
    await tx.word.createMany({ data: undo.words.map(restoreWord) });
    await tx.wordTopic.createMany({ data: undo.wordTopics, skipDuplicates: true });
    await tx.savedWord.createMany({ data: undo.savedWords, skipDuplicates: true });
    await tx.userWordProgress.createMany({ data: undo.progress, skipDuplicates: true });
    await tx.userWordNote.createMany({ data: undo.notes, skipDuplicates: true });
  }, { maxWait: 10000, timeout: 600000 });
  console.log(`ROLLED_BACK=true WORDS=${undo.words.length}`);
}

async function main() {
  const [mode, file, second] = process.argv.slice(2);
  if (mode === 'stats') return stats();
  if (mode === 'plan') return plan(file);
  if (mode === 'apply') {
    if (!second) throw new Error('apply needs an undo file path.');
    return apply(file, second);
  }
  if (mode === 'rollback') return rollback(file);
  throw new Error('Use plan, apply or rollback.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
