/** Real HTTPS regression for the frontend multipart helper and Bunny TUS.
 * Uses the reviewer account to avoid replacing the admin's active session.
 * Creates only clearly named technical media; never edits/publishes lessons.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import api, { setAccessToken } from '../apps/frontend/lib/api';
import { uploadCourseFile } from '../apps/frontend/components/course/courseFileUpload';

type Checkpoint = { courseId?: string; assets: { kind: 'IMAGE' | 'PDF' | 'AUDIO'; id: string }[]; video?: { assetId: string; uploaded: boolean } };
const root = path.resolve(__dirname, '..');
const checkpointFile = path.join(root, '.tmp/course-media-upload-checkpoint-20261016.json');
const fixtureDir = path.join(root, '.tmp/course-upload-fixtures');
function pdf() {
  const text = 'BT /F1 16 Tf 50 750 Td (EduJP technical PDF upload test) Tj ET';
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${text.length} >>\nstream\n${text}\nendstream`];
  let output = '%PDF-1.4\n'; const offsets = [0];
  for (const [index, object] of objects.entries()) { offsets.push(Buffer.byteLength(output)); output += `${index + 1} 0 obj\n${object}\nendobj\n`; }
  const start = Buffer.byteLength(output);
  output += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return Buffer.from(output);
}
function wav() {
  const rate = 8000, samples = rate, bytes = Buffer.alloc(44 + samples * 2);
  bytes.write('RIFF'); bytes.writeUInt32LE(bytes.length - 8, 4); bytes.write('WAVEfmt ', 8); bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22); bytes.writeUInt32LE(rate, 24); bytes.writeUInt32LE(rate * 2, 28); bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34); bytes.write('data', 36); bytes.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) bytes.writeInt16LE(Math.round(Math.sin(i * 2 * Math.PI * 440 / rate) * 1500), 44 + i * 2);
  return bytes;
}
async function main() {
  if (process.env.COURSE_UPLOAD_LIVE_CHECK !== 'true') throw Error('Explicit opt-in required.');
  api.defaults.baseURL = 'https://edujp.uz/api';
  const credentials = JSON.parse(await fs.readFile(path.join(root, '.tmp/course-staff-access-20261016.json'), 'utf8'));
  const account = credentials.find((item: { username: string }) => item.username === 'reiwa_tekshiruvchi');
  assert(account?.password);
  const login = (await api.post('/auth/login', { email: account.username, password: account.password })).data;
  setAccessToken(login.accessToken);
  try {
    const courses = (await api.get('/courses/staff/courses')).data.courses;
    const course = courses.find((item: { slug: string }) => item.slug === 'n5'); assert.equal(course.role, 'REVIEWER');
    let checkpoint: Checkpoint;
    try { checkpoint = JSON.parse(await fs.readFile(checkpointFile, 'utf8')); } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; checkpoint = { assets: [], courseId: course.id }; }
    assert.equal(checkpoint.courseId, course.id);
    const save = () => fs.writeFile(checkpointFile, JSON.stringify(checkpoint, null, 2));
    await fs.mkdir(fixtureDir, { recursive: true });
    const files = [
      { kind: 'IMAGE' as const, name: 'EduJP-technical-upload.png', mime: 'image/png', bytes: await sharp({ create: { width: 64, height: 64, channels: 3, background: '#83a957' } }).png().toBuffer(), downloadMime: 'image/webp' },
      { kind: 'PDF' as const, name: 'EduJP-technical-upload.pdf', mime: 'application/pdf', bytes: pdf(), downloadMime: 'application/pdf' },
      { kind: 'AUDIO' as const, name: 'EduJP-technical-upload.wav', mime: 'audio/wav', bytes: wav(), downloadMime: 'audio/wav' },
    ];
    const results = [];
    for (const fixture of files) {
      await fs.writeFile(path.join(fixtureDir, fixture.name), fixture.bytes);
      let existing = checkpoint.assets.find(asset => asset.kind === fixture.kind);
      if (!existing) {
        const file = new File([new Uint8Array(fixture.bytes)], fixture.name, { type: fixture.mime });
        let percent = 0;
        const uploaded = await uploadCourseFile(course.id, fixture.kind, file, new AbortController().signal, value => { percent = value; });
        assert.equal(uploaded.status, 'READY'); assert.equal(percent, 100);
        existing = { kind: fixture.kind, id: uploaded.id }; checkpoint.assets.push(existing); await save();
      }
      const ticket = (await api.post(`/courses/staff/${course.id}/media/${existing.id}/access`)).data;
      const response = await fetch(ticket.url); assert.equal(response.status, 200); assert(response.headers.get('content-type')?.startsWith(fixture.downloadMime));
      const bytes = new Uint8Array(await response.arrayBuffer()); assert(bytes.length > 0);
      results.push({ kind: fixture.kind, uploaded: true, download: response.status, mime: fixture.downloadMime, bytes: bytes.length });
    }
    console.log(JSON.stringify({ files: results, phase: 'private-files-passed' }));
    // Exercise the shared client's default FormData path too (Excel import).
    const template = await api.get(`/courses/staff/${course.id}/questions/template`, { responseType: 'arraybuffer' });
    const form = new FormData();
    form.append('file', new File([new Uint8Array(template.data)], 'edujp-course-questions.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const imported = await api.post(`/courses/staff/${course.id}/questions/preview`, form);
    assert.equal(imported.status, 200); assert.equal(imported.data.valid, true); assert(imported.data.count > 0);
    const excel = { preview: imported.status, valid: imported.data.valid, count: imported.data.count, savedToLesson: false };
    if (process.env.COURSE_UPLOAD_VIDEO_CHECK === 'true') {
      const bytes = await fs.readFile(path.join(root, '.tmp/course-ui-queue/EduJP-browser-upload-test.ts'));
      assert(bytes.length > 1000 && bytes.length < 1024 * 1024 && bytes[0] === 0x47);
      let proof;
      if (!checkpoint.video) {
        proof = (await api.post(`/courses/staff/${course.id}/media/video`, { title: 'EduJP technical upload regression 2026-10-16' })).data;
        checkpoint.video = { assetId: proof.assetId, uploaded: false }; await save();
      } else proof = (await api.post(`/courses/staff/${course.id}/media/${checkpoint.video.assetId}/resign`)).data;
      if (!checkpoint.video.uploaded) {
        if (proof.completed) checkpoint.video.uploaded = true;
        else {
          const headers = { ...proof.headers, 'Tus-Resumable': '1.0.0' };
          const created = await fetch(proof.endpoint, { method: 'POST', headers: { ...headers, 'Upload-Length': String(bytes.length), 'Upload-Metadata': `filetype ${Buffer.from('video/mp2t').toString('base64')},title ${Buffer.from('EduJP technical upload regression').toString('base64')}` }, signal: AbortSignal.timeout(30000) });
          assert.equal(created.status, 201); assert(created.headers.get('location'));
          const target = new URL(created.headers.get('location')!, proof.endpoint); assert.equal(target.hostname, 'video.bunnycdn.com'); assert.equal(target.protocol, 'https:');
          const sent = await fetch(target, { method: 'PATCH', headers: { ...headers, 'Content-Type': 'application/offset+octet-stream', 'Upload-Offset': '0' }, body: bytes, signal: AbortSignal.timeout(60000) });
          assert.equal(sent.status, 204); assert.equal(Number(sent.headers.get('upload-offset')), bytes.length); checkpoint.video.uploaded = true;
        }
        await save();
      }
      const status = (await api.post(`/courses/staff/${course.id}/media/${checkpoint.video.assetId}/status`)).data;
      results.push({ kind: 'VIDEO', uploaded: checkpoint.video.uploaded, bytes: bytes.length, providerAccepted: true, status: status.status, durationSeconds: status.durationSeconds });
    }
    const report = { checkedAt: new Date().toISOString(), passed: true, results, excel, scope: 'Same frontend multipart helper against real HTTPS, private ticket downloads, Excel preview through default FormData, optional real Bunny TUS fixture. No lesson draft, publication, admin session or existing file changed.' };
    await fs.writeFile(path.join(root, 'artifacts/course-platform/production/upload-live-check.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally { await api.post('/auth/logout', { refreshToken: login.refreshToken }); setAccessToken(null); }
}
main().catch(error => { console.error(JSON.stringify({ passed: false, code: error?.code, http: error?.response?.status, message: error?.response?.data?.error || 'Upload regression failed; credentials and URLs suppressed.' })); process.exitCode = 1; });
