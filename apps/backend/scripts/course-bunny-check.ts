/** Read-only live Bunny verification. Never prints keys, signed URLs or raw provider responses. */
import { readFile, mkdir, writeFile } from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';

async function main() {
  const local = dotenv.parse(await readFile(path.resolve('.env.course.local')));
  const names = ['BUNNY_STREAM_LIBRARY_ID', 'BUNNY_STREAM_API_KEY', 'BUNNY_STREAM_READ_ONLY_KEY', 'BUNNY_STREAM_CDN_HOST', 'BUNNY_STREAM_TOKEN_KEY'] as const;
  names.forEach(name => { process.env[name] = local[name] ?? ''; });
  const libraryId = local.BUNNY_STREAM_LIBRARY_ID, host = local.BUNNY_STREAM_CDN_HOST;
  if (!/^\d+$/.test(libraryId ?? '') || !/^[a-z0-9.-]+\.b-cdn\.net$/i.test(host ?? '')) throw new Error('Local Bunny library/CDN configuration is missing.');
  const response = await fetch(`https://video.bunnycdn.com/library/${libraryId}/videos?page=1&itemsPerPage=1`, { headers: { AccessKey: local.BUNNY_STREAM_READ_ONLY_KEY, Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Read-only Bunny API HTTP ${response.status}`);
  const data = await response.json() as { totalItems?: number; items?: { guid?: string; status?: number; length?: number }[] };
  const video = data.items?.[0];
  const report: Record<string, unknown> = { testedAt: new Date().toISOString(), readOnlyApiStatus: response.status, libraryId, totalVideos: data.totalItems ?? null, hasCdnTokenKey: !!local.BUNNY_STREAM_TOKEN_KEY, scope: 'Metadata, small HLS playlists and segment HEAD requests only; no upload, encoding, deletion, dashboard change or video segment download.' };
  if (video?.guid && /^[a-f0-9-]{36}$/i.test(video.guid)) {
    const { bunnyRequest, bunnyHlsUrl, bunnyVideoReadiness, bunnyPlaybackHeaders } = await import('../src/course/bunny');
    const current = await bunnyRequest(video.guid);
    report.libraryApiAccess = true; report.videoStatus = current.status; report.durationSeconds = current.length;
    report.processingState = bunnyVideoReadiness(current.status, current.length);
    const headers = bunnyPlaybackHeaders();
    const publicManifest = await fetch(`https://${host}/${video.guid}/playlist.m3u8`, { method: 'HEAD', headers, redirect: 'error', signal: AbortSignal.timeout(15_000) });
    report.unsignedManifestStatus = publicManifest.status;
    report.unsignedAccessBlocked = publicManifest.status === 403;
    const embed = await fetch(`https://player.mediadelivery.net/embed/${libraryId}/${video.guid}`, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(15_000) });
    report.unsignedEmbedStatus = embed.status;
    await embed.body?.cancel();
    if (local.BUNNY_STREAM_TOKEN_KEY) {
      const signedUrl = bunnyHlsUrl(video.guid, Math.floor(Date.now() / 1000) + 120);
      const signed = await fetch(signedUrl, { headers, redirect: 'error', signal: AbortSignal.timeout(15_000) });
      report.signedManifestStatus = signed.status;
      report.corsAllowOrigin = signed.headers.get('access-control-allow-origin');
      const playlist = await signed.text();
      report.validHlsManifest = playlist.startsWith('#EXTM3U');
      if (signed.ok && playlist.startsWith('#EXTM3U')) {
        const firstUri = (text: string) => text.split(/\r?\n/).map(line => line.trim()).find(line => line && !line.startsWith('#'));
        const safeResolve = (relative: string, base: string) => { const result = new URL(relative, base); if (result.origin !== `https://${host}` || !result.pathname.startsWith(new URL('.', signedUrl).pathname)) throw new Error('Playlist URI escapes the signed video directory.'); return result.href; };
        const rendition = safeResolve(firstUri(playlist)!, signedUrl);
        const stream = await fetch(rendition, { headers, redirect: 'error', signal: AbortSignal.timeout(15_000) });
        report.renditionManifestStatus = stream.status;
        const streamBody = await stream.text();
        if (stream.ok && streamBody.startsWith('#EXTM3U') && firstUri(streamBody)) {
          const segmentUrl = safeResolve(firstUri(streamBody)!, rendition);
          const segment = await fetch(segmentUrl, { method: 'HEAD', headers, redirect: 'error', signal: AbortSignal.timeout(15_000) });
          report.segmentStatus = segment.status;
        }
        const tampered = signedUrl.replace(/HS256-./, match => `${match.slice(0, -1)}${match.endsWith('A') ? 'B' : 'A'}`);
        report.tamperedTokenStatus = (await fetch(tampered, { method: 'HEAD', headers, redirect: 'error', signal: AbortSignal.timeout(15_000) })).status;
      }
      report.privatePlaybackReady = signed.ok && report.validHlsManifest === true && report.segmentStatus === 200 && report.tamperedTokenStatus === 403 && publicManifest.status === 403;
    } else report.privatePlaybackReady = false;
  }
  const target = path.resolve('../../artifacts/course-platform/bunny/live-check.json');
  await mkdir(path.dirname(target), { recursive: true }); await writeFile(target, JSON.stringify(report, null, 2));
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
}
main().catch(error => { process.stderr.write(`Bunny verification failed: ${error instanceof Error ? error.message : 'unknown error'}\n`); process.exitCode = 1; });
