/**
 * Next marks prerendered pages `Cache-Control: s-maxage=31536000`. With no CDN
 * that is harmless today, but the moment one is added it would keep serving a
 * year-old page after every release. This makes nginx answer pages with
 * `no-cache` (browsers revalidate via ETag) while hashed build files under
 * /_next/static keep their year-long immutable caching.
 *
 *   node scripts/deploy-nginx-page-cache.cjs           dry run: prints the change
 *   node scripts/deploy-nginx-page-cache.cjs --apply   backs up, edits, nginx -t, reloads, verifies
 */
const fs = require('node:fs');
const path = require('node:path');
const { connect } = require('./lib/ssh');

const LIVE = '/etc/nginx/sites-available/vocabjp';
const OLD_BLOCK = `    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}`;
const NEW_BLOCK = `    # Hashed build files: cached for a year by Next's own header.
    location /_next/static/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        # Pages change with every release; no shared cache may keep one.
        # add_header here replaces the server-level ones, so they are repeated.
        proxy_hide_header Cache-Control;
        add_header Cache-Control "no-cache" always;
        add_header Strict-Transport-Security "max-age=31536000" always;
        add_header X-Content-Type-Options nosniff always;
        add_header Referrer-Policy strict-origin-when-cross-origin always;
        add_header X-Frame-Options DENY always;
    }
}`;

async function main() {
  if (process.env.DEPLOY_HOST !== '13.140.169.200') throw Error('Unexpected deployment target');
  const apply = process.argv.includes('--apply');
  const ssh = await connect();
  const exec = async (command) => {
    const r = await ssh.execCommand(command);
    if (r.code !== 0) throw Error(`${command}: ${r.stderr || r.stdout}`);
    return r.stdout;
  };
  try {
    const live = await exec(`cat ${LIVE}`);
    if (live.includes('location /_next/static/')) { console.log('Already applied.'); return; }
    // Only the edujp.uz server block; the bare-IP block keeps its own setup.
    const start = live.indexOf('server_name edujp.uz;');
    const at = start < 0 ? -1 : live.indexOf(OLD_BLOCK, start);
    if (at < 0 || live.indexOf(OLD_BLOCK, at + 1) >= 0) throw Error('Live nginx layout differs from the expected one; nothing changed.');
    const candidate = live.slice(0, at) + NEW_BLOCK + live.slice(at + OLD_BLOCK.length);
    if (!apply) { console.log(NEW_BLOCK); console.log('\nDry run. Re-run with --apply.'); return; }

    const stamp = new Date().toISOString().replace(/[-:.]/g, '');
    const backup = `/var/backups/vocabjp/nginx-vocabjp-${stamp}.conf`;
    const tmp = `/tmp/vocabjp-nginx-${stamp}.conf`;
    const localTmp = path.join(require('node:os').tmpdir(), `vocabjp-nginx-${stamp}.conf`);
    fs.writeFileSync(localTmp, candidate);
    await ssh.putFile(localTmp, tmp);
    fs.unlinkSync(localTmp);
    await exec(`cp -p ${LIVE} ${backup} && cat ${tmp} > ${LIVE} && rm -f ${tmp}`);
    const test = await ssh.execCommand('nginx -t');
    if (test.code !== 0) {
      await exec(`cat ${backup} > ${LIVE}`);
      throw Error(`nginx -t failed, restored: ${test.stderr}`);
    }
    await exec('systemctl reload nginx');
    const page = await exec(`curl -sI https://edujp.uz/ | tr -d '\\r' | grep -i '^cache-control'`);
    const css = await exec(`curl -s https://edujp.uz/ | grep -o '/_next/static/css/[^"]*\\.css' | head -1`);
    const asset = css.trim() ? await exec(`curl -sI https://edujp.uz${css.trim()} | tr -d '\\r' | grep -i '^cache-control'`) : '';
    if (!/no-cache/i.test(page) || (asset && !/immutable/i.test(asset))) {
      await exec(`cat ${backup} > ${LIVE} && nginx -t && systemctl reload nginx`);
      throw Error(`Headers not as expected (page: ${page.trim()}, asset: ${asset.trim()}); restored.`);
    }
    console.log(JSON.stringify({ applied: true, backup, page: page.trim(), asset: asset.trim() }, null, 2));
  } finally {
    ssh.dispose();
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
