// Turns on illustrations for official dictionary words, then uploads a folder
// of <wordId>.webp files to the server.
//
//   node scripts/deploy-word-images.cjs <dir>            # dry run: checks anchors
//   node scripts/deploy-word-images.cjs <dir> --apply
//
// The code patch (served /api/word-media, imageUrl in public topic words, the
// image on the word page) is applied once; later runs only upload images.
// Point the words at their files afterwards with scripts/lessons/remote-update.cjs.
const fs = require('node:fs');
const path = require('node:path');
const { connect, run, APP_DIR } = require('./lib/ssh');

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

const patch = String.raw`
const fs = require('node:fs');
const root = '/var/www/vocabjp/apps';
const edits = [
  ['backend/src/app.ts', "import express from 'express';\n", "import express from 'express';\nimport path from 'path';\n", "import path from 'path';"],
  ['backend/src/app.ts', "  express.static(MEDIA_ROOT, { maxAge: '30d', fallthrough: false }),\n);\n",
    "  express.static(MEDIA_ROOT, { maxAge: '30d', fallthrough: false }),\n);\n\n// Illustrations on official dictionary cards, named <wordId>.webp. Public\n// like the JLPT media: official words are visible to every visitor.\napp.use(\n  '/api/word-media',\n  express.static(path.resolve(process.cwd(), 'uploads', 'words'), { maxAge: '30d', fallthrough: false }),\n);\n",
    "'/api/word-media'"],
  ['backend/src/services/community.service.ts', '              meaning: true,\n              exampleSentence: true,',
    '              meaning: true,\n              imageUrl: true,\n              exampleSentence: true,', 'imageUrl: true,\n              exampleSentence'],
  ['frontend/lib/types.ts', '  isSaved: boolean;\n  /** Absent on a ' + '\x60compact\x60' + ' listing',
    '  isSaved: boolean;\n  /** Card illustration (/api/word-media/<id>.webp); null for most words. */\n  imageUrl?: string | null;\n  /** Absent on a ' + '\x60compact\x60' + ' listing', 'Card illustration (/api/word-media'],
  ['frontend/components/dictionary/WordDetail.tsx', '    <div className="space-y-5 text-sm">\n',
    '    <div className="space-y-5 text-sm">\n\n      {word.imageUrl && (\n        <div className="flex justify-center">\n          <img\n            src={word.imageUrl}\n            alt={' + '\x60\x24{word.japaneseWord} rasmi\x60' + '}\n            loading="lazy"\n            className="h-40 w-40 rounded-2xl border border-border/50 bg-white object-contain sm:h-48 sm:w-48"\n          />\n        </div>\n      )}\n',
    '{word.imageUrl && ('],
  // helmet sends Cross-Origin-Resource-Policy: same-origin, which blocks the
  // images in the Expo web client (another origin). Public files opt out.
  ['backend/src/app.ts', "  express.static(path.resolve(process.cwd(), 'uploads', 'words'), { maxAge: '30d', fallthrough: false }),\n",
    "  express.static(path.resolve(process.cwd(), 'uploads', 'words'), {\n    maxAge: '30d',\n    fallthrough: false,\n    setHeaders: (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'),\n  }),\n",
    "setHeaders: (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')"],
  // The lesson list loads words in compact mode; carry the image there too.
  ['backend/src/services/vocabulary.service.ts', '    meaning: true,\n    ...savedWords,\n  } as const;',
    '    meaning: true,\n    imageUrl: true,\n    ...savedWords,\n  } as const;', 'imageUrl: true,\n    ...savedWords'],
  ['frontend/components/dictionary/WordCard.tsx', '      <div className="p-4 flex items-center gap-3">\n\n        {/* Word + reading + meaning */}',
    '      <div className="p-4 flex items-center gap-3">\n\n        {/* Card illustration — decorative, the word itself sits beside it */}\n        {word.imageUrl && (\n          <img\n            src={word.imageUrl}\n            alt=""\n            loading="lazy"\n            className="h-14 w-14 shrink-0 rounded-xl border border-border/50 bg-white object-contain"\n          />\n        )}\n\n        {/* Word + reading + meaning */}',
    'Card illustration — decorative'],
];
const out = new Map();
let changed = 0;
for (const [rel, rawAnchor, rawReplacement, installed] of edits) {
  const file = root + '/' + rel;
  let source = out.get(file) ?? fs.readFileSync(file, 'utf8');
  // Some server files were copied from Windows with CRLF endings; match them.
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const anchor = rawAnchor.replace(/\n/g, eol);
  const replacement = rawReplacement.replace(/\n/g, eol);
  if (source.includes(installed.replace(/\n/g, eol))) { out.set(file, source); continue; }
  if (source.split(anchor).length !== 2) throw Error('Anchor missing or ambiguous in ' + rel);
  source = source.replace(anchor, replacement);
  out.set(file, source);
  changed++;
}
if (APPLY) for (const [file, source] of out) fs.writeFileSync(file, source);
console.log(changed ? (APPLY ? 'Word image code installed (' + changed + ' edits)' : 'Word image patch ready (' + changed + ' edits)') : 'Word image code already installed');
`;

