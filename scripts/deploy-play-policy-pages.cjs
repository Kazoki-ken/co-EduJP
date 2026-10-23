/** Publish the two approved EduJP policy pages without rebuilding the live app. */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { connect, APP_DIR } = require('./lib/ssh');

const HOST = '13.140.169.200';
const LIVE_CONFIG = '/etc/nginx/sites-available/vocabjp';
const PUBLIC_DIR = '/var/www/edujp-policy';
const ANCHOR = '    add_header X-Frame-Options DENY always;\n';
const ROUTES = `
    location = /privacy.html {
        alias ${PUBLIC_DIR}/privacy.html;
        default_type text/html;
        charset utf-8;
    }

    location = /delete-account.html {
        alias ${PUBLIC_DIR}/delete-account.html;
        default_type text/html;
        charset utf-8;
    }
`;

async function main() {
  if (process.env.DEPLOY_HOST !== HOST || APP_DIR !== '/var/www/vocabjp') {
    // lib/ssh loads .env.deploy at import time.
    throw new Error('Unexpected deployment target');
  }
  const ssh = await connect();
  const tmp = `/tmp/edujp-policy-${crypto.randomBytes(6).toString('hex')}`;
  let backup;
  let reloaded = false;
  try {
    const exec = async command => {
      const result = await ssh.execCommand(command);
      if (result.code !== 0) throw new Error(`${command}: ${result.stderr || `exit ${result.code}`}`);
      return result.stdout;
    };
    if ((await exec('id -un')).trim() !== 'root') throw new Error('Expected root deploy account');
    if ((await exec('readlink -f /etc/nginx/sites-enabled/vocabjp')).trim() !== LIVE_CONFIG) {
      throw new Error('Unexpected active Nginx configuration');
    }
    const live = await exec(`cat ${LIVE_CONFIG}`);
    if (!live.includes('server_name edujp.uz;') || !live.includes(ANCHOR)) {
      throw new Error('Live Nginx configuration differs from the expected layout');
    }
    const occurrences = live.split(ANCHOR).length - 1;
    if (occurrences !== 1) throw new Error('Cannot locate unique HTTPS insertion point');
    const candidate = live.includes('location = /privacy.html') ? live : live.replace(ANCHOR, ANCHOR + ROUTES);
    if (!candidate.includes('location = /delete-account.html')) throw new Error('Policy routes are incomplete');

    const pages = ['privacy.html', 'delete-account.html'];
    for (const name of pages) {
      const local = path.resolve(__dirname, '../apps/frontend/public', name);
      if (!fs.existsSync(local)) throw new Error(`Missing local ${name}`);
      await ssh.putFile(local, `${tmp}-${name}`);
    }
    if (candidate !== live) {
      const localCandidate = path.resolve(__dirname, '../infra/vps/nginx-domain.conf');
      // Upload the active config plus the exact routes, preserving server-only settings.
      const candidateTemp = path.resolve(__dirname, '../.nginx-policy-candidate.tmp');
      try {
        fs.writeFileSync(candidateTemp, candidate, { flag: 'wx' });
        await ssh.putFile(candidateTemp, `${tmp}-nginx`);
      } finally {
        if (fs.existsSync(candidateTemp)) fs.unlinkSync(candidateTemp);
      }
      if (!fs.readFileSync(localCandidate, 'utf8').includes('location = /privacy.html')) {
        throw new Error('Local Nginx template is missing policy routes');
      }
    }

    await exec(`install -d -o root -g root -m 0755 ${PUBLIC_DIR}`);
    for (const name of pages) {
      await exec(`install -o root -g root -m 0644 ${tmp}-${name} ${PUBLIC_DIR}/${name}`);
    }
    if (candidate !== live) {
      backup = `${LIVE_CONFIG}.bak-policy-${Date.now()}`;
      await exec(`cp -a ${LIVE_CONFIG} ${backup}`);
      await exec(`install -o root -g root -m 0644 ${tmp}-nginx ${LIVE_CONFIG}`);
      try {
        await exec('nginx -t');
        await exec('systemctl reload nginx');
        reloaded = true;
      } catch (error) {
        await exec(`cp -a ${backup} ${LIVE_CONFIG}`);
        await exec('nginx -t');
        throw error;
      }
    }

    for (const name of pages) {
      const url = `https://edujp.uz/${name}`;
      const html = await exec(`curl --fail --silent --show-error --max-time 15 --resolve edujp.uz:443:127.0.0.1 ${url}`);
      if (!html.includes(name === 'privacy.html' ? 'Maxfiylik siyosati' : 'EduJP hisobini o‘chirish')) {
        throw new Error(`Unexpected response at ${url}`);
      }
      console.log(`Verified ${url}`);
    }
    console.log('Approved EduJP policy pages are live.');
  } catch (error) {
    if (reloaded && backup) {
      try {
        await ssh.execCommand(`cp -a ${backup} ${LIVE_CONFIG}`);
        await ssh.execCommand('nginx -t');
        await ssh.execCommand('systemctl reload nginx');
      } catch (rollbackError) {
        console.error('Nginx rollback failed:', rollbackError.message);
      }
    }
    throw error;
  } finally {
    await ssh.execCommand(`rm -f ${tmp}-privacy.html ${tmp}-delete-account.html ${tmp}-nginx`);
    ssh.dispose();
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
