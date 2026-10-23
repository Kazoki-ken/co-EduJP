const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '../src/lib/account-entry.ts'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const exportsObject = {};
vm.runInNewContext(compiled, { exports: exportsObject });
const { accountEntryRoute } = exportsObject;
const date = '2026-10-04T01:00:00.000Z';

test('new account stays in onboarding when authentication rerenders the entry screen', () => {
  assert.equal(accountEntryRoute({ profile: { onboardingCompletedAt: null, firstLessonCompletedAt: null } }), '/onboarding');
});

test('an interrupted first lesson resumes after the questionnaire', () => {
  assert.equal(accountEntryRoute({ profile: { onboardingCompletedAt: date, firstLessonCompletedAt: null } }), '/first-lesson');
});

test('a completed lesson reaches the dashboard without restarting onboarding', () => {
  for (const onboardingCompletedAt of [null, date]) {
    assert.equal(accountEntryRoute({ profile: { onboardingCompletedAt, firstLessonCompletedAt: date } }), '/(tabs)');
  }
});

test('Google username selection precedes onboarding and resumes onboarding when completed', () => {
  const user = { googleProfilePending: true, profile: { onboardingCompletedAt: null, firstLessonCompletedAt: null } };
  assert.equal(accountEntryRoute(user), '/complete-google-profile');
  assert.equal(accountEntryRoute({ ...user, googleProfilePending: false }), '/onboarding');
});

test('older API responses without completion fields preserve dashboard access', () => {
  for (const profile of [undefined, null, {}, { onboardingCompletedAt: date }]) {
    assert.equal(accountEntryRoute({ profile }), '/(tabs)');
  }
});
