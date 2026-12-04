#!/usr/bin/env node
/**
 * Creates an empty official book on the production server, so lessons can be
 * imported into it with remote-import.cjs.
 *
 *   node scripts/lessons/remote-create-book.cjs "Minna no Nihongo II" "Minna no Nihongo II — asosiy darslik lug'ati"
 *
 * Idempotent — an existing official book with the same title is reported, not
 * duplicated. Prints the book id to pass as LESSON_BOOK_ID.
 */
const path = require('node:path');
const { connect, run, APP_DIR } = require('../lib/ssh');

// Optional third argument: the book's original id (rebuilding a server).
const [title, description = '', id = ''] = process.argv.slice(2);
if (!title) {
  console.error('Usage: node scripts/lessons/remote-create-book.cjs "<title>" "<description>"');
  process.exit(1);
}

// Single-quoted for the remote shell; a quote inside becomes '\''.
const sh = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

(async () => {
  const ssh = await connect();
  try {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const work = `/tmp/create-book-${stamp}`;
    await run(ssh, `mkdir -p ${work} && chmod 700 ${work}`);
    await ssh.putFile(path.resolve(__dirname, '../../infra/vps/create-book.cjs'), `${work}/create-book.cjs`);
    await run(ssh, `node ${work}/create-book.cjs ${sh(title)} ${sh(description)}${id ? ` ${sh(id)}` : ''}`, { cwd: `${APP_DIR}/apps/backend` });
  } finally {
    ssh.dispose();
  }
})().catch((error) => {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
});
