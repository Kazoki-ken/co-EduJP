const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const [mode, filePath, bookId] = process.argv.slice(2);
// The live backend: release layout (current/) first, the old single-checkout layout second.
const remoteRoot = ['/var/www/vocabjp/current/apps/backend', '/var/www/vocabjp/apps/backend'].find((dir) => fs.existsSync(`${dir}/.env`));
const remote = Boolean(remoteRoot);
// Dependencies are hoisted to the workspace root, so resolve them from the backend upwards.
const dependency = (name) => require(remote ? require.resolve(name, { paths: [remoteRoot] }) : name);
dependency('dotenv').config({ path: remote ? `${remoteRoot}/.env` : path.resolve('apps/backend/.env') });
const { PrismaClient, Prisma } = dependency('@prisma/client');
const prisma = new PrismaClient();
const jsonFields = ['kanjiInfo', 'additionalExamples', 'compounds', 'homonyms'];

function canonical(value) {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  }
  return value;
}

function sameContent(a, b) {
  const { id: ai, createdAt: ac, ...left } = a;
  const { id: bi, createdAt: bc, ...right } = b;
  return JSON.stringify(canonical(left)) === JSON.stringify(canonical(right));
}

function wordData(word, id) {
  const data = { ...word, id, createdAt: new Date(word.createdAt) };
  for (const field of jsonFields) {
    if (data[field] === null) data[field] = Prisma.DbNull;
  }
  return data;
}

async function exportBook() {
  const source = await prisma.book.findUnique({
    where: { id: bookId },
    include: { topics: { include: { wordTopics: { include: { word: true } } } } },
  });
  if (!source) throw new Error('Source book not found.');
  const { topics: sourceTopics, ...book } = source;
  const words = new Map();
  const links = [];
  const topics = sourceTopics.map(({ wordTopics, ...topic }) => {
    for (const { word, ...link } of wordTopics) {
      words.set(word.id, word);
      links.push(link);
    }
    return topic;
  });
  const data = { version: 1, book, topics, words: [...words.values()], links };
  fs.writeFileSync(filePath, JSON.stringify(data), { mode: 0o600, flag: 'wx' });
  const media = [...new Set([book.imageUrl, ...data.words.map((w) => w.imageUrl)].filter(Boolean))];
  console.log(JSON.stringify({ title: book.title, topics: topics.length, words: words.size, links: links.length, media }, null, 2));
}

async function inspect(db, data) {
  const books = await db.book.findMany({
    where: { OR: [{ id: data.book.id }, { title: { equals: data.book.title, mode: 'insensitive' } }] },
    select: { id: true, title: true },
  });
  if (books.length) throw new Error(`Target already contains book: ${books.map((b) => b.title).join(', ')}`);
  const existingTopics = await db.topic.count({ where: { id: { in: data.topics.map((t) => t.id) } } });
  if (existingTopics) throw new Error('Target topic IDs already exist; no change made.');
  const authors = [...new Set([data.book.authorId, ...data.topics.map((t) => t.authorId), ...data.words.map((w) => w.authorId)].filter(Boolean))];
  const authorCount = await db.user.count({ where: { id: { in: authors } } });
  if (authorCount !== authors.length) throw new Error('Some source authors are missing on target; no change made.');
  const existing = await db.word.findMany({ where: { id: { in: data.words.map((w) => w.id) } } });
  const wordMap = new Map(existing.map((word) => [word.id, word]));
  const changed = data.words.filter((word) => wordMap.has(word.id) && !sameContent(wordMap.get(word.id), word)).length;
  console.log(JSON.stringify({ title: data.book.title, topicsToCreate: data.topics.length, linksToCreate: data.links.length, wordsAlreadyPresent: existing.length, wordsToCreate: data.words.length - existing.length, wordsToCopyWithNewId: changed }));
  return wordMap;
}

async function importBook(data) {
  await prisma.$transaction(async (tx) => {
    const existing = await inspect(tx, data);
    await tx.book.create({ data: { ...data.book, createdAt: new Date(data.book.createdAt) } });
    await tx.topic.createMany({ data: data.topics });
    const mapping = new Map();
    for (const word of data.words) {
      const target = existing.get(word.id);
      let id = word.id;
      if (target && !sameContent(target, word)) {
        id = `bookimport_${crypto.createHash('sha256').update(`${data.book.id}:${word.id}`).digest('hex').slice(0, 32)}`;
        const copied = await tx.word.findUnique({ where: { id } });
        if (copied && !sameContent(copied, word)) throw new Error('Copied word ID collision.');
        if (!copied) await tx.word.create({ data: wordData(word, id) });
      } else if (!target) {
        await tx.word.create({ data: wordData(word, id) });
      }
      mapping.set(word.id, id);
    }
    await tx.wordTopic.createMany({ data: data.links.map((link) => ({ ...link, wordId: mapping.get(link.wordId) })) });
    const topics = await tx.topic.count({ where: { bookId: data.book.id } });
    const links = await tx.wordTopic.count({ where: { topicId: { in: data.topics.map((t) => t.id) } } });
    if (topics !== data.topics.length || links !== data.links.length) throw new Error('Imported counts differ; rolling back.');
    console.log(`BOOK_IMPORTED=true TOPICS=${topics} LINKS=${links}`);
  }, { maxWait: 10000, timeout: 60000, isolationLevel: 'Serializable' });
}

async function main() {
  if (mode === 'export') return exportBook();
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (data.version !== 1) throw new Error('Unsupported transfer format.');
  if (mode === 'inspect') return inspect(prisma, data);
  if (mode === 'import') return importBook(data);
  throw new Error('Use export, inspect, or import.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
