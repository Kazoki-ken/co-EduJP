const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const ts = require('typescript');
const source = fs.readFileSync(path.join(__dirname, '../src/lib/google-signin.ts'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function app({ expoGo = false, os = 'android', response, sdkError, webClientId = 'expected-web-client', iosClientId } = {}) {
  const calls = [];
  const sdk = {
    GoogleSignin: {
      configure: options => calls.push(['configure', options]),
      hasPlayServices: async () => { calls.push(['play-services']); },
      signIn: async () => {
        calls.push(['sign-in']);
        if (sdkError) throw sdkError;
        return response ?? { type: 'success', data: { idToken: 'signed-google-id-token', accessToken: 'must-not-use-this-token' } };
      },
      signOut: async () => { calls.push(['sign-out']); },
    },
    isSuccessResponse: result => result.type === 'success',
    isErrorWithCode: error => Boolean(error && typeof error.code === 'string'),
    statusCodes: { SIGN_IN_CANCELLED: 'cancelled', IN_PROGRESS: 'in-progress', PLAY_SERVICES_NOT_AVAILABLE: 'play-services-unavailable' },
  };
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    process: { env: { EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: webClientId, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: iosClientId } },
    require: name => {
      if (name === 'expo') return { isRunningInExpoGo: () => expoGo };
      if (name === 'react-native') return { Platform: { OS: os } };
      if (name === '@react-native-google-signin/google-signin') { calls.push(['load-native-sdk']); return sdk; }
      throw new Error('Unexpected import: ' + name);
    },
  });
  return { ...exports, calls };
}

test('Android uses the backend Web audience and returns only an ID token', async () => {
  const signIn = app();
  assert.equal(await signIn.getGoogleIdToken(), 'signed-google-id-token');
  const configure = signIn.calls.find(call => call[0] === 'configure')[1];
  assert.equal(configure.webClientId, 'expected-web-client');
  assert.equal(configure.offlineAccess, false);
  assert.deepEqual(signIn.calls.map(call => call[0]), ['load-native-sdk', 'configure', 'play-services', 'sign-in']);
});

test('cancelling account selection never returns a token', async () => {
  assert.equal(await app({ response: { type: 'cancelled' } }).getGoogleIdToken(), null);
  assert.equal(await app({ sdkError: { code: 'cancelled' } }).getGoogleIdToken(), null);
});

test('a successful SDK response without an ID token cannot authenticate', async () => {
  await assert.rejects(app({ response: { type: 'success', data: { idToken: null } } }).getGoogleIdToken(), /tasdiqlab/);
});

test('Expo Go is safe to load and never imports an unavailable native module', async () => {
  const signIn = app({ expoGo: true });
  await assert.rejects(signIn.getGoogleIdToken(), /Expo Go/);
  assert.equal(signIn.calls.length, 0);
});

test('missing audience configuration never starts account selection', async () => {
  const signIn = app({ webClientId: '' });
  await assert.rejects(signIn.getGoogleIdToken(), /sozlanmagan/);
  assert.equal(signIn.calls.length, 0);
});

test('iOS requires its own client ID and skips Android Play Services checks', async () => {
  await assert.rejects(app({ os: 'ios' }).getGoogleIdToken(), /iOS/);
  const signIn = app({ os: 'ios', iosClientId: 'ios-client' });
  await signIn.getGoogleIdToken();
  assert.equal(signIn.calls.find(call => call[0] === 'configure')[1].iosClientId, 'ios-client');
  assert.equal(signIn.calls.some(call => call[0] === 'play-services'), false);
});

test('logout clears the Google account selection state only after SDK use', async () => {
  const signIn = app();
  await signIn.clearGoogleSignIn();
  assert.equal(signIn.calls.length, 0);
  await signIn.getGoogleIdToken();
  await signIn.clearGoogleSignIn();
  assert.equal(signIn.calls.at(-1)[0], 'sign-out');
});
