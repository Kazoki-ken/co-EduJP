/** Download the existing four-second technical fixture for a real browser upload test.
 * No provider mutation; no original lesson video download. Signed URLs stay in memory.
 */
import { readFile, mkdir, writeFile } from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';

async function main() {
  const dbUrl = process.env.COURSE_LOCAL_PREVIEW_DATABASE_URL;
  const parsed = dbUrl ? new URL(dbUrl) : null;
  if (!parsed || parsed.hostname !== '127.0.0.1' || parsed.port !== '5439' || !/^\/course_preview_\d{8}$/.test(parsed.pathname)) throw new Error('Isolated preview DB is required.');
  process.env.DATABASE_URL = dbUrl; process.env.NODE_ENV = 'test';
  const local = dotenv.parse(await readFile('.env.course.local'));
  for (const name of ['BUNNY_STREAM_LIBRARY_ID', 'BUNNY_STREAM_API_KEY', 'BUNNY_STREAM_CDN_HOST', 'BUNNY_STREAM_TOKEN_KEY']) process.env[name] = local[name] ?? '';
  const db = (await import('../src/lib/prisma')).default;
  try {
    const checkpoint = JSON.parse(await readFile('../../artifacts/course-platform/bunny/upload-check.json', 'utf8')) as { assetId: string };
    const asset = await db.courseMediaAsset.findFirst({ where: { id: checkpoint.assetId, provider: 'BUNNY', status: 'READY', durationSeconds: { lte: 5 }, title: { startsWith: 'EduJP texnik upload sinovi ' } } });
    if (!asset?.providerId) throw new Error('Existing short technical fixture is missing.');
    const { bunnyHlsUrl, bunnyPlaybackHeaders } = await import('../src/course/bunny');
    const master = bunnyHlsUrl(asset.providerId, Math.floor(Date.now() / 1000) + 120);
    const headers = bunnyPlaybackHeaders();
    const safe = (relative: string, base: string) => { const url = new URL(relative, base); if (url.origin !== new URL(master).origin || !url.pathname.startsWith(new URL('.', master).pathname)) throw new Error('Fixture URI escaped its directory.'); return url.href; };
    const first = (text: string) => text.split(/\r?\n/).map(line => line.trim()).find(line => line && !line.startsWith('#'));
    const playlist = async (url: string) => { const response = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(15_000) }); const text = await response.text(); if (!response.ok || !text.startsWith('#EXTM3U')) throw new Error('Fixture playlist unavailable.'); return text; };
    const rendition = safe(first(await playlist(master))!, master);
    const segment = safe(first(await playlist(rendition))!, rendition);
    const response = await fetch(segment, { headers, redirect: 'error', signal: AbortSignal.timeout(15_000) });
    const size = Number(response.headers.get('content-length'));
    if (!response.ok || size < 1 || size > 2 * 1024 * 1024) { await response.body?.cancel(); throw new Error('Short fixture exceeds its bound.'); }
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes[0] !== 0x47) throw new Error('Expected MPEG transport-stream fixture.');
    const target = path.resolve('../../.tmp/course-ui-queue/EduJP-browser-upload-test.ts');
    await mkdir(path.dirname(target), { recursive: true }); await writeFile(target, bytes);
    process.stdout.write(JSON.stringify({ file: target, bytes: bytes.length, durationSeconds: asset.durationSeconds, scope: 'Existing technical video segment only; provider unchanged.' }) + '\n');
  } finally { await db.$disconnect(); }
}
main().catch(() => { process.stderr.write('Technical fixture preparation failed; no secret or signed URL logged.\n'); process.exitCode = 1; });
