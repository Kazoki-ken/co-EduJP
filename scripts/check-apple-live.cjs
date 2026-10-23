/** Read-only production Apple preflight. Never print secrets or customer records. */
const fs = require('node:fs');
const path = require('node:path');
const { connect, APP_DIR } = require('./lib/ssh');

async function main() {
  const ssh = await connect();
  let server;
  try {
    const directory = await ssh.execCommand('systemctl show vocabjp-backend -p WorkingDirectory --value');
    const backend = directory.stdout.trim();
    if (directory.code || !backend.startsWith(APP_DIR + '/') || !backend.endsWith('/apps/backend') || backend.includes('..')) throw Error('Unexpected backend service directory');
    const result = await ssh.execCommand('node -', { cwd: backend, stdin: `
      const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
      const { execFileSync } = require('node:child_process');
      require('dotenv').config({ path: path.join(process.cwd(), '.env') });
      const missing = [];
      for (const name of ['APPLE_TEAM_ID', 'APPLE_SIGNIN_KEY_ID', 'APPLE_IAP_KEY_ID', 'APPLE_IAP_ISSUER_ID']) if (!process.env[name]?.trim()) missing.push(name);
      for (const prefix of ['APPLE_SIGNIN', 'APPLE_IAP']) {
        try {
          const filename = process.env[prefix + '_PRIVATE_KEY_PATH'];
          const key = crypto.createPrivateKey(filename ? fs.readFileSync(filename) : process.env[prefix + '_PRIVATE_KEY']?.replace(/\\\\n/g, '\\n'));
          if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails?.namedCurve !== 'prime256v1') throw Error('Invalid ES256 key');
        } catch { missing.push(prefix + '_PRIVATE_KEY'); }
      }
      if (!/^[a-f0-9]{64}$/i.test(process.env.APPLE_TOKEN_ENCRYPTION_KEY || '')) missing.push('APPLE_TOKEN_ENCRYPTION_KEY');
      if (process.env.APPLE_APP_ID !== '6823886636') missing.push('APPLE_APP_ID');
      if (process.env.APPLE_BUNDLE_ID !== 'uz.edujp.app') missing.push('APPLE_BUNDLE_ID');
      if (process.env.APPLE_ALLOW_SANDBOX !== 'true') missing.push('APPLE_ALLOW_SANDBOX (required for TestFlight)');
      for (const name of ['AppleRootCA-G2.cer', 'AppleRootCA-G3.cer']) {
        try { if (!new crypto.X509Certificate(fs.readFileSync(path.join('certs', name))).ca) throw Error('Invalid root'); }
        catch { missing.push('certs/' + name); }
      }
      const serviceActive = execFileSync('systemctl', ['is-active', 'vocabjp-backend'], { encoding: 'utf8' }).trim() === 'active';
      console.log(JSON.stringify({ serviceActive, missing, billingCodePresent: fs.existsSync('dist/apple/store.js'), sandboxEnabled: process.env.APPLE_ALLOW_SANDBOX === 'true' }));
    ` });
    if (result.code) throw Error('Remote configuration check failed; private output withheld');
    server = JSON.parse(result.stdout.trim());
  } finally { ssh.dispose(); }
  const checks = [];
  for (const [url, options, expected] of [
    ['/api/health', {}, 200],
    ['/api/premium/apple/account', {}, 401],
    ['/api/premium/apple/notifications', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ signedPayload: 'invalid-notification-for-readiness-check' }) }, 401],
  ]) {
    const response = await fetch('https://edujp.uz' + url, { ...options, signal: AbortSignal.timeout(15000) });
    checks.push({ path: url, status: response.status, passed: response.status === expected });
    await response.arrayBuffer();
  }
  const report = { checkedAt: new Date().toISOString(), server, checks, passed: server.serviceActive && server.billingCodePresent && !server.missing.length && checks.every(c => c.passed), scope: 'Server configuration and HTTP boundaries only; real native purchase still required.' };
  const destination = path.resolve(__dirname, '../artifacts/apple/current-live-check.json');
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (!report.passed) process.exitCode = 1;
}
main().catch(() => { console.error('Apple live check failed; private values withheld.'); process.exitCode = 1; });
