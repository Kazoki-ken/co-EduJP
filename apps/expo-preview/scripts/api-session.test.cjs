const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const compiled = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/lib/api.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
function deferred() { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; }
function app(fetch, storageOverride = {}) {
  let saved = null;
  const storage = { setItemAsync: async (_key, value) => { saved = value; }, getItemAsync: async () => saved, deleteItemAsync: async () => { saved = null; }, ...storageOverride };
  const exports = {};
  vm.runInNewContext(compiled, { exports, process: { env: { EXPO_PUBLIC_API_URL: 'https://example.invalid/api' } }, require: name => name === 'react-native' ? { Platform: { OS: 'android' } } : storage, fetch, Response, FormData, AbortController, setTimeout, clearTimeout });
  return exports;
}
const ok = value => new Response(JSON.stringify(value), { status: 200 });
const replaced = () => new Response(JSON.stringify({ error: 'Session replaced', code: 'SESSION_REPLACED' }), { status: 401 });
test('a delayed old-session 401 cannot clear a new account login', async () => {
  const pending = deferred(), sent = deferred();
  const client = app(async () => { sent.resolve(); return pending.promise; });
  let ended = 0; client.onSessionEnded(() => ended++);
  await client.saveTokens({ accessToken: 'old-access', refreshToken: 'old-refresh' });
  const request = client.api('/auth/me'); await sent.promise;
  await client.saveTokens({ accessToken: 'new-access', refreshToken: 'new-refresh' }); pending.resolve(replaced());
  await assert.rejects(request, /Session replaced/);
  assert.equal(await client.authorizedToken(), 'new-access'); assert.equal(await client.storedRefreshToken(), 'new-refresh'); assert.equal(ended, 0);
});
test('a delayed refresh failure cannot clear a newer login', async () => {
  const pending = deferred(), sent = deferred(); const client = app(async () => { sent.resolve(); return pending.promise; });
  await client.saveTokens({ accessToken: 'old-access', refreshToken: 'old-refresh' });
  const request = client.refreshAccessToken(); await sent.promise;
  await client.saveTokens({ accessToken: 'new-access', refreshToken: 'new-refresh' }); pending.resolve(replaced());
  await assert.rejects(request, /Session replaced/); assert.equal(await client.authorizedToken(), 'new-access');
});
test('a delayed successful refresh cannot overwrite a newer login', async () => {
  const pending = deferred(), sent = deferred(); const client = app(async () => { sent.resolve(); return pending.promise; });
  await client.saveTokens({ accessToken: 'old-access', refreshToken: 'old-refresh' }); const request = client.refreshAccessToken(); await sent.promise;
  await client.saveTokens({ accessToken: 'new-access', refreshToken: 'new-refresh' }); pending.resolve(ok({ accessToken: 'stale-access', refreshToken: 'stale-refresh' }));
  assert.equal(await request, 'new-access'); assert.equal(await client.storedRefreshToken(), 'new-refresh');
});
test('current replaced session is cleared once without attempting refresh', async () => {
  let requests = 0, ended = 0; const client = app(async () => { requests++; return replaced(); });
  client.onSessionEnded(() => ended++); await client.saveTokens({ accessToken: 'old', refreshToken: 'old-refresh' });
  await assert.rejects(client.api('/auth/session'), /Session replaced/); assert.equal(await client.storedRefreshToken(), null); assert.equal(ended, 1); assert.equal(requests, 1);
});
test('storage failure removes unusable access credentials', async () => {
  const client = app(async () => ok({}), { setItemAsync: async () => { throw new Error('SecureStore unavailable'); } });
  await assert.rejects(client.saveTokens({ accessToken: 'access', refreshToken: 'refresh' }), /SecureStore/);
  assert.equal(await client.storedRefreshToken(), null); assert.equal(await client.authorizedToken(), null);
});
