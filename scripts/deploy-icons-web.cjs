/**
 * Deploy the emoji → icon change to production.
 *
 *   node scripts/deploy-icons-web.cjs <dir-with-pre-change-frontend-sources>
 *
 * Web: only the changed/new frontend files are uploaded. Before anything is
 * touched, every changed file on the server is compared with its pre-change
 * local copy, so a server-only edit is never silently overwritten. The site
 * is built in a staging copy, swapped in, and rolled back if it fails.
 *
 * API: the AI tutor's system prompt stops asking for emoji. The two string
 * literals are patched in the compiled file (and the source kept in step), the
 * service restarted, and both restored if the health check fails.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { connect, APP_DIR } = require('./lib/ssh');

const ROOT = path.resolve(__dirname, '..');
const FE = path.join(ROOT, 'apps/frontend');
const ORIGINALS = process.argv[2];

const CHANGED = [
  'components/layout/AppLayoutShell.tsx', 'components/layout/NavBar.tsx', 'components/layout/Footer.tsx',
  'components/layout/MaintenanceScreen.tsx', 'app/auth/login/page.tsx', 'app/auth/register/page.tsx',
  'components/auth/SetupProfileModal.tsx', 'app/page.tsx', 'components/landing/LandingPage.tsx',
  'app/dictionary/users/[username]/page.tsx', 'app/dictionary/words/page.tsx', 'app/dictionary/[bookId]/page.tsx',
  'app/leaderboard/page.tsx', 'app/profile/page.tsx', 'app/profile/saved/page.tsx',
  'components/games/GameResults.tsx', 'components/games/GameSetup.tsx', 'components/games/ShooterResults.tsx',
  'components/games/ShooterCanvas.tsx', 'components/games/BlockBlastGame.tsx', 'app/games/blocks/page.tsx',
  'app/chat/page.tsx', 'lib/senseiVoice.ts', 'app/admin/page.tsx', 'app/admin/users/page.tsx',
  'app/admin/upload/page.tsx', 'app/tools/alifbo/page.tsx', 'app/jlpt/result/[attemptId]/page.tsx',
  'components/auth/OnboardingQuiz.tsx', 'lib/utils.ts',
];
const ADDED = [
  'components/ui/BrandMark.tsx', 'components/ui/LeagueIcon.tsx', 'components/ui/BadgeIcon.tsx', 'public/brand-mark.png',
];

const PROMPT_EDITS = [
  ['ustozingizman 📚 Faqat', 'ustozingizman. Faqat'],
  ['- Emoji kam ishlat: 📚 ✅ 💡 🎌 ❌', "- Emoji ishlatma — javob ekranda ham, ovozli rejimda ham o'qiladi."],
];

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const q = (p) => `'${p.replace(/'/g, `'\\''`)}'`;

async function main() {
  if (!ORIGINALS || !fs.existsSync(ORIGINALS)) throw new Error('Pass the folder holding the pre-change frontend sources');
  if (APP_DIR !== '/var/www/vocabjp' || process.env.DEPLOY_HOST !== '13.140.169.200') throw new Error('Unexpected deployment target');

  const id = crypto.randomBytes(6).toString('hex');
  const stage = `/var/www/edujp-icons-stage-${id}`;
  const backup = `/var/www/edujp-icons-backup-${id}`;
  const ssh = await connect();
  let stopped = false, promoted = false, apiPatched = false;

  async function run(command, cwd = APP_DIR) {
    const result = await ssh.execCommand(command, {
      cwd,
      onStdout: (chunk) => process.stdout.write(chunk.toString()),
      onStderr: (chunk) => process.stderr.write(chunk.toString()),
    });
    if (result.code !== 0) throw new Error(`Remote command failed (${result.code}): ${command}`);
    return result.stdout.trim();
  }
  const quiet = async (command, cwd = APP_DIR) => (await ssh.execCommand(command, { cwd })).stdout.trim();

  try {
    // ── 1. Safety check: the server still holds exactly what we changed from ──
    console.log('Checking server files against the pre-change sources...');
    for (const rel of CHANGED) {
      const remote = await quiet(`sha256sum ${q(`apps/frontend/${rel}`)} | cut -d' ' -f1`);
      const original = sha(fs.readFileSync(path.join(ORIGINALS, rel)));
      if (remote !== original) throw new Error(`Server copy of ${rel} differs from the local original — not overwriting it`);
    }
    for (const rel of ADDED) {
      const exists = await quiet(`test -e ${q(`apps/frontend/${rel}`)} && echo yes || true`);
      if (exists) throw new Error(`${rel} already exists on the server`);
    }
    const geminiJs = 'apps/backend/dist/services/gemini.service.js';
    const geminiTs = 'apps/backend/src/services/gemini.service.ts';
    const js = await quiet(`cat ${geminiJs}`);
    for (const [from] of PROMPT_EDITS) {
      if (!js.includes(from)) throw new Error(`Compiled prompt text not found on server: ${from}`);
    }
    console.log('All checks passed.');

    // ── 2. Build the new website in a staging copy ───────────────────────────
    await run(`mkdir -p ${stage}/apps/frontend ${backup}`);
    await run(`tar --exclude='./node_modules' --exclude='./.next' -cf - . | tar -xf - -C ${stage}/apps/frontend`, `${APP_DIR}/apps/frontend`);
    await run(`ln -s ${APP_DIR}/node_modules ${stage}/node_modules`);
    await run(`ln -s ${APP_DIR}/apps/frontend/node_modules ${stage}/apps/frontend/node_modules`);
    await run(`ln -s ${APP_DIR}/packages ${stage}/packages`);
    await run(`cp package.json pnpm-workspace.yaml ${stage}/`);
    for (const rel of [...CHANGED, ...ADDED]) {
      await run(`mkdir -p ${q(path.posix.dirname(`${stage}/apps/frontend/${rel}`))}`);
      await ssh.putFile(path.join(FE, rel), `${stage}/apps/frontend/${rel}`);
    }
    await run(`chown -R vocabjp:vocabjp ${stage}`);
    console.log('Building production website...');
    await run('sudo -u vocabjp /usr/bin/pnpm build', `${stage}/apps/frontend`);

    // ── 3. Swap the website in ───────────────────────────────────────────────
    await run(`tar --exclude='./node_modules' --exclude='./.next' -cf ${backup}/frontend-source.tar .`, `${APP_DIR}/apps/frontend`);
    await run('systemctl stop vocabjp-frontend');
    stopped = true;
    await run(`mv apps/frontend/.next ${backup}/next`);
    promoted = true;
    for (const rel of [...CHANGED, ...ADDED]) {
      await run(`mkdir -p ${q(path.posix.dirname(`apps/frontend/${rel}`))} && cp -a ${q(`${stage}/apps/frontend/${rel}`)} ${q(`apps/frontend/${rel}`)}`);
    }
    await run(`mv ${stage}/apps/frontend/.next apps/frontend/.next`);
    await run('chown -R vocabjp:vocabjp apps/frontend/.next apps/frontend/app apps/frontend/components apps/frontend/lib apps/frontend/public');
    await run('systemctl start vocabjp-frontend');
    stopped = false;
    await run('systemctl is-active vocabjp-frontend');
    await run('for i in $(seq 1 30); do code=$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3000/); [ "$code" = 200 ] && echo "web 200" && exit 0; sleep 1; done; echo "web not healthy"; exit 1');
    await run('curl -s http://127.0.0.1:3000/brand-mark.png -o /dev/null -w "brand-mark %{http_code}\\n"');
    promoted = false;
    console.log('Website deployed.');

    // ── 4. AI tutor prompt (API) ─────────────────────────────────────────────
    await run(`cp -a ${geminiJs} ${backup}/gemini.service.js && cp -a ${geminiTs} ${backup}/gemini.service.ts`);
    const patch = (src) => PROMPT_EDITS.reduce((s, [from, to]) => s.split(from).join(to), src);
    apiPatched = true;
    const tmpJs = path.join(os.tmpdir(), `gemini-${id}.js`);
    fs.writeFileSync(tmpJs, patch(js));
    await ssh.putFile(tmpJs, geminiJs);
    fs.unlinkSync(tmpJs);
    const ts = await quiet(`cat ${geminiTs}`);
    if (PROMPT_EDITS.every(([from]) => ts.includes(from))) {
      const tmpTs = path.join(os.tmpdir(), `gemini-${id}.ts`);
      fs.writeFileSync(tmpTs, patch(ts));
      await ssh.putFile(tmpTs, geminiTs);
      fs.unlinkSync(tmpTs);
    }
    await run(`chown vocabjp:vocabjp ${geminiJs} ${geminiTs}`);
    await run('systemctl restart vocabjp-backend');
    await run('for i in $(seq 1 30); do curl -fsS http://127.0.0.1:4000/api/health >/dev/null && echo "api healthy" && exit 0; sleep 1; done; echo "api not healthy"; exit 1');
    apiPatched = false;
    await run(`rm -rf ${stage}`);
    console.log(`Done. Rollback snapshot: ${backup}`);
  } catch (error) {
    console.error(`\nFAILED: ${error.message}`);
    if (apiPatched) {
      console.error('Restoring the previous AI prompt.');
      await run(`cp -a ${backup}/gemini.service.js apps/backend/dist/services/gemini.service.js && cp -a ${backup}/gemini.service.ts apps/backend/src/services/gemini.service.ts`);
      await run('systemctl restart vocabjp-backend');
    } else if (promoted) {
      console.error('Restoring the previous production frontend.');
      await run('systemctl stop vocabjp-frontend');
      await run(`if [ -d apps/frontend/.next ]; then mv apps/frontend/.next ${backup}/failed-next; fi`);
      await run(`mv ${backup}/next apps/frontend/.next`);
      await run(`tar -xf ${backup}/frontend-source.tar -C apps/frontend`);
      for (const rel of ADDED) await run(`rm -f ${q(`apps/frontend/${rel}`)}`);
      await run('systemctl start vocabjp-frontend');
      stopped = false;
    } else if (stopped) {
      await run('systemctl start vocabjp-frontend');
    }
    process.exitCode = 1;
  } finally {
    ssh.dispose();
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
