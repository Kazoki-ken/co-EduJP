/** Opt-in real TUS test; local DB only. Creates one small, clearly named provider test video. */
import { PrismaClient } from '@prisma/client';
import { readFile, mkdir, writeFile } from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';

const url = process.env.COURSE_LOCAL_PREVIEW_DATABASE_URL;
const parsed = url ? new URL(url) : null;
if (process.env.COURSE_BUNNY_UPLOAD_SMOKE !== 'true' || !parsed || parsed.hostname !== '127.0.0.1' || parsed.port !== '5439' || !/^\/course_preview_\d{8}$/.test(parsed.pathname)) throw new Error('Explicit upload smoke opt-in and isolated local preview database are required.');
process.env.DATABASE_URL = url; process.env.NODE_ENV = 'test';
const db = new PrismaClient({ datasources: { db: { url } } });
const target = path.resolve('../../artifacts/course-platform/bunny/upload-check.json');
type Checkpoint = { assetId: string; bytes: number; pausedAtBytes: number; resumeHeadStatus: number };
async function finishProcessing(checkpoint: Checkpoint) {
  const asset = await db.courseMediaAsset.findFirst({ where: { id: checkpoint.assetId, provider: 'BUNNY', title: { startsWith: 'EduJP texnik upload sinovi ' }, course: { slug: 'n5' } } });
  if (!asset) throw new Error('Only this local technical upload fixture may be resumed.');
  const { refreshVideoAsset } = await import('../src/course/media');
  let state = await refreshVideoAsset(checkpoint.assetId);
  for (let attempt = 0; attempt < 18 && state.status !== 'READY' && state.status !== 'FAILED'; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 5000)); state = await refreshVideoAsset(checkpoint.assetId);
  }
  const report = { ...checkpoint, testedAt: new Date().toISOString(), passed: state.status === 'READY', processingState: state.status, durationSeconds: state.durationSeconds, scope: 'One short segment from the owner-provided video was uploaded as a new clearly named Bunny technical test video. Only the isolated preview DB changed; no production DB, original video, billing setting or webhook endpoint was changed. Provider webhook delivery still needs a deployed endpoint.' };
  await mkdir(path.dirname(target), { recursive: true }); await writeFile(target, JSON.stringify(report, null, 2));
  process.stdout.write(JSON.stringify(report, null, 2) + '\n'); if (!report.passed) process.exitCode = 1;
}
async function main() {
  const local = dotenv.parse(await readFile('.env.course.local'));
  for (const name of ['BUNNY_STREAM_LIBRARY_ID', 'BUNNY_STREAM_API_KEY', 'BUNNY_STREAM_READ_ONLY_KEY', 'BUNNY_STREAM_CDN_HOST', 'BUNNY_STREAM_TOKEN_KEY']) process.env[name] = local[name] ?? '';
  if (process.env.COURSE_BUNNY_UPLOAD_RESUME === 'true') { await finishProcessing(JSON.parse(await readFile(target, 'utf8')) as Checkpoint); return; }
  const { bunnyHlsUrl, bunnyPlaybackHeaders } = await import('../src/course/bunny');
  const list = await fetch(`https://video.bunnycdn.com/library/${local.BUNNY_STREAM_LIBRARY_ID}/videos?page=1&itemsPerPage=20`, { headers: { AccessKey: local.BUNNY_STREAM_READ_ONLY_KEY, Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(15_000) });
  if (!list.ok) throw new Error(`Source list HTTP ${list.status}`);
  const source = ((await list.json()) as { items: { guid: string; status: number; length: number }[] }).items.find(video => video.status === 4 && video.length >= 30);
  if (!source) throw new Error('No ready source video for a short technical test.');
  const master = bunnyHlsUrl(source.guid, Math.floor(Date.now() / 1000) + 600), headers = bunnyPlaybackHeaders();
  const firstUri = (text: string) => text.split(/\r?\n/).map(line => line.trim()).find(line => line && !line.startsWith('#'));
  const resolve = (relative: string, base: string) => { const result = new URL(relative, base); if (result.origin !== new URL(master).origin || !result.pathname.startsWith(new URL('.', master).pathname)) throw new Error('Source escaped the signed directory.'); return result.href; };
  const getPlaylist = async (target: string) => { const response = await fetch(target, { headers, redirect: 'error', signal: AbortSignal.timeout(15_000) }); const text = await response.text(); if (!response.ok || !text.startsWith('#EXTM3U')) throw new Error('Source playlist is unavailable.'); return text; };
  const rendition = resolve(firstUri(await getPlaylist(master))!, master);
  const segment = resolve(firstUri(await getPlaylist(rendition))!, rendition);
  const download = await fetch(segment, { headers, redirect: 'error', signal: AbortSignal.timeout(15_000) });
  const size = Number(download.headers.get('content-length'));
  if (!download.ok || !size || size > 5 * 1024 * 1024) { await download.body?.cancel(); throw new Error('Test segment must be between 1 byte and 5 MB.'); }
  const bytes = Buffer.from(await download.arrayBuffer());
  if (bytes[0] !== 0x47 || bytes.length <= 65536) throw new Error('This test needs a complete MPEG-TS segment larger than one TUS chunk.');
  const course = await db.course.findUniqueOrThrow({ where: { slug: 'n5' } });
  const { createVideoUpload } = await import('../src/course/media');
  const proof = await createVideoUpload('course_preview_owner_20261015', course.id, `EduJP texnik upload sinovi ${new Date().toISOString()}`);
  const common = { ...proof.headers, 'Tus-Resumable': '1.0.0' };
  const creation = await fetch(proof.endpoint, { method: 'POST', headers: { ...common, 'Upload-Length': String(bytes.length), 'Upload-Metadata': `filetype ${Buffer.from('video/mp2t').toString('base64')},title ${Buffer.from('EduJP technical test').toString('base64')}` }, redirect: 'error', signal: AbortSignal.timeout(15_000) });
  const location = creation.headers.get('location');
  if (creation.status !== 201 || !location) throw new Error(`TUS create HTTP ${creation.status}`);
  const uploadUrl = new URL(location, proof.endpoint);
  if (uploadUrl.protocol !== 'https:' || uploadUrl.hostname !== 'video.bunnycdn.com') throw new Error('Unexpected TUS upload host.');
  let offset = 0;
  const send = async (length: number) => {
    const end = Math.min(bytes.length, offset + length);
    const response = await fetch(uploadUrl, { method: 'PATCH', headers: { ...common, 'Content-Type': 'application/offset+octet-stream', 'Upload-Offset': String(offset) }, body: bytes.subarray(offset, end), redirect: 'error', signal: AbortSignal.timeout(30_000) });
    if (response.status !== 204 || Number(response.headers.get('upload-offset')) !== end) throw new Error(`TUS PATCH rejected at offset ${offset}, HTTP ${response.status}`);
    offset = end;
  };
  await send(65536);
  const pausedAt = offset;
  // No request remains active here. Resume from the server's authoritative offset.
  const resume = await fetch(uploadUrl, { method: 'HEAD', headers: common, redirect: 'error', signal: AbortSignal.timeout(15_000) });
  if (!resume.ok || Number(resume.headers.get('upload-offset')) !== offset) throw new Error('TUS resume offset mismatch.');
  while (offset < bytes.length) await send(512 * 1024);
  process.stdout.write(`TUS uploaded ${offset} bytes; paused/resumed at ${pausedAt}. Processing…\n`);
  const checkpoint = { assetId: proof.assetId, bytes: bytes.length, pausedAtBytes: pausedAt, resumeHeadStatus: resume.status };
  await mkdir(path.dirname(target), { recursive: true }); await writeFile(target, JSON.stringify({ ...checkpoint, processingState: 'UPLOADED' }, null, 2));
  await finishProcessing(checkpoint);
}
main().catch(error => { process.stderr.write(`Upload smoke failed: ${error instanceof Error ? error.message : 'unknown'}\n`); process.exitCode = 1; }).finally(async () => { await db.$disconnect(); await (await import('../src/lib/prisma')).default.$disconnect(); });
