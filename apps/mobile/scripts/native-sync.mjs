import { spawnSync } from 'node:child_process';
import { loadEnv } from 'vite';

const env = loadEnv('production', process.cwd(), 'VITE_');
let apiUrl;
try {
  apiUrl = new URL(env.VITE_API_URL);
} catch {
  console.error('VITE_API_URL to‘liq HTTPS manzil bo‘lishi kerak, masalan https://example.com/api');
  process.exit(1);
}

if (apiUrl.protocol !== 'https:' || apiUrl.pathname.replace(/\/$/, '') !== '/api') {
  console.error('VITE_API_URL HTTPS manzil bo‘lsin va /api bilan tugasin.');
  process.exit(1);
}

for (const [command, args] of [
  ['npm', ['run', 'build']],
  ['npx', ['cap', 'sync']],
]) {
  const executable = process.platform === 'win32' ? `${command}.cmd` : command;
  const result = spawnSync(executable, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.error || result.status !== 0) {
    if (result.error) console.error(result.error.message);
    process.exit(result.status || 1);
  }
}
