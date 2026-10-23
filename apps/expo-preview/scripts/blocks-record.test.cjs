const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createBlocksRecordStore } = require('../src/lib/blocks-record.ts');
function memory() {
  const data = new Map();
  return { data, get: async key => data.get(key) ?? null, set: async (key, value) => { data.set(key, value); } };
}
test('records survive store recreation, never decrease, and keep score and combo maxima independently', async () => {
  const storage = memory(), store = createBlocksRecordStore(storage);
  const first = await store.save('alice', { score: 900, maxCombo: 2 });
  assert.equal(first.newScore, true); assert.equal(first.newCombo, true);
  const next = await store.save('alice', { score: 300, maxCombo: 5 });
  assert.deepEqual(next.record, { score: 900, maxCombo: 5 }); assert.equal(next.newScore, false);
  const lower = await store.save('alice', { score: 100, maxCombo: 1 });
  assert.equal(lower.newScore || lower.newCombo, false);
  assert.deepEqual(await createBlocksRecordStore(storage).read('alice'), { score: 900, maxCombo: 5 });
  assert.deepEqual(await store.read('bob'), { score: 0, maxCombo: 0 });
});
test('concurrent finishes cannot lose the higher record', async () => {
  const storage = memory();
  const store = createBlocksRecordStore({ ...storage, set: async (key, value) => { await new Promise(r => setTimeout(r, 5)); storage.data.set(key, value); } });
  await Promise.all([store.save('alice', { score: 1000, maxCombo: 1 }), store.save('alice', { score: 200, maxCombo: 4 })]);
  assert.deepEqual(await store.read('alice'), { score: 1000, maxCombo: 4 });
});
test('storage failure is reported and a retry can save the record', async () => {
  const storage = memory(); let failing = true;
  const store = createBlocksRecordStore({ ...storage, set: async (key, value) => { if(failing) throw Error('Unavailable'); storage.data.set(key, value); } });
  await assert.rejects(store.save('alice', { score: 300, maxCombo: 2 }), /Unavailable/);
  failing = false;
  await store.save('alice', { score: 300, maxCombo: 2 });
  assert.deepEqual(await store.read('alice'), { score: 300, maxCombo: 2 });
});
test('corrupt records and invalid candidates cannot poison the saved maximum', async () => {
  const storage = memory(), store = createBlocksRecordStore(storage);
  await store.save('alice', { score: 10, maxCombo: 1 });
  const key = [...storage.data.keys()][0]; storage.data.set(key, 'broken json');
  assert.deepEqual(await store.read('alice'), { score: 0, maxCombo: 0 });
  storage.data.set(key, JSON.stringify({ score: -5, maxCombo: 1.5 }));
  assert.deepEqual(await store.read('alice'), { score: 0, maxCombo: 0 });
  await assert.rejects(store.save('alice', { score: NaN, maxCombo: 1 }), /Invalid/);
});
