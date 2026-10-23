/** Create a dedicated, auditable Google Play review account on the EduJP VPS. */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { connect, APP_DIR } = require('./lib/ssh');

const credentialsPath = path.resolve(__dirname, '../.env.play-review');
const email = 'play-review@edujp.uz';
const username = 'EduJPPlayReview';

async function main() {
  if (process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') {
    throw new Error('Unexpected deployment target');
  }
  if (!fs.existsSync(credentialsPath)) {
    const password = `EduJP-${crypto.randomBytes(21).toString('base64url')}`;
    fs.writeFileSync(credentialsPath, `PLAY_REVIEW_EMAIL=${email}\nPLAY_REVIEW_USERNAME=${username}\nPLAY_REVIEW_PASSWORD=${password}\n`, { flag: 'wx', mode: 0o600 });
  }
  const values = Object.fromEntries(fs.readFileSync(credentialsPath, 'utf8').trim().split(/\r?\n/).map(line => {
    const at = line.indexOf('=');
    return [line.slice(0, at), line.slice(at + 1)];
  }));
  if (values.PLAY_REVIEW_EMAIL !== email || values.PLAY_REVIEW_USERNAME !== username || !values.PLAY_REVIEW_PASSWORD) {
    throw new Error('Unexpected local reviewer credentials file');
  }
  const ssh = await connect();
  try {
    const source = `
require('dotenv').config({ path: '.env' });
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();
const email = ${JSON.stringify(email)};
const username = ${JSON.stringify(username)};
const password = ${JSON.stringify(values.PLAY_REVIEW_PASSWORD)};
(async () => {
  let user = await prisma.user.findUnique({ where: { email }, select: { id: true, username: true, passwordHash: true, tier: true, premiumUntil: true } });
  if (user) {
    if (user.username !== username || !user.passwordHash || !await bcrypt.compare(password, user.passwordHash) || user.tier !== 'PREMIUM' || user.premiumUntil !== null) {
      throw new Error('Reviewer email exists with different credentials or access');
    }
  } else {
    const hash = await bcrypt.hash(password, 12);
    user = await prisma.$transaction(async tx => {
      const created = await tx.user.create({
        data: { username, email, passwordHash: hash, tier: 'PREMIUM', premiumUntil: null,
          profile: { create: { streak: 0, lastLoginDate: new Date() } } },
        select: { id: true, username: true, tier: true, premiumUntil: true },
      });
      await tx.premiumGrant.create({ data: { userId: created.id, tier: 'PREMIUM', source: 'ADMIN', note: 'Google Play reviewer demo access; no purchase.' } });
      return created;
    });
  }
  const login = await fetch('http://127.0.0.1:4000/api/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!login.ok) throw new Error('Demo login failed: HTTP ' + login.status);
  const auth = await login.json();
  if (!auth.accessToken) throw new Error('Demo login returned no access token');
  const response = await fetch('http://127.0.0.1:4000/api/auth/me', { headers: { authorization: 'Bearer ' + auth.accessToken } });
  if (!response.ok) throw new Error('Demo profile failed: HTTP ' + response.status);
  const profile = await response.json();
  if (profile.user?.tier !== 'PREMIUM' || profile.user?.email !== email) throw new Error('Demo Premium access was not confirmed');
  console.log(JSON.stringify({ email, username, premium: true, loginVerified: true }));
})().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
`;
    const result = await ssh.execCommand('node -', { cwd: `${APP_DIR}/apps/backend`, stdin: source });
    if (result.code !== 0) throw new Error(result.stderr || `Remote account setup failed (${result.code})`);
    console.log(result.stdout.trim());
    console.log(`Credentials saved in ${credentialsPath}`);
  } finally {
    ssh.dispose();
  }
}

main().catch(error => { console.error(error.message); process.exit(1); });
