// Sorts topics by their lesson number on the live API (1, 2, … 10 instead of
// 1, 10, 11, … 2). Patches only the two topic listings in the server's
// vocabulary.service.ts, rebuilds there, and rolls back if the API fails.
//
//   node scripts/deploy-topic-order.cjs           # dry run: checks the anchors
//   node scripts/deploy-topic-order.cjs --apply
const { connect, run, APP_DIR } = require('./lib/ssh');

const apply = process.argv.includes('--apply');
const patch = String.raw`
const fs = require('node:fs');
const file = '/var/www/vocabjp/apps/backend/src/services/vocabulary.service.ts';
let source = fs.readFileSync(file, 'utf8');
const installed = 'const byLessonName';
if (source.includes(installed)) {
  console.log('Topic order patch already installed');
  process.exit(0);
}
const helper = [
  '/**',
  ' * Topic names carry lesson numbers ("2-dars", "10-dars"). The database sorts',
  ' * them as text, which put 10-dars before 2-dars; compare numerically instead.',
  ' */',
  "const byLessonName = (a: { name: string }, b: { name: string }): number =>",
  "  a.name.localeCompare(b.name, 'uz', { numeric: true, sensitivity: 'base' });",
  '',
  '',
].join('\n');
const anchor = 'export const listTopics = async';
if (source.split(anchor).length !== 2) throw Error('listTopics anchor missing or ambiguous');
const call = 'return withSavedFlag(topics, userId);';
if (source.split(call).length !== 3) throw Error('expected exactly two topic listings');
source = source.replace(anchor, helper + anchor).split(call).join('return withSavedFlag(topics.sort(byLessonName), userId);');
if (APPLY) fs.writeFileSync(file, source);
console.log(APPLY ? 'Topic order patch installed' : 'Topic order patch ready');
`;

async function main() {
  if (process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') throw Error('Unexpected deployment target');
  const ssh = await connect();
  const backend = APP_DIR + '/apps/backend';
  const executePatch = async (save) => {
    const r = await ssh.execCommand('node -', { stdin: patch.replace('if (APPLY)', `if (${save})`).replace('console.log(APPLY ?', `console.log(${save} ?`) });
    if (r.code !== 0) throw Error(r.stderr || 'Patch failed');
    console.log(r.stdout);
  };
  try {
    await executePatch(false);
    if (!apply) return;
    const backup = '/var/backups/vocabjp/topic-order-' + new Date().toISOString().replace(/[:.]/g, '-') + '.tar.gz';
    await run(ssh, `tar -czf '${backup}' src/services/vocabulary.service.ts dist`, { cwd: backend });
    console.log(`Backup: ${backup}`);
    try {
      await executePatch(true);
      await run(ssh, `chown vocabjp:vocabjp '${backend}/src/services/vocabulary.service.ts'`);
      await run(ssh, 'runuser -u vocabjp -- pnpm build', { cwd: backend });
      await run(ssh, 'systemctl restart vocabjp-backend && systemctl is-active vocabjp-backend');
      await run(ssh, 'curl --retry 5 --retry-connrefused --retry-delay 1 --max-time 10 -fsS http://127.0.0.1:4000/api/health');
      console.log('Topic order deployed');
    } catch (error) {
      await run(ssh, `tar -xzf '${backup}' && systemctl restart vocabjp-backend`, { cwd: backend });
      throw error;
    }
  } finally {
    ssh.dispose();
  }
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
