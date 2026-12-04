#!/usr/bin/env node
/**
 * Runs infra/vps/delete-words.cjs on the production server.
 *
 *   node scripts/lessons/remote-delete.cjs plan     .tmp/lessons/<list>.json   # read-only
 *   node scripts/lessons/remote-delete.cjs apply    .tmp/lessons/<list>.json
 *   node scripts/lessons/remote-delete.cjs rollback .tmp/lessons/<undo>.json
 *
 * `apply` first dumps every table it touches to /var/backups/vocabjp and copies
 * the undo file back to .tmp/lessons/.
 */
const path = require('node:path');
const { connect, run, APP_DIR } = require('../lib/ssh');

const [mode, file] = process.argv.slice(2);
if (!['plan', 'apply', 'rollback'].includes(mode) || !file) {
  console.error('Usage: node scripts/lessons/remote-delete.cjs plan|apply|rollback <file>');
  process.exit(1);
}

const backend = `${APP_DIR}/apps/backend`;
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const work = `/tmp/word-delete-${stamp}`;
const repo = path.resolve(__dirname, '../..');
const TABLES = ['words', 'word_topics', 'saved_words', 'user_word_progress', 'user_word_notes'];

(async () => {
  const ssh = await connect();
  try {
    await run(ssh, `mkdir -p ${work} && chmod 700 ${work}`);
    await ssh.putFile(path.join(repo, 'infra/vps/delete-words.cjs'), `${work}/delete-words.cjs`);
    const remoteFile = `${work}/${path.basename(file)}`;
    await ssh.putFile(path.resolve(file), remoteFile);

    if (mode !== 'apply') {
      await run(ssh, `node ${work}/delete-words.cjs ${mode} ${remoteFile}`, { cwd: backend });
      return;
    }

    const dump = `/var/backups/vocabjp/before-word-delete-${stamp}.sql.gz`;
    await run(
      ssh,
      `set -o pipefail; DB=$(grep -E '^DATABASE_URL=' .env | cut -d= -f2- | tr -d '"' | cut -d'?' -f1); ` +
        `pg_dump "$DB" --data-only ${TABLES.map((t) => `-t ${t}`).join(' ')} | gzip > ${dump} && ls -la ${dump}`,
      { cwd: backend },
    );
    console.log(`Table backup: ${dump}`);

    const undo = `${work}/undo-delete.json`;
    await run(ssh, `node ${work}/delete-words.cjs apply ${remoteFile} ${undo}`, { cwd: backend });
    const local = path.resolve(repo, '.tmp/lessons', `undo-delete-${stamp}.json`);
    await ssh.getFile(local, undo);
    console.log(`Undo file saved locally: ${path.relative(process.cwd(), local)}`);
  } finally {
    ssh.dispose();
  }
})().catch((error) => {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
});
