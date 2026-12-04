/**
 * Creates an empty official book (authorId null) that import-lessons.cjs can
 * then fill with lesson topics.
 *
 *   node create-book.cjs "<title>" "<description>" [id]
 *
 * [id] keeps the book's original id when a server is rebuilt from the lesson
 * files, so the bundles (which name their book id) import unchanged.
 *
 * Idempotent: when an official book with exactly this title already exists it
 * prints that book's id and changes nothing. Run on the server through
 * scripts/lessons/remote-create-book.cjs.
 */
const fs = require('node:fs');
const path = require('node:path');

// The live backend: release layout (current/) first, the old single-checkout layout second.
const remoteRoot = ['/var/www/vocabjp/current/apps/backend', '/var/www/vocabjp/apps/backend'].find((dir) => fs.existsSync(`${dir}/.env`));
const remote = Boolean(remoteRoot);
// Dependencies are hoisted to the workspace root, so resolve them from the backend upwards.
const dependency = (name) => require(remote ? require.resolve(name, { paths: [remoteRoot] }) : name);
dependency('dotenv').config({ path: remote ? `${remoteRoot}/.env` : path.resolve('apps/backend/.env') });
const { PrismaClient } = dependency('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const [title, description, id] = process.argv.slice(2);
  if (!title) throw new Error('Usage: create-book.cjs "<title>" "<description>"');

  const existing = await prisma.book.findFirst({ where: { title, authorId: null } });
  if (existing) {
    console.log(`BOOK_EXISTS=true ID=${existing.id} TITLE="${existing.title}"`);
    return;
  }
  const book = await prisma.book.create({ data: { ...(id ? { id } : {}), title, description: description || null, authorId: null } });
  console.log(`BOOK_CREATED=true ID=${book.id} TITLE="${book.title}"`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
