const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createCourseProgressStore, courseProgressKey, lessonPercent, lessonUnlocked, currentLessonIndex, courseSummary } = require('../src/lib/course-progress.ts');
const ids = ['first', 'second', 'third'];
const sections = ['vocabulary', 'grammar', 'examples', 'exam'];
function memory() {
  const data = new Map();
  return { data, get: async key => data.get(key) ?? null, set: async (key, value) => { data.set(key, value); } };
}
test('fresh accounts start at lesson one with no demonstration completions', async () => {
  const store = createCourseProgressStore(memory(), ids), progress = await store.read('alice');
  assert.equal(lessonPercent(progress, 'first'), 0);
  assert.equal(currentLessonIndex(progress, ids), 0);
  assert.equal(lessonUnlocked(progress, ids, 'first'), true);
  assert.equal(lessonUnlocked(progress, ids, 'second'), false);
  assert.equal(lessonUnlocked(progress, ids, 'missing'), false);
  assert.deepEqual(courseSummary(progress, ids), { completed: 0, percent: 0 });
});
test('three completed sections mean 75%; only the fourth unlocks the next lesson', async () => {
  const store = createCourseProgressStore(memory(), ids);
  for (const [index, section] of sections.entries()) {
    const progress = await store.completeSection('alice', 'first', section);
    assert.equal(lessonPercent(progress, 'first'), (index+1)*25);
    assert.equal(lessonUnlocked(progress, ids, 'second'), index===3);
  }
});
test('completion is idempotent, persisted, and isolated between accounts', async () => {
  const storage = memory(), store = createCourseProgressStore(storage, ids);
  await store.completeSection('alice', 'first', 'vocabulary');
  await store.completeSection('alice', 'first', 'vocabulary');
  assert.equal(lessonPercent(await createCourseProgressStore(storage, ids).read('alice'), 'first'), 25);
  assert.equal(lessonPercent(await store.read('bob'), 'first'), 0);
  assert.notEqual(courseProgressKey('a-b'), courseProgressKey('ab'));
});
test('locked lesson and invalid section completions are rejected', async () => {
  const store = createCourseProgressStore(memory(), ids);
  await assert.rejects(store.completeSection('alice', 'second', 'exam'), /qulflangan/);
  await assert.rejects(store.completeSection('alice', 'unknown', 'exam'), /qulflangan/);
  await assert.rejects(store.completeSection('alice', 'first', 'unknown'), /topilmadi/);
});
test('parallel completions cannot lose sections and the course reaches 100% only at its end', async () => {
  const store = createCourseProgressStore(memory(), ids);
  for (const id of ids) await Promise.all(sections.map(section => store.completeSection('alice', id, section)));
  const progress = await store.read('alice');
  assert.deepEqual(courseSummary(progress, ids), { completed: 3, percent: 100 });
  assert.equal(currentLessonIndex(progress, ids), 3);
});
test('malformed flags and future completions do not unlock lessons', async () => {
  const storage = memory(), key = courseProgressKey('alice'), store = createCourseProgressStore(storage, ids);
  storage.data.set(key, 'broken json');
  assert.deepEqual(await store.read('alice'), {});
  storage.data.set(key, JSON.stringify({ version: 1, lessons: { first: { vocabulary: 'true', grammar: 1, unknown: true }, second: Object.fromEntries(sections.map(s => [s, true])) } }));
  const progress = await store.read('alice');
  assert.equal(lessonPercent(progress, 'first'), 0);
  assert.equal(lessonPercent(progress, 'second'), 0);
  assert.equal(lessonUnlocked(progress, ids, 'second'), false);
});
test('a failed save does not advance the persisted course and can be retried', async () => {
  const storage = memory(); let fail = true;
  const store = createCourseProgressStore({ ...storage, set: async (key, value) => { if (fail) throw Error('unavailable'); await storage.set(key, value); } }, ids);
  await assert.rejects(store.completeSection('alice', 'first', 'exam'), /unavailable/);
  assert.equal(lessonPercent(await store.read('alice'), 'first'), 0);
  fail = false;
  assert.equal(lessonPercent(await store.completeSection('alice', 'first', 'exam'), 'first'), 25);
});
