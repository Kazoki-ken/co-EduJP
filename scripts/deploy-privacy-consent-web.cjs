/** Deploy only the approved privacy consent UI to the EduJP website. */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { connect, APP_DIR } = require('./lib/ssh');

const expected = {
  'apps/frontend/app/auth/register/page.tsx': '8a00588815941b9021eb51a67dba45d584d4ef6515a1aab5987ee1042d6275a1',
  'apps/frontend/components/layout/Footer.tsx': 'bb4d3eec60b8e4618982927f52f0dd01f9c94b13a676ab0acca279c0d8f5963c',
};

async function main() {
  if (process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') {
    throw new Error('Unexpected deployment target');
  }
  const ssh = await connect();
  const id = crypto.randomBytes(6).toString('hex');
  const backup = `/var/www/edujp-privacy-web-backup-${id}`;
  const staged = `/tmp/edujp-privacy-web-${id}`;
  let changed = false;
  let restartAttempted = false;

  async function run(command, options = {}) {
    const result = await ssh.execCommand(command, {
      cwd: APP_DIR,
      onStdout: options.stream ? chunk => process.stdout.write(chunk.toString('utf8')) : undefined,
      onStderr: options.stream ? chunk => process.stderr.write(chunk.toString('utf8')) : undefined,
    });
    if (result.code !== 0) throw new Error(result.stderr || `Command failed (${result.code}): ${command}`);
    return result.stdout.trim();
  }

  try {
    if (await run('id -un') !== 'root') throw new Error('Expected root deploy account');
    for (const [file, hash] of Object.entries(expected)) {
      const actual = (await run(`sha256sum ${file}`)).split(/\s+/)[0];
      if (actual !== hash) throw new Error(`Remote file changed since review: ${file}`);
    }
    await run(`install -d -o root -g root -m 0700 ${backup}`);
    await run(`cp -a apps/frontend/.next ${backup}/next`);
    for (const [file] of Object.entries(expected)) {
      const local = path.resolve(__dirname, '..', file);
      if (!fs.existsSync(local)) throw new Error(`Missing local file: ${file}`);
      await run(`cp -a ${file} ${backup}/${path.basename(file)}.bak`);
      await ssh.putFile(local, `${staged}-${path.basename(file)}`);
    }
    await run(`install -o vocabjp -g vocabjp -m 0644 ${staged}-page.tsx apps/frontend/app/auth/register/page.tsx`);
    await run(`install -o vocabjp -g vocabjp -m 0644 ${staged}-Footer.tsx apps/frontend/components/layout/Footer.tsx`);
    changed = true;
    console.log('Building EduJP frontend...');
    await run('sudo -u vocabjp /usr/bin/pnpm --filter frontend build', { stream: true });
    restartAttempted = true;
    await run('systemctl restart vocabjp-frontend');
    if (await run('systemctl is-active vocabjp-frontend') !== 'active') throw new Error('Frontend service is inactive');
    await run('curl --fail --silent --show-error --max-time 20 http://127.0.0.1:3000/auth/register > /dev/null');
    await run('curl --fail --silent --show-error --max-time 20 https://edujp.uz/privacy.html > /dev/null');
    console.log('Privacy consent and footer links are live at https://edujp.uz.');
    console.log(`Rollback snapshot: ${backup}`);
  } catch (error) {
    if (changed) {
      console.error('Deployment failed; restoring previous frontend...');
      try {
        await run(`cp -a ${backup}/page.tsx.bak apps/frontend/app/auth/register/page.tsx`);
        await run(`cp -a ${backup}/Footer.tsx.bak apps/frontend/components/layout/Footer.tsx`);
        await run(`if [ -d apps/frontend/.next ]; then mv apps/frontend/.next ${backup}/failed-next; fi`);
        await run(`cp -a ${backup}/next apps/frontend/.next`);
        if (restartAttempted) await run('systemctl restart vocabjp-frontend');
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError.message);
      }
    }
    throw error;
  } finally {
    await ssh.execCommand(`rm -f ${staged}-page.tsx ${staged}-Footer.tsx`);
    ssh.dispose();
  }
}

main().catch(error => { console.error(error.message); process.exit(1); });
