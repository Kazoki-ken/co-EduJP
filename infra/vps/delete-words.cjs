/**
 * Deletes wrong official dictionary words, by id.
 *
 *   node delete-words.cjs plan     <list.json>               # read-only
 *   node delete-words.cjs apply    <list.json> <undo.json>   # one transaction
 *   node delete-words.cjs rollback <undo.json>
 *
 * list.json: { version: 1, deletes: [{ id, japaneseWord, mergeInto: id | null }] }
 *
 * Hard rule from the owner: a word in a lesson of an official book is never
 * deleted — the whole run is refused if one is listed. Learners' own words are
 * refused too. When `mergeInto` names the correct spelling of the word,
 * learners keep what they had: saved words, SRS progress and notes move
 * there. Topic links move as well, unless the target is a book word (book
 * lessons are not modified).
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

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const inBook = (links) => links.some((l) => l.topic.authorId === null && l.topic.bookId !== null);
const linkSelect = { select: { topicId: true, topic: { select: { authorId: true, bookId: true, name: true } } } };

async function load(db, list) {
  if (list.version !== 1 || !Array.isArray(list.deletes)) throw new Error('Unsupported list format.');
  const rows = [];
  for (const d of list.deletes) {
    const word = await db.word.findUnique({
      where: { id: d.id },
      select: { id: true, japaneseWord: true, hiragana: true, meaning: true, isUserCreated: true, wordTopics: linkSelect,
        _count: { select: { savedWords: true, userProgress: true, wordNotes: true } } },
    });
    if (!word) throw new Error(`${d.id} (${d.japaneseWord}) not found.`);
    if (word.japaneseWord !== d.japaneseWord) throw new Error(`${d.id} is "${word.japaneseWord}", list expects "${d.japaneseWord}".`);
    if (word.isUserCreated) throw new Error(`${d.id} is a learner's word; refusing.`);
    if (inBook(word.wordTopics)) throw new Error(`${d.id} (${d.japaneseWord}) is in a book lesson; refusing the whole run.`);
    let target = null;
    if (d.mergeInto) {
      const t = await db.word.findUnique({ where: { id: d.mergeInto }, select: { id: true, japaneseWord: true, hiragana: true, isUserCreated: true, wordTopics: linkSelect } });
      if (!t) throw new Error(`merge target ${d.mergeInto} for ${d.japaneseWord} not found.`);
      if (t.isUserCreated) throw new Error(`merge target ${d.mergeInto} is a learner's word.`);
      target = { id: t.id, japaneseWord: t.japaneseWord, hiragana: t.hiragana, inBook: inBook(t.wordTopics) };
    }
    rows.push({
      id: word.id, japaneseWord: word.japaneseWord, hiragana: word.hiragana, meaning: word.meaning,
      saved: word._count.savedWords, progress: word._count.userProgress, notes: word._count.wordNotes,
      topics: word.wordTopics.map((l) => l.topic.name), target,
    });
  }
  return rows;
}

function print(rows) {
  for (const r of rows) {
    const into = r.target ? ` → ${r.target.japaneseWord} (${r.target.hiragana})${r.target.inBook ? ' [kitob so‘zi: faqat foydalanuvchi ma’lumoti]' : ''}` : ' → o‘chiriladi';
    console.log(`${r.japaneseWord} (${r.hiragana}) "${r.meaning}"${into}  saved=${r.saved} srs=${r.progress} notes=${r.notes} topics=${r.topics.length}`);
  }
  const sum = (k) => rows.reduce((n, r) => n + r[k], 0);
  console.log(`WORDS=${rows.length} SAVED=${sum('saved')} SRS=${sum('progress')} NOTES=${sum('notes')}`);
}

async function apply(list, undoPath) {
  const planned = await load(prisma, list);
  print(planned);
  const undo = { version: 1, createdAt: new Date().toISOString(), words: [], wordTopics: [], savedWords: [], progress: [], notes: [], created: [] };

  await prisma.$transaction(async (tx) => {
    const fresh = await load(tx, list);
    if (JSON.stringify(fresh) !== JSON.stringify(planned)) throw new Error('Database changed since planning; nothing written.');
    for (const r of fresh) {
      const word = await tx.word.findUnique({ where: { id: r.id } });
      const links = await tx.wordTopic.findMany({ where: { wordId: r.id } });
      const saved = await tx.savedWord.findMany({ where: { wordId: r.id } });
      const progress = await tx.userWordProgress.findMany({ where: { wordId: r.id } });
      const notes = await tx.userWordNote.findMany({ where: { wordId: r.id } });
      undo.words.push(word); undo.wordTopics.push(...links); undo.savedWords.push(...saved);
      undo.progress.push(...progress); undo.notes.push(...notes);

      if (r.target) {
        const to = r.target.id;
        if (!r.target.inBook) {
          for (const l of links) {
            if (await tx.wordTopic.findUnique({ where: { wordId_topicId: { wordId: to, topicId: l.topicId } } })) continue;
            await tx.wordTopic.create({ data: { wordId: to, topicId: l.topicId, sortOrder: l.sortOrder } });
            undo.created.push({ table: 'wordTopic', wordId: to, topicId: l.topicId });
          }
        }
        for (const s of saved) {
          if (await tx.savedWord.findUnique({ where: { userId_wordId: { userId: s.userId, wordId: to } } })) continue;
          await tx.savedWord.create({ data: { userId: s.userId, wordId: to, savedAt: s.savedAt } });
          undo.created.push({ table: 'savedWord', userId: s.userId, wordId: to });
        }
        for (const p of progress) {
          const exists = await tx.userWordProgress.findUnique({ where: { userId_wordId: { userId: p.userId, wordId: to } } });
          if (!exists) {
            await tx.userWordProgress.create({ data: { userId: p.userId, wordId: to, xp: p.xp, level: p.level, nextReviewDate: p.nextReviewDate, lastReviewedAt: p.lastReviewedAt } });
            undo.created.push({ table: 'userWordProgress', userId: p.userId, wordId: to });
          } else if (p.level > exists.level || (p.level === exists.level && p.xp > exists.xp)) {
            await tx.userWordProgress.update({ where: { userId_wordId: { userId: p.userId, wordId: to } }, data: { xp: p.xp, level: p.level, nextReviewDate: p.nextReviewDate, lastReviewedAt: p.lastReviewedAt } });
            undo.created.push({ table: 'userWordProgressUpdated', before: exists });
          }
        }
        for (const n of notes) {
          if (await tx.userWordNote.findUnique({ where: { userId_wordId: { userId: n.userId, wordId: to } } })) continue;
          await tx.userWordNote.create({ data: { userId: n.userId, wordId: to, note: n.note } });
          undo.created.push({ table: 'userWordNote', userId: n.userId, wordId: to });
        }
      }
      await tx.word.delete({ where: { id: r.id } }); // cascades the copied join rows
    }
  }, { maxWait: 10000, timeout: 120000, isolationLevel: 'Serializable' });

  fs.writeFileSync(undoPath, JSON.stringify(undo), { mode: 0o600, flag: 'wx' });
  console.log(`DELETED=true WORDS=${undo.words.length} CREATED_ROWS=${undo.created.length}`);
  console.log(`Undo file written: ${undoPath}`);
}

const JSON_FIELDS = ['kanjiInfo', 'additionalExamples', 'compounds', 'homonyms'];
const restoreWord = (w) => Object.fromEntries(Object.entries(w).map(([k, v]) => [k, JSON_FIELDS.includes(k) && v === null ? Prisma.DbNull : v]));

async function rollback(undoPath) {
  const undo = readJson(undoPath);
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
    await tx.word.createMany({ data: undo.words.map(restoreWord) });
    await tx.wordTopic.createMany({ data: undo.wordTopics, skipDuplicates: true });
    await tx.savedWord.createMany({ data: undo.savedWords, skipDuplicates: true });
    await tx.userWordProgress.createMany({ data: undo.progress, skipDuplicates: true });
    await tx.userWordNote.createMany({ data: undo.notes, skipDuplicates: true });
  }, { maxWait: 10000, timeout: 120000 });
  console.log(`ROLLED_BACK=true WORDS=${undo.words.length}`);
}

async function main() {
  const [mode, file, second] = process.argv.slice(2);
  if (mode === 'rollback') return rollback(file);
  const list = readJson(file);
  if (mode === 'plan') return print(await load(prisma, list));
  if (mode === 'apply') {
    if (!second) throw new Error('apply needs an undo file path.');
    return apply(list, second);
  }
  throw new Error('Use plan, apply or rollback.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
