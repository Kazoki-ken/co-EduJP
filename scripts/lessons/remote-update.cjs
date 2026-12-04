#!/usr/bin/env node
/**
 * Runs infra/vps/update-words.cjs on the production server.
 *
 *   node scripts/lessons/remote-update.cjs plan  .tmp/lessons/<patch>.json   # read-only
 *   node scripts/lessons/remote-update.cjs apply .tmp/lessons/<patch>.json
 *   node scripts/lessons/remote-update.cjs rollback .tmp/lessons/<undo>.json
 *
 * `apply` first dumps the words table to /var/backups/vocabjp and copies the
 * undo file back to .tmp/lessons/, the same way remote-import.cjs does.
 */
const path = require('node:path');
const { connect, run, APP_DIR } = require('../lib/ssh');

const [mode, file] = process.argv.slice(2);
if (!['plan', 'apply', 'rollback'].includes(mode) || !file) {
  console.error('Usage: node scripts/lessons/remote-update.cjs plan|apply|rollback <file>');
  process.exit(1);
}

const backend = `${APP_DIR}/apps/backend`;
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const work = `/tmp/word-update-${stamp}`;
const repo = path.resolve(__dirname, '../..');

(async () => {
  const ssh = await connect();
  try {
    await run(ssh, `mkdir -p ${work} && chmod 700 ${work}`);
    for (const name of ['update-words.cjs', 'lesson-import-plan.cjs']) {
      await ssh.putFile(path.join(repo, 'infra/vps', name), `${work}/${name}`);
    }
    const remoteFile = `${work}/${path.basename(file)}`;
    await ssh.putFile(path.resolve(file), remoteFile);

    if (mode !== 'apply') {
      await run(ssh, `node ${work}/update-words.cjs ${mode} ${remoteFile}`, { cwd: backend });
      return;
    }

    const dump = `/var/backups/vocabjp/before-word-update-${stamp}.sql.gz`;
    await run(
      ssh,
      `set -o pipefail; DB=$(grep -E '^DATABASE_URL=' .env | cut -d= -f2- | tr -d '"' | cut -d'?' -f1); ` +
        `pg_dump "$DB" --data-only -t words | gzip > ${dump} && ls -la ${dump}`,
      { cwd: backend },
    );
    console.log(`Table backup: ${dump}`);

    const undo = `${work}/undo-${path.basename(file)}`;
    await run(ssh, `node ${work}/update-words.cjs apply ${remoteFile} ${undo}`, { cwd: backend });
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
