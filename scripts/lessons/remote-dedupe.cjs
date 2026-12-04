#!/usr/bin/env node
/**
 * Runs infra/vps/dedupe-words.cjs on the production server.
 *
 *   node scripts/lessons/remote-dedupe.cjs plan                       # read-only
 *   node scripts/lessons/remote-dedupe.cjs apply .tmp/lessons/<plan>.json
 *   node scripts/lessons/remote-dedupe.cjs rollback .tmp/lessons/<undo>.json
 *
 * `plan` copies the merge report back to .tmp/lessons/. `apply` re-checks that
 * report against the live database, dumps every table it touches to
 * /var/backups/vocabjp first and copies the undo file back to .tmp/lessons/.
 */
const path = require('node:path');
const { connect, run, APP_DIR } = require('../lib/ssh');

const [mode, file] = process.argv.slice(2);
if (!['stats', 'plan', 'apply', 'rollback'].includes(mode) || (!['stats', 'plan'].includes(mode) && !file)) {
  console.error('Usage: node scripts/lessons/remote-dedupe.cjs plan | apply <plan.json> | rollback <undo.json>');
  process.exit(1);
}

const backend = `${APP_DIR}/apps/backend`;
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const work = `/tmp/word-dedupe-${stamp}`;
const repo = path.resolve(__dirname, '../..');
const TABLES = ['words', 'word_topics', 'saved_words', 'user_word_progress', 'user_word_notes'];

(async () => {
  const ssh = await connect();
  try {
    await run(ssh, `mkdir -p ${work} && chmod 700 ${work}`);
    await ssh.putFile(path.join(repo, 'infra/vps/dedupe-words.cjs'), `${work}/dedupe-words.cjs`);

    if (mode === 'stats') {
      await run(ssh, `node ${work}/dedupe-words.cjs stats`, { cwd: backend });
      return;
    }

    if (mode === 'plan') {
      const report = `${work}/dedupe-plan.json`;
      await run(ssh, `node ${work}/dedupe-words.cjs plan ${report}`, { cwd: backend });
      const local = path.resolve(repo, '.tmp/lessons', `dedupe-plan-${stamp}.json`);
      await ssh.getFile(local, report);
      console.log(`Plan saved locally: ${path.relative(process.cwd(), local)}`);
      return;
    }

    const remoteFile = `${work}/${path.basename(file)}`;
    await ssh.putFile(path.resolve(file), remoteFile);

    if (mode === 'rollback') {
      await run(ssh, `node ${work}/dedupe-words.cjs rollback ${remoteFile}`, { cwd: backend });
      return;
    }

    const dump = `/var/backups/vocabjp/before-word-dedupe-${stamp}.sql.gz`;
    await run(
      ssh,
      `set -o pipefail; DB=$(grep -E '^DATABASE_URL=' .env | cut -d= -f2- | tr -d '"' | cut -d'?' -f1); ` +
        `pg_dump "$DB" --data-only ${TABLES.map((t) => `-t ${t}`).join(' ')} | gzip > ${dump} && ls -la ${dump}`,
      { cwd: backend },
    );
    console.log(`Table backup: ${dump}`);

    const undo = `${work}/undo-dedupe.json`;
    await run(ssh, `node ${work}/dedupe-words.cjs apply ${remoteFile} ${undo}`, { cwd: backend });
    const local = path.resolve(repo, '.tmp/lessons', `undo-dedupe-${stamp}.json`);
    await ssh.getFile(local, undo);
    console.log(`Undo file saved locally: ${path.relative(process.cwd(), local)}`);
  } finally {
    ssh.dispose();
  }
})().catch((error) => {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
});
