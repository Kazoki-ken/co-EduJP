/** Install a Google Play service-account key without copying it into the repo. */
const fs = require('node:fs');
const { connect, APP_DIR } = require('./lib/ssh');

const keyPath = process.argv[2];
const destination = '/etc/vocabjp/google-play-service-account.json';
const backend = `${APP_DIR}/apps/backend`;
const temporary = `/root/.edujp-play-key-${process.pid}.json`;

function assertKeyFile() {
  if (!keyPath || !fs.existsSync(keyPath)) throw new Error('Provide an existing key file path.');
  const key = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  if (key.type !== 'service_account' ||
      !key.client_email?.endsWith('.iam.gserviceaccount.com') ||
      !key.private_key?.includes('BEGIN PRIVATE KEY') ||
      key.token_uri !== 'https://oauth2.googleapis.com/token') {
    throw new Error('The supplied file is not a Google service-account key.');
  }
}

async function checked(ssh, command, options = {}) {
  const result = await ssh.execCommand(command, options);
  if (result.code !== 0) {
    throw new Error(`Remote step failed (${result.code}): ${result.stderr.slice(0, 300)}`);
  }
  return result.stdout.trim();
}

async function main() {
  assertKeyFile();
  if (process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') {
    throw new Error('Unexpected deployment target.');
  }

  const ssh = await connect();
  try {
    await checked(ssh, 'install -d -m 750 -o root -g vocabjp /etc/vocabjp');
    await ssh.putFile(keyPath, temporary);
    await checked(ssh, `chmod 600 '${temporary}' && install -m 600 -o vocabjp -g vocabjp '${temporary}' '${destination}'`);
    await checked(ssh, `rm -f '${temporary}'`);

    // Verify both the service user's file access and Play Console API permission.
    // Never print a token, response body, client email, or key material.
    const accessCheck = String.raw`
const { GoogleAuth } = require('google-auth-library');
(async () => {
  try {
    const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/androidpublisher'] });
    const client = await auth.getClient();
    await client.request({
      url: 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/uz.edujp.app/subscriptions',
      params: { pageSize: 1 },
    });
    console.log('Google Play API access: authorized');
  } catch (error) {
    console.error('Google Play API access failed:', error.response?.status ?? 'connection error');
    process.exitCode = 1;
  }
})();`;
    console.log(await checked(ssh, `runuser -u vocabjp -- env GOOGLE_APPLICATION_CREDENTIALS='${destination}' node -`, {
      cwd: backend, stdin: accessCheck,
    }));

    // Update only the Play credential setting, with an atomic mode-600 rewrite.
    const configure = String.raw`
const fs = require('node:fs');
const file = '.env';
const stat = fs.statSync(file);
const original = fs.readFileSync(file, 'utf8');
const updated = original.split(/\r?\n/)
  .filter(line => !/^(GOOGLE_APPLICATION_CREDENTIALS|GOOGLE_PLAY_SERVICE_ACCOUNT_JSON)=/.test(line))
  .join('\n').replace(/\n*$/, '\n') +
  'GOOGLE_APPLICATION_CREDENTIALS=/etc/vocabjp/google-play-service-account.json\n';
const temporary = '.env.play-update-' + process.pid;
fs.writeFileSync(temporary, updated, { flag: 'wx', mode: 0o600 });
fs.chownSync(temporary, stat.uid, stat.gid);
fs.renameSync(temporary, file);
console.log('Backend credential path configured');`;
    console.log(await checked(ssh, 'node -', { cwd: backend, stdin: configure }));
    await checked(ssh, 'systemctl restart vocabjp-backend');
    console.log('Backend service:', await checked(ssh, 'systemctl is-active vocabjp-backend'));
    await checked(ssh, 'curl --retry 4 --retry-connrefused --retry-delay 2 -fsS http://127.0.0.1:4000/api/health');
    console.log('Backend health: OK');
    const readyCheck = String.raw`
require('dotenv').config();
require('./dist/services/playSubscription.service').assertPlayBillingReady();
console.log('Play billing configuration: ready');`;
    console.log(await checked(ssh, 'runuser -u vocabjp -- node -', { cwd: backend, stdin: readyCheck }));
  } finally {
    await ssh.execCommand(`rm -f '${temporary}'`);
    ssh.dispose();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
