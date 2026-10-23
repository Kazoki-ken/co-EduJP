/** One four-second provider fixture for real HTTPS webhook delivery.
 * No production/local DB mutation. Never modifies or re-encodes existing videos.
 */
import { readFile, writeFile } from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';
async function main() {
  if (process.env.COURSE_BUNNY_DELIVERY_UPLOAD !== 'true') throw new Error('Explicit delivery-upload opt-in required.');
  const local = dotenv.parse(await readFile('.env.course.local'));
  if (local.BUNNY_STREAM_LIBRARY_ID !== '780131') throw new Error('Unexpected library.');
  for (const key of ['BUNNY_STREAM_LIBRARY_ID', 'BUNNY_STREAM_API_KEY', 'BUNNY_STREAM_READ_ONLY_KEY', 'BUNNY_STREAM_CDN_HOST', 'BUNNY_STREAM_TOKEN_KEY']) process.env[key] = local[key];
  const { bunnyRequest, bunnyUploadCredentials, bunnyVideoReadiness } = await import('../src/course/bunny');
  const target = path.resolve('../../artifacts/course-platform/bunny/provider-upload-checkpoint.json');
  let checkpoint: { videoId: string; title: string; uploaded: boolean; bytes: number } | undefined;
  try { checkpoint = JSON.parse(await readFile(target, 'utf8')); } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  if (!checkpoint) {
    const bytes = await readFile(path.resolve('../../.tmp/course-ui-queue/EduJP-browser-upload-test.ts'));
    if (bytes.length < 1000 || bytes.length > 1024 * 1024 || bytes[0] !== 0x47) throw new Error('Only the existing short MPEG-TS technical fixture may be used.');
    const title = 'EduJP HTTPS webhook technical test 2026-10-16';
    const video = await bunnyRequest(undefined, title);
    checkpoint = { videoId: video.guid, title, uploaded: false, bytes: bytes.length };
    await writeFile(target, JSON.stringify(checkpoint, null, 2));
    const proof = bunnyUploadCredentials(video.guid), common = { ...proof.headers, 'Tus-Resumable': '1.0.0' };
    const response = await fetch(proof.endpoint, { method: 'POST', headers: { ...common, 'Upload-Length': String(bytes.length), 'Upload-Metadata': `filetype ${Buffer.from('video/mp2t').toString('base64')},title ${Buffer.from(title).toString('base64')}` }, redirect: 'error', signal: AbortSignal.timeout(15000) });
    const location = response.headers.get('location');
    if (response.status !== 201 || !location) throw new Error('Provider TUS creation failed.');
    const upload = new URL(location, proof.endpoint);
    if (upload.protocol !== 'https:' || upload.hostname !== 'video.bunnycdn.com') throw new Error('Unexpected upload target.');
    const sent = await fetch(upload, { method: 'PATCH', headers: { ...common, 'Content-Type': 'application/offset+octet-stream', 'Upload-Offset': '0' }, body: bytes, redirect: 'error', signal: AbortSignal.timeout(30000) });
    if (sent.status !== 204 || Number(sent.headers.get('upload-offset')) !== bytes.length) throw new Error('Provider upload failed; inspect existing checkpoint before retry.');
    checkpoint.uploaded = true; await writeFile(target, JSON.stringify(checkpoint, null, 2));
  }
  if (!checkpoint.uploaded) throw new Error('Existing incomplete upload requires explicit recovery; no duplicate video created.');
  const video = await bunnyRequest(checkpoint.videoId), state = bunnyVideoReadiness(video.status, video.length);
  const report = { checkedAt: new Date().toISOString(), title: checkpoint.title, uploaded: true, bytes: checkpoint.bytes, state, durationSeconds: video.length, scope: 'One additional short technical video only. No existing video, DB, lesson publication, billing plan or encoding preference modified. Provider delivery is verified separately by real HTTPS response counts.' };
  await writeFile(path.resolve('../../artifacts/course-platform/bunny/provider-upload-check.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}
main().catch(() => { console.error('Provider delivery fixture failed; raw headers/URLs suppressed. Existing checkpoint retained.'); process.exitCode = 1; });
