/**
 * EduJP Video Shorts — public HLS delivery from Cloudflare R2.
 *
 *   GET https://edujp-video.<account>.workers.dev/shorts/konbini-01/index.m3u8
 *
 * Read-only: GET/HEAD for HLS files under allowed folders, Range requests for
 * players that ask for byte ranges, long edge caching for segments and a short
 * one for playlists (so a re-encoded video shows up within a minute). Nothing
 * here can list, write or delete objects. Workers Free: 100k requests/day;
 * R2 egress is free.
 */

const TYPES = {
  m3u8: 'application/vnd.apple.mpegurl',
  ts: 'video/mp2t',
  m4s: 'video/iso.segment',
  mp4: 'video/mp4',
  aac: 'audio/aac',
  vtt: 'text/vtt; charset=utf-8',
  jpg: 'image/jpeg',
  webp: 'image/webp',
};
// Folder names match the backend's HLS_FOLDER rule (lowercase, digits, / _ -).
const KEY = /^[a-z0-9][a-z0-9/_-]{0,119}\/[a-z0-9_-]{1,80}\.(m3u8|ts|m4s|mp4|aac|vtt|jpg|webp)$/;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Range',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges, ETag',
  'Access-Control-Max-Age': '86400',
};

function plain(status, text) {
  return new Response(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...CORS } });
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'GET' && request.method !== 'HEAD') return plain(405, 'Method not allowed');

    const url = new URL(request.url);
    const key = decodeURIComponent(url.pathname.slice(1));
    if (key === '' || key === 'health') return plain(200, 'ok');
    if (!KEY.test(key) || key.includes('..') || key.includes('//')) return plain(404, 'Not found');

    const ext = key.slice(key.lastIndexOf('.') + 1);
    const playlist = ext === 'm3u8';
    const ranged = request.headers.has('Range');
    const cache = caches.default;
    const cacheKey = new Request(url.origin + url.pathname, { method: 'GET' });

    // Whole-file GETs are served from the edge cache when possible.
    if (!ranged && request.method === 'GET') {
      const hit = await cache.match(cacheKey);
      if (hit) {
        const etag = hit.headers.get('ETag');
        if (etag && request.headers.get('If-None-Match')?.split(/\s*,\s*/).includes(etag)) {
          const headers = new Headers(hit.headers);
          headers.delete('Content-Length');
          return new Response(null, { status: 304, headers });
        }
        return hit;
      }
    }

    const object = request.method === 'HEAD'
      ? await env.VIDEOS.head(key)
      : await env.VIDEOS.get(key, { range: request.headers, onlyIf: request.headers });
    if (!object) return plain(404, 'Not found');

    const headers = new Headers(CORS);
    object.writeHttpMetadata(headers);
    headers.set('Content-Type', TYPES[ext]);
    headers.set('ETag', object.httpEtag);
    headers.set('Accept-Ranges', 'bytes');
    headers.set('Cache-Control', playlist ? 'public, max-age=60' : 'public, max-age=31536000, immutable');
    headers.set('X-Content-Type-Options', 'nosniff');

    if (request.method === 'HEAD') { headers.set('Content-Length', String(object.size)); return new Response(null, { headers }); }
    // onlyIf failed (If-None-Match matched): no body.
    if (!('body' in object)) return new Response(null, { status: 304, headers });

    if (ranged && object.range) {
      const { offset = 0, length = object.size - offset } = object.range;
      headers.set('Content-Range', `bytes ${offset}-${offset + length - 1}/${object.size}`);
      headers.set('Content-Length', String(length));
      return new Response(object.body, { status: 206, headers });
    }

    headers.set('Content-Length', String(object.size));
    const response = new Response(object.body, { headers });
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  },
};
