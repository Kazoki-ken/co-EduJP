#!/usr/bin/env node
/**
 * KitsuGO deploy to the VPS (backend + web). Ships the COMMITTED code only.
 *
 *   pnpm release            build a release on the server, migrate, switch, health-check (auto-rollback)
 *   pnpm release:setup     first time / re-provision: packages, Postgres, systemd units, nginx, backups
 *   pnpm release:status    services, health and disk on the server
 *
 * Connection: DEPLOY_HOST (default 77.216.193.48), DEPLOY_USER (root) and
 * DEPLOY_SSH_KEY (~/.ssh/edujp_vps) — from the environment or .env.deploy.
 * The same script runs in GitHub Actions (.github/workflows/deploy.yml).
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const envFile = path.join(root, '.env.deploy');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"]*)"?\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
}
const HOST = process.env.DEPLOY_HOST || '77.216.193.48';
const USER = process.env.DEPLOY_USER || 'root';
const KEY = process.env.DEPLOY_SSH_KEY || path.join(os.homedir(), '.ssh', 'edujp_vps');
const target = `${USER}@${HOST}`;
const sshOpts = ['-i', KEY, '-o', 'StrictHostKeyChecking=accept-new', '-o', 'ServerAliveInterval=30', '-o', 'BatchMode=yes'];

const ssh = (cmd) => {
  const r = spawnSync('ssh', [...sshOpts, target, cmd], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`remote command failed (${r.status}): ${cmd.slice(0, 80)}`);
};
const scp = (files, dest) => {
  const r = spawnSync('scp', [...sshOpts, ...files, `${target}:${dest}`], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('scp failed');
};
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const infra = (f) => path.join(root, 'infra', 'vps', f);

function setup() {
  scp([infra('setup-server.sh'), infra('release.sh'), infra('backup-vocabjp.sh'), infra('vocabjp-backend.service'),
    infra('vocabjp-frontend.service'), infra('vocabjp-backup.service'), infra('vocabjp-backup.timer'), infra('nginx-domain.conf')], '/tmp/');
  ssh([
    'set -e',
    'bash /tmp/setup-server.sh',
    'install -m 755 /tmp/release.sh /usr/local/sbin/kitsugo-release',
    'install -m 755 /tmp/backup-vocabjp.sh /usr/local/sbin/backup-vocabjp',
    'install -m 644 /tmp/vocabjp-backend.service /tmp/vocabjp-frontend.service /tmp/vocabjp-backup.service /tmp/vocabjp-backup.timer /etc/systemd/system/',
    'systemctl daemon-reload',
    'systemctl enable vocabjp-backend vocabjp-frontend vocabjp-backup.timer',
    'systemctl start vocabjp-backup.timer',
    'install -m 644 /tmp/nginx-domain.conf /etc/nginx/sites-available/kitsugo',
    // certbot rewrites the live file; only seed it once.
    '[ -e /etc/nginx/sites-enabled/kitsugo ] || ln -s /etc/nginx/sites-available/kitsugo /etc/nginx/sites-enabled/kitsugo',
    'rm -f /etc/nginx/sites-enabled/default',
    'nginx -t && systemctl reload nginx',
  ].join(' && '));
}

function release() {
  const sha = git('rev-parse', '--short', 'HEAD');
  const dirty = git('status', '--porcelain', '--untracked-files=no');
  if (dirty) console.warn('\n⚠️  Uncommitted changes are NOT deployed (only the last commit is):\n' + dirty + '\n');
  const archive = path.join(os.tmpdir(), `kitsugo-${sha}.tar.gz`);
  // Only what the server builds: backend, web, shared types, workspace files.
  execFileSync('git', ['archive', '--format=tar.gz', '-o', archive, 'HEAD',
    'package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', '.npmrc', 'tsconfig.json',
    'apps/backend', 'apps/frontend', 'packages/shared', 'apps/expo-preview/package.json', 'apps/mobile/package.json'], { cwd: root });
  console.log(`Uploading ${sha} (${(fs.statSync(archive).size / 1e6).toFixed(1)} MB) to ${HOST}`);
  scp([archive, infra('release.sh')], '/tmp/');
  fs.rmSync(archive);
  ssh(`install -m 755 /tmp/release.sh /usr/local/sbin/kitsugo-release && /usr/local/sbin/kitsugo-release /tmp/kitsugo-${sha}.tar.gz ${sha}`);
}

function status() {
  ssh('systemctl --no-pager -l status vocabjp-backend vocabjp-frontend nginx postgresql | grep -E "●|Active:"; ' +
    'echo; curl -fsS http://127.0.0.1:4000/api/health; echo; readlink -f /var/www/vocabjp/current; df -h / | tail -1; ' +
    'systemctl list-timers vocabjp-backup.timer --no-pager | head -2');
}

const mode = process.argv.find((a) => a.startsWith('--')) || '--release';
try {
  if (mode === '--setup') setup();
  else if (mode === '--status') status();
  else if (mode === '--release') release();
  else throw new Error(`Unknown option ${mode}`);
} catch (e) {
  console.error('\n❌', e.message);
  process.exit(1);
}
