/** Real provider reads + real HTTP signature transport, isolated local DB only.
 * This is a simulated callback; it does not prove Bunny's public webhook delivery.
 */
import { createHmac } from 'crypto';
import { readFile, mkdir, writeFile } from 'fs/promises';
import path from 'path';
import express from 'express';
import type { Server } from 'http';
import dotenv from 'dotenv';

async function main() {
  const url = process.env.COURSE_LOCAL_PREVIEW_DATABASE_URL;
  const parsed = url ? new URL(url) : null;
  if (!parsed || parsed.hostname !== '127.0.0.1' || parsed.port !== '5439' || !/^\/course_preview_\d{8}$/.test(parsed.pathname)) throw new Error('Only the isolated local preview database is allowed.');
  process.env.DATABASE_URL = url; process.env.COURSES_ENABLED = 'true'; process.env.NODE_ENV = 'test';
  const local = dotenv.parse(await readFile('.env.course.local'));
  for (const name of ['BUNNY_STREAM_LIBRARY_ID', 'BUNNY_STREAM_API_KEY', 'BUNNY_STREAM_READ_ONLY_KEY']) process.env[name] = local[name] ?? '';
  if (!local.BUNNY_STREAM_READ_ONLY_KEY) throw new Error('Bunny verification configuration is missing.');
  const db = (await import('../src/lib/prisma')).default;
  let server: Server | undefined;
  try {
    const asset = await db.courseMediaAsset.findFirst({ where: { provider: 'BUNNY', title: { startsWith: 'EduJP texnik upload sinovi ' }, course: { slug: 'n5' } } });
    if (!asset?.providerId) throw new Error('Existing local technical upload fixture is required; this check never creates videos.');
    const app = express();
    app.use('/api/course-webhooks', (await import('../src/course/webhooks')).default);
    app.use(express.json());
    app.use((await import('../src/middleware/error.middleware')).errorHandler);
    server = app.listen(0, '127.0.0.1');
    await new Promise<void>(resolve => server!.once('listening', resolve));
    const endpoint = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/course-webhooks/bunny`;
    const body = JSON.stringify({ VideoLibraryId: Number(local.BUNNY_STREAM_LIBRARY_ID), VideoGuid: asset.providerId, Status: 3 });
    const signature = createHmac('sha256', local.BUNNY_STREAM_READ_ONLY_KEY).update(body).digest('hex');
    const send = async (payload: string, proof: string) => {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-BunnyStream-Signature': proof, 'X-BunnyStream-Signature-Version': 'v1', 'X-BunnyStream-Signature-Algorithm': 'hmac-sha256' }, body: payload, signal: AbortSignal.timeout(20_000) });
      await response.body?.cancel(); return response.status;
    };
    const signedStatus = await send(body, signature);
    const duplicateStatus = await send(body, signature);
    const tamperedStatus = await send(`${body} `, signature);
    const after = await db.courseMediaAsset.findUniqueOrThrow({ where: { id: asset.id }, select: { status: true, durationSeconds: true } });
    const report = { testedAt: new Date().toISOString(), signedStatus, duplicateStatus, tamperedStatus, ...after,
      passed: signedStatus === 200 && duplicateStatus === 200 && tamperedStatus === 401 && after.status === 'READY' && (after.durationSeconds ?? 0) > 0,
      scope: 'Locally simulated callback with real signature configuration and real Bunny GET Video. Updates only the existing technical asset in the isolated preview DB. No upload, deletion, provider setting, production DB or public webhook delivery.' };
    const target = path.resolve('../../artifacts/course-platform/bunny/webhook-check.json');
    await mkdir(path.dirname(target), { recursive: true }); await writeFile(target, JSON.stringify(report, null, 2));
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
    if (!report.passed) process.exitCode = 1;
  } finally {
    if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
    await db.$disconnect();
  }
}
main().catch(() => { process.stderr.write('Local Bunny webhook verification failed; no credential or raw provider response was logged.\n'); process.exitCode = 1; });
