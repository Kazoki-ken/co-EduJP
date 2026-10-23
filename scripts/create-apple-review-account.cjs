/** Prepare a dedicated USER account for Apple review; never print its password. */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { connect, APP_DIR } = require('./lib/ssh');

async function main() {
  if (APP_DIR !== '/var/www/vocabjp' || process.env.DEPLOY_HOST !== '13.140.169.200') throw Error('Unexpected deployment target');
  const credentialsPath = path.resolve(__dirname, '../.env.apple-review');
  const email = 'apple-review@edujp.uz', username = 'KitsuGOAppleReview';
  if (!fs.existsSync(credentialsPath)) fs.writeFileSync(credentialsPath,
    `APPLE_REVIEW_EMAIL=${email}\nAPPLE_REVIEW_USERNAME=${username}\nAPPLE_REVIEW_PASSWORD=KitsuGO-${crypto.randomBytes(24).toString('base64url')}\n`,
    { flag: 'wx', mode: 0o600 });
  const values = Object.fromEntries(fs.readFileSync(credentialsPath, 'utf8').trim().split(/\r?\n/).map(line => { const at = line.indexOf('='); return [line.slice(0, at), line.slice(at + 1)]; }));
  if (values.APPLE_REVIEW_EMAIL !== email || values.APPLE_REVIEW_USERNAME !== username || !values.APPLE_REVIEW_PASSWORD) throw Error('Unexpected reviewer credentials');
  const ssh = await connect();
  try {
    const directory = await ssh.execCommand('systemctl show vocabjp-backend -p WorkingDirectory --value');
    const backend = directory.stdout.trim();
    if (directory.code || !backend.startsWith(APP_DIR + '/') || !backend.endsWith('/apps/backend') || backend.includes('..')) throw Error('Unexpected active backend');
    const result = await ssh.execCommand('node -', { cwd: backend, stdin: `
      require('dotenv').config({ path: '.env' });
      const { PrismaClient } = require('@prisma/client'), bcrypt = require('bcryptjs');
      const db = new PrismaClient();
      const email = ${JSON.stringify(email)}, username = ${JSON.stringify(username)}, password = ${JSON.stringify(values.APPLE_REVIEW_PASSWORD)};
      (async () => {
        let user = await db.user.findUnique({ where: { email }, select: { id: true, username: true, passwordHash: true, role: true } });
        if (user) {
          if (user.username !== username || user.role !== 'USER' || !user.passwordHash || !await bcrypt.compare(password, user.passwordHash)) throw Error('Reviewer account differs; do not overwrite it');
        } else {
          const passwordHash = await bcrypt.hash(password, 12);
          const expiresAt = new Date(Date.now() + 180 * 86400000);
          user = await db.$transaction(async tx => {
            const created = await tx.user.create({ data: { email, username, passwordHash, role: 'USER', tier: 'PREMIUM', premiumUntil: expiresAt, profile: { create: {} } }, select: { id: true, username: true, role: true } });
            await tx.premiumGrant.create({ data: { userId: created.id, source: 'ADMIN', expiresAt, externalId: 'apple-review-demo-access', note: 'Dedicated Apple beta/app reviewer demo. No payment or Apple transaction.' } });
            return created;
          });
        }
        const login = await fetch('http://127.0.0.1:4000/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: username, password }) });
        if (!login.ok) throw Error('Review login failed: HTTP ' + login.status);
        const auth = await login.json();
        if (!auth.accessToken) throw Error('Review token missing');
        const response = await fetch('http://127.0.0.1:4000/api/auth/me', { headers: { authorization: 'Bearer ' + auth.accessToken } });
        const profile = await response.json();
        if (!response.ok || profile.user?.email !== email || profile.user?.role !== 'USER' || profile.user?.tier !== 'PREMIUM') throw Error('Review access verification failed');
        console.log(JSON.stringify({ email, username, role: 'USER', premium: true, loginVerified: true }));
      })().catch(error => {
        const known = ['Reviewer account differs; do not overwrite it', 'Review token missing', 'Review access verification failed'];
        console.error(JSON.stringify({ code: /^P[0-9]{4}$/.test(error.code || '') ? error.code : null, stage: known.includes(error.message) || /^Review login failed: HTTP [0-9]{3}$/.test(error.message) ? error.message : 'Database account setup' }));
        process.exitCode = 1;
      }).finally(() => db.$disconnect());
    ` });
    if (result.code) {
      let diagnostic;
      try { diagnostic = JSON.parse(result.stderr.trim()); } catch { /* Do not expose unclassified output. */ }
      throw Error('Reviewer setup failed: ' + (diagnostic ? JSON.stringify({ code: diagnostic.code, stage: diagnostic.stage }) : 'private remote output withheld'));
    }
    const report = { checkedAt: new Date().toISOString(), ...JSON.parse(result.stdout.trim()), credentials: 'Stored locally in gitignored .env.apple-review; not yet shared with Apple.' };
    const reportPath = path.resolve(__dirname, '../artifacts/apple/reviewer-account.json');
    fs.mkdirSync(path.dirname(reportPath), { recursive: true });
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report));
  } finally { ssh.dispose(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
