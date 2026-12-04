#!/usr/bin/env node
/**
 * Runs infra/vps/import-lessons.cjs on the production server.
 *
 *   node scripts/lessons/remote-import.cjs plan  .tmp/lessons/minna-04-06.json   # read-only
 *   node scripts/lessons/remote-import.cjs apply .tmp/lessons/minna-04-06.json
 *
 * `apply` first dumps the three tables it touches (words, topics, word_topics)
 * to /var/backups/vocabjp, then imports in one transaction. The importer's
 * undo file is copied back to .tmp/lessons/ so a rollback never depends on
 * the server's /tmp surviving:
 *
 *   node scripts/lessons/remote-import.cjs rollback .tmp/lessons/<undo>.json
 */
const fs = require('node:fs');
const path = require('node:path');
const { connect, run, APP_DIR } = require('../lib/ssh');

// Optional third argument for `apply`: ids.json to reuse the original ids
// when rebuilding a server from the lesson files (see import-lessons.cjs).
const [mode, file, idsFile] = process.argv.slice(2);
if (!['plan', 'apply', 'rollback'].includes(mode) || !file) {
  console.error('Usage: node scripts/lessons/remote-import.cjs plan|apply|rollback <file>');
  process.exit(1);
}

const backend = `${APP_DIR}/apps/backend`;
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const work = `/tmp/lesson-import-${stamp}`;
const repo = path.resolve(__dirname, '../..');

(async () => {
  const ssh = await connect();
  try {
    await run(ssh, `mkdir -p ${work} && chmod 700 ${work}`);
    for (const name of ['import-lessons.cjs', 'lesson-import-plan.cjs']) {
      await ssh.putFile(path.join(repo, 'infra/vps', name), `${work}/${name}`);
    }
    const remoteFile = `${work}/${path.basename(file)}`;
    await ssh.putFile(path.resolve(file), remoteFile);

    if (mode === 'plan') {
      await run(ssh, `node ${work}/import-lessons.cjs plan ${remoteFile}`, { cwd: backend });
      return;
    }

    if (mode === 'rollback') {
      await run(ssh, `node ${work}/import-lessons.cjs rollback ${remoteFile}`, { cwd: backend });
      return;
    }

    const dump = `/var/backups/vocabjp/before-lessons-${stamp}.sql.gz`;
    await run(
      ssh,
      `set -o pipefail; DB=$(grep -E '^DATABASE_URL=' .env | cut -d= -f2- | tr -d '"' | cut -d'?' -f1); ` +
        `pg_dump "$DB" --data-only -t words -t topics -t word_topics | gzip > ${dump} && ls -la ${dump}`,
      { cwd: backend },
    );
    console.log(`Table backup: ${dump}`);

    const undo = `${work}/undo-${path.basename(file)}`;
    let ids = '';
    if (idsFile) {
      ids = `${work}/ids-${path.basename(idsFile)}`;
      await ssh.putFile(path.resolve(idsFile), ids);
    }
    await run(ssh, `node ${work}/import-lessons.cjs apply ${remoteFile} ${undo} ${ids}`, { cwd: backend });
    const local = path.resolve(repo, '.tmp/lessons', path.basename(undo).replace(/\.json$/, `-${stamp}.json`));
    await ssh.getFile(local, undo);
    console.log(`Undo file saved locally: ${path.relative(process.cwd(), local)}`);
  } finally {
    ssh.dispose();
  }
})().catch((error) => {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
});
