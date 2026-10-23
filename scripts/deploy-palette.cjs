/** Deploy only the White / Matcha Green palette, preserving server features. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { connect, APP_DIR } = require('./lib/ssh');

async function main() {
  if (APP_DIR !== '/var/www/vocabjp' || process.env.DEPLOY_HOST !== '13.140.169.200') throw new Error('Unexpected deployment target');
  const id = crypto.randomBytes(6).toString('hex');
  const stage = `/var/www/edujp-palette-stage-${id}`;
  const backup = `/var/www/edujp-palette-backup-${id}`;
  const ssh = await connect();
  let stopped = false, promoted = false;
  async function run(command, cwd = APP_DIR) {
    const result = await ssh.execCommand(command, {
      cwd,
      onStdout: chunk => process.stdout.write(chunk.toString()),
      onStderr: chunk => process.stderr.write(chunk.toString()),
    });
    if (result.code !== 0) throw new Error(`Remote command failed (${result.code}): ${command}`);
    return result.stdout.trim();
  }
  try {
    await run(`mkdir -p ${stage}/apps/frontend ${backup}`);
    await run(`tar --exclude='./node_modules' --exclude='./.next' -cf - . | tar -xf - -C ${stage}/apps/frontend`, `${APP_DIR}/apps/frontend`);
    await run(`ln -s ${APP_DIR}/node_modules ${stage}/node_modules`);
    await run(`ln -s ${APP_DIR}/apps/frontend/node_modules ${stage}/apps/frontend/node_modules`);
    await run(`ln -s ${APP_DIR}/packages ${stage}/packages`);
    await run(`cp package.json pnpm-workspace.yaml ${stage}/`);
    await ssh.putFile(path.resolve(__dirname, 'lib/matcha-palette.cjs'), `${stage}/recolor.cjs`);
    await run(`node ${stage}/recolor.cjs ${stage}/apps/frontend`);
    await ssh.putFile(path.resolve(__dirname, 'lib/premium-palette.cjs'), `${stage}/premium.cjs`);
    await run(`node ${stage}/premium.cjs ${stage}/apps/frontend`);
    for (const file of ['app/globals.css', 'tailwind.config.ts']) {
      await ssh.putFile(path.resolve(__dirname, '../apps/frontend', file), `${stage}/apps/frontend/${file}`);
    }
    await run(`chown -R vocabjp:vocabjp ${stage}`);
    console.log('Building production website with the new palette...');
    await run('sudo -u vocabjp /usr/bin/pnpm build', `${stage}/apps/frontend`);
    await run(`tar --exclude='./node_modules' --exclude='./.next' -cf ${backup}/frontend-source.tar .`, `${APP_DIR}/apps/frontend`);
    await run('systemctl stop vocabjp-frontend');
    stopped = true;
    await run(`mv apps/frontend/.next ${backup}/next`);
    promoted = true;
    await run(`cp -a ${stage}/apps/frontend/app ${stage}/apps/frontend/components ${stage}/apps/frontend/lib ${stage}/apps/frontend/public apps/frontend/`);
    await run(`cp -a ${stage}/apps/frontend/tailwind.config.ts apps/frontend/tailwind.config.ts`);
    await run(`mv ${stage}/apps/frontend/.next apps/frontend/.next`);
    await run('chown -R vocabjp:vocabjp apps/frontend/.next apps/frontend/app apps/frontend/components apps/frontend/lib apps/frontend/public apps/frontend/tailwind.config.ts');
    await run('systemctl start vocabjp-frontend');
    stopped = false;
    await run('systemctl is-active vocabjp-frontend');
    console.log(`Palette deployed to https://edujp.uz. Rollback snapshot: ${backup}`);
  } catch (error) {
    if (promoted) {
      console.error('Restoring the previous production frontend.');
      await run('systemctl stop vocabjp-frontend');
      await run(`if [ -d apps/frontend/.next ]; then mv apps/frontend/.next ${backup}/failed-next; fi`);
      await run(`mv ${backup}/next apps/frontend/.next`);
      await run(`tar -xf ${backup}/frontend-source.tar -C apps/frontend`);
      await run('systemctl start vocabjp-frontend');
      stopped = false;
    } else if (stopped) {
      await run('systemctl start vocabjp-frontend');
    }
    throw error;
  } finally {
    ssh.dispose();
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
