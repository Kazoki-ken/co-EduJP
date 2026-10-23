const fs = require('node:fs');

function readEnv(path) {
  return Object.fromEntries(
    fs.readFileSync(path, 'utf8').split(/\r?\n/)
      .filter((line) => /^[A-Z_]+=/.test(line))
      .map((line) => {
        const i = line.indexOf('=');
        return [line.slice(0, i), line.slice(i + 1).replace(/^"|"$/g, '')];
      }),
  );
}

async function check(name, token, expectedUsername) {
  const response = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json();
  if (!response.ok || !data.ok) {
    console.log(`${name}_OK=false HTTP=${response.status}`);
    process.exitCode = 1;
    return;
  }
  const username = data.result.username;
  console.log(`${name}_OK=true USERNAME=${username} CONFIG_MATCH=${username.toLowerCase() === expectedUsername.toLowerCase().replace(/^@/, '')}`);
}

async function checkAdminChat(token, chatId) {
  const response = await fetch(
    `https://api.telegram.org/bot${token}/getChat?chat_id=${encodeURIComponent(chatId)}`,
    { signal: AbortSignal.timeout(10000) },
  );
  const data = await response.json();
  console.log(`PAYMENT_ADMIN_CHAT_OK=${Boolean(response.ok && data.ok)} HTTP=${response.status}`);
}

async function main() {
  const app = readEnv('/var/www/vocabjp/apps/backend/.env');
  await check('AUTH', app.TELEGRAM_BOT_TOKEN, app.TELEGRAM_BOT_USERNAME || '');
  await check('PAYMENT', app.PAYMENT_BOT_TOKEN, app.PAYMENT_BOT_USERNAME || '');
  await checkAdminChat(app.PAYMENT_BOT_TOKEN, app.PAYMENT_ADMIN_CHAT_ID);
}

main().catch((error) => {
  console.error(`Bot verification failed: ${error.name}`);
  process.exitCode = 1;
});