async function main() {
  if (process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') throw Error('Unexpected deployment target');
  const ssh = await connect();
  const backend = APP_DIR + '/apps/backend';
  const frontend = APP_DIR + '/apps/frontend';
  const executePatch = async (save) => {
    const r = await ssh.execCommand('node -', { stdin: patch.replace('if (APPLY)', `if (${save})`).replace(/APPLY \?/g, `${save} ?`) });
    if (r.code !== 0) throw Error(r.stderr || 'Patch failed');
    console.log(r.stdout.trim());
    return r.stdout.includes('already installed');
  };
  try {
    const installed = await executePatch(false);
    console.log(`${images.length} images to upload from ${dir}`);
    if (!apply) return;

    if (!installed) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backup = `/var/backups/vocabjp/word-images-${stamp}.tar.gz`;
      await run(ssh, `tar -czf '${backup}' backend/src/app.ts backend/src/services/community.service.ts backend/src/services/vocabulary.service.ts frontend/lib/types.ts frontend/components/dictionary/WordDetail.tsx frontend/components/dictionary/WordCard.tsx backend/dist frontend/.next`, { cwd: APP_DIR + '/apps' });
      console.log(`Backup: ${backup}`);
      try {
        await executePatch(true);
        await run(ssh, `chown vocabjp:vocabjp backend/src/app.ts backend/src/services/community.service.ts backend/src/services/vocabulary.service.ts frontend/lib/types.ts frontend/components/dictionary/WordDetail.tsx frontend/components/dictionary/WordCard.tsx`, { cwd: APP_DIR + '/apps' });
        await run(ssh, 'runuser -u vocabjp -- pnpm build', { cwd: backend });
        await run(ssh, 'runuser -u vocabjp -- pnpm build', { cwd: frontend });
        await run(ssh, 'systemctl restart vocabjp-backend vocabjp-frontend && systemctl is-active vocabjp-backend vocabjp-frontend');
        await run(ssh, 'curl --retry 8 --retry-connrefused --retry-delay 2 --max-time 10 -fsS http://127.0.0.1:4000/api/health');
        await run(ssh, 'curl --retry 8 --retry-connrefused --retry-delay 2 --max-time 20 -fsS -o /dev/null -w "frontend %{http_code}\\n" http://127.0.0.1:3000/dictionary');
      } catch (error) {
        await run(ssh, `tar -xzf '${backup}' && systemctl restart vocabjp-backend vocabjp-frontend`, { cwd: APP_DIR + '/apps' });
        throw error;
      }
    }

    await run(ssh, `mkdir -p '${backend}/uploads/words'`);
    for (const f of images) await ssh.putFile(path.join(dir, f), `${backend}/uploads/words/${f}`);
    await run(ssh, `chown -R vocabjp:vocabjp '${backend}/uploads/words' && chmod 644 '${backend}/uploads/words/'*.webp && ls '${backend}/uploads/words' | wc -l`);
    await run(ssh, `curl -fsS -o /dev/null -w "image %{http_code} %{content_type}\\n" http://127.0.0.1:4000/api/word-media/${images[0]}`);
    console.log('Word images deployed');
  } finally {
    ssh.dispose();
  }
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
