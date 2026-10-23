/**
 * Creates an empty official book (authorId null) that import-lessons.cjs can
 * then fill with lesson topics.
 *
 *   node create-book.cjs "<title>" "<description>"
 *
 * Idempotent: when an official book with exactly this title already exists it
 * prints that book's id and changes nothing. Run on the server through
 * scripts/lessons/remote-create-book.cjs.
 */
const fs = require('node:fs');
const path = require('node:path');

const remoteRoot = '/var/www/vocabjp/apps/backend';
const remote = fs.existsSync(`${remoteRoot}/.env`);
const dependency = (name) => require(remote ? `${remoteRoot}/node_modules/${name}` : name);
dependency('dotenv').config({ path: remote ? `${remoteRoot}/.env` : path.resolve('apps/backend/.env') });
const { PrismaClient } = dependency('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const [title, description] = process.argv.slice(2);
  if (!title) throw new Error('Usage: create-book.cjs "<title>" "<description>"');

  const existing = await prisma.book.findFirst({ where: { title, authorId: null } });
  if (existing) {
    console.log(`BOOK_EXISTS=true ID=${existing.id} TITLE="${existing.title}"`);
    return;
  }
  const book = await prisma.book.create({ data: { title, description: description || null, authorId: null } });
  console.log(`BOOK_CREATED=true ID=${book.id} TITLE="${book.title}"`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
