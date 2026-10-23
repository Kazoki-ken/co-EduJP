const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const compiled = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../components/course/courseVideoUpload.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const file = { type: 'video/mp4', name: 'lesson.mp4', size: 1024, lastModified: 100 };
const key = 'edujp.course.upload.course.lesson.mp4.1024.100';
const proof = { assetId: 'asset', endpoint: 'https://video.bunnycdn.com/tusupload', headers: {} };
function setup(resign, saved = 'asset', create = async () => proof) {
  const data = new Map(saved ? [[key, saved]] : []), calls = [], progress = [], assets = [];
  let transfers = 0;
  const api = { post: async (url) => { calls.push(url); return { data: url.endsWith('/resign') ? await resign() : await create() }; } };
  class Upload {
    constructor(_file, options) { transfers++; this.options = options; }
    async findPreviousUploads() { return []; }
    start() { this.options.onProgress(1024, 1024); this.options.onSuccess(); }
    async abort() {}
  }
  const exports = {};
  vm.runInNewContext(compiled, { exports, DOMException, require: name => {
    if (name === 'tus-js-client') return { Upload };
    if (name === 'axios') return { isAxiosError: error => !!error.isAxiosError };
    if (name === '@/lib/api') return { default: api, errorMessage: () => 'Xatolik yuz berdi' };
    throw new Error(`Unexpected import ${name}`);
  }, localStorage: { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) } });
  return { data, calls, assets, progress, exports, transfers: () => transfers,
    run: signal => exports.uploadCourseVideo('course', file, signal ?? new AbortController().signal, value => progress.push(value), id => assets.push(id)) };
}
for (const status of [undefined, 401, 403, 409, 502]) test(`resume failure ${status ?? 'network'} preserves the existing upload without creating a new video`, async () => {
  const error = Object.assign(new Error('Temporary failure'), { isAxiosError: true, response: status ? { status } : undefined });
  const app = setup(async () => { throw error; });
  await assert.rejects(app.run(), /Temporary failure/);
  assert.equal(app.calls.length, 1); assert.equal(app.data.get(key), 'asset'); assert.equal(app.transfers(), 0);
});
test('already processed video completes the queue item without a new provider upload', async () => {
  const app = setup(async () => ({ assetId: 'asset', completed: true }));
  assert.equal(await app.run(), 'asset'); assert.equal(app.calls.length, 1);
  assert.deepEqual(app.assets, ['asset']); assert.deepEqual(app.progress, [100]);
  assert.equal(app.data.has(key), false); assert.equal(app.transfers(), 0);
});
test('a confirmed missing asset starts one replacement upload', async () => {
  const app = setup(async () => { throw Object.assign(new Error('Missing'), { isAxiosError: true, response: { status: 404 } }); });
  assert.equal(await app.run(), 'asset'); assert.equal(app.calls.length, 2);
  assert.equal(app.calls[1], '/courses/staff/course/media/video'); assert.equal(app.transfers(), 1);
});
test('a valid checkpoint resumes without creating another asset', async () => {
  const app = setup(async () => proof);
  assert.equal(await app.run(), 'asset'); assert.equal(app.calls.length, 1); assert.equal(app.transfers(), 1);
});
test('shows actionable local validation without exposing raw transport URLs or signatures', () => {
  const app = setup(async () => proof);
  assert.equal(app.exports.courseUploadErrorMessage(new app.exports.CourseUploadInputError('Bo‘sh video tanlangan')), 'Bo‘sh video tanlangan');
  assert.equal(app.exports.courseUploadErrorMessage(new Error('https://provider.invalid/tus?secret=signature')), 'Xatolik yuz berdi');
});
test('pause during video creation retains the returned asset for the next resume', async () => {
  let finishCreate;
  const pending = new Promise(resolve => { finishCreate = resolve; });
  const app = setup(async () => proof, null, () => pending);
  const controller = new AbortController();
  const upload = app.run(controller.signal);
  controller.abort(); finishCreate(proof);
  await assert.rejects(upload, { name: 'AbortError' });
  assert.equal(app.data.get(key), 'asset'); assert.equal(app.transfers(), 0);
  assert.equal(await app.run(), 'asset'); assert.equal(app.calls.filter(url => url.endsWith('/media/video')).length, 1);
  assert.equal(app.transfers(), 1);
});
test('an already paused request never creates a provider video', async () => {
  const app = setup(async () => proof, null);
  const controller = new AbortController(); controller.abort();
  await assert.rejects(app.run(controller.signal), { name: 'AbortError' });
  assert.equal(app.calls.length, 0);
});
