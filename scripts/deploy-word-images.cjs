// Uploads a folder of <wordId>.webp card illustrations to the server
// (shared/uploads/words, served at /api/word-media/<file>).
//
//   node scripts/deploy-word-images.cjs <dir>            # dry run: lists what would go up
//   node scripts/deploy-word-images.cjs <dir> --apply
//
// The /api/word-media route and imageUrl in the word listings are part of the
// app code now. Point the words at their files afterwards with
// scripts/lessons/remote-update.cjs (a patch that sets imageUrl).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { connect, run } = require('./lib/ssh');

const dir = process.argv[2];
const apply = process.argv.includes('--apply');
if (!dir || !fs.existsSync(dir)) {
  console.error('Usage: node scripts/deploy-word-images.cjs <dir-with-webp> [--apply]');
  process.exit(1);
}
// Word ids are cuids, but some legacy imports use ids like "bookimport_<hex>".
// Allow any id-shaped name; no dots or slashes, so nothing escapes the folder.
const images = fs.readdirSync(dir).filter((f) => /^[A-Za-z0-9_-]{10,64}\.webp$/.test(f));
if (!images.length) throw Error('No <wordId>.webp files in ' + dir);

const WORDS = '/var/www/vocabjp/shared/uploads/words';

async function main() {
  console.log(`${images.length} images to upload from ${dir}`);
  if (!apply) return;
  // One archive instead of one SFTP transfer per file.
  const archive = path.join(os.tmpdir(), `word-images-${Date.now()}.tar.gz`);
  execFileSync('tar', ['-czf', archive, '-C', dir, ...images]);
  const ssh = await connect();
  try {
    const remote = `/tmp/${path.basename(archive)}`;
    await ssh.putFile(archive, remote);
    await run(ssh, `install -d -o vocabjp -g vocabjp ${WORDS} && tar -xzf ${remote} -C ${WORDS} --no-same-owner && ` +
      `chown vocabjp:vocabjp ${WORDS}/*.webp && chmod 644 ${WORDS}/*.webp && rm -f ${remote} && ls ${WORDS} | wc -l`);
    await run(ssh, `curl -fsS -o /dev/null -w "image %{http_code} %{content_type}\\n" http://127.0.0.1:4000/api/word-media/${images[0]}`);
    console.log('Word images deployed');
  } finally {
    ssh.dispose();
    fs.rmSync(archive, { force: true });
  }
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
