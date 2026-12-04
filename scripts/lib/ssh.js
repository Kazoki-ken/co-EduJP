/**
 * Shared SSH connector for the server data scripts (lesson import, word
 * updates, images). Same connection as scripts/deploy-vps.cjs:
 *
 *   VPS_HOST      default 77.216.193.48 (edujp.uz)
 *   VPS_USER      default root
 *   VPS_SSH_KEY   default ~/.ssh/edujp_vps
 *   VPS_APP_DIR   default /var/www/vocabjp/current (the live release)
 *
 * The old .env.deploy (DEPLOY_*, password login) belongs to the previous
 * server and is deliberately not read.
 */
const os = require('os');
const path = require('path');
const { NodeSSH } = require('node-ssh');

const HOST = process.env.VPS_HOST || '77.216.193.48';
const USER = process.env.VPS_USER || 'root';
const KEY = process.env.VPS_SSH_KEY || path.join(os.homedir(), '.ssh', 'edujp_vps');
const APP_DIR = process.env.VPS_APP_DIR || '/var/www/vocabjp/current';

/** Opens an SSH connection with the deploy key. */
async function connect() {
  const ssh = new NodeSSH();
  await ssh.connect({ host: HOST, username: USER, privateKeyPath: KEY, readyTimeout: 20000 });
  return ssh;
}

/** Runs a command remotely, streaming output, and throws on a non-zero exit code. */
async function run(ssh, command, options = {}) {
  const cwd = options.cwd ?? APP_DIR;
  console.log(`\n$ (${cwd}) ${command}`);

  const result = await ssh.execCommand(command, {
    cwd,
    onStdout: (chunk) => process.stdout.write(chunk.toString('utf8')),
    onStderr: (chunk) => process.stderr.write(chunk.toString('utf8')),
  });

  if (result.code !== 0 && !options.allowFailure) {
    throw new Error(`Command failed (exit ${result.code}): ${command}`);
  }
  return result;
}

module.exports = { connect, run, APP_DIR, HOST };
