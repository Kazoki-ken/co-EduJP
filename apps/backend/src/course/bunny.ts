import { createHash, createHmac, timingSafeEqual } from 'crypto';
import { z } from 'zod';
import { createError } from '../middleware/error.middleware';

function configuration() {
  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID, apiKey = process.env.BUNNY_STREAM_API_KEY;
  if (!libraryId || !/^\d+$/.test(libraryId) || !apiKey) throw createError('Bunny Stream hisobini serverda sozlash kerak.', 503);
  return { libraryId, apiKey };
}
const videoSchema = z.object({ guid: z.string().uuid(), videoLibraryId: z.number().optional(), status: z.number().int().optional(), length: z.number().nonnegative().optional() });
/** GET Video's VideoModelStatus differs from the webhook event's Status. */
export function bunnyVideoReadiness(status: number | undefined, duration = 0): 'READY' | 'FAILED' | 'PROCESSING' {
  if (status === 4 && duration > 0) return 'READY';
  if (status === 5 || status === 6) return 'FAILED';
  return 'PROCESSING';
}
export function bunnyPlaybackHeaders() {
  try {
    const origin = new URL(process.env.COURSE_PLAYER_ORIGIN || 'https://edujp.uz');
    if (origin.protocol !== 'https:' || origin.username || origin.password) throw new Error('origin');
    return { Referer: `${origin.origin}/` };
  } catch { throw createError('Video player origin noto‘g‘ri.', 503); }
}
export async function bunnyRequest(videoId?: string, title?: string) {
  const { libraryId, apiKey } = configuration();
  if (videoId && !z.string().uuid().safeParse(videoId).success) throw createError('Video identifikatori noto‘g‘ri.', 400);
  let response: Response;
  try { response = await fetch(`https://video.bunnycdn.com/library/${libraryId}/videos${videoId ? `/${videoId}` : ''}`, {
    method: title === undefined ? 'GET' : 'POST', signal: AbortSignal.timeout(10_000),
    headers: { AccessKey: apiKey, Accept: 'application/json', 'Content-Type': 'application/json' },
    ...(title === undefined ? {} : { body: JSON.stringify({ title }) }),
  }); } catch { throw createError('Video xizmatiga ulanib bo‘lmadi. Qayta urining.', 502); }
  if (!response.ok) throw createError('Video xizmati so‘rovni bajarmadi.', 502);
  const video = videoSchema.safeParse(await response.json());
  if (!video.success || (video.data.videoLibraryId !== undefined && String(video.data.videoLibraryId) !== libraryId)) throw createError('Video xizmatidan kutilmagan javob.', 502);
  return video.data;
}
export function bunnyUploadCredentials(videoId: string, now = Date.now()) {
  const { libraryId, apiKey } = configuration();
  const expires = Math.floor(now / 1000) + 3600;
  return { endpoint: 'https://video.bunnycdn.com/tusupload', videoId, libraryId, expires,
    headers: { AuthorizationSignature: createHash('sha256').update(`${libraryId}${apiKey}${expires}${videoId}`).digest('hex'), AuthorizationExpire: String(expires), LibraryId: libraryId, VideoId: videoId } };
}
/** Path token is inherited by relative HLS playlists and segments. July 2026 HMAC format. */
export function bunnyHlsUrl(videoId: string, expires: number) {
  if (!z.string().uuid().safeParse(videoId).success) throw createError('Video identifikatori noto‘g‘ri.', 400);
  const host = process.env.BUNNY_STREAM_CDN_HOST, key = process.env.BUNNY_STREAM_TOKEN_KEY;
  if (!host || !/^[a-z0-9.-]+\.b-cdn\.net$/i.test(host) || !key) throw createError('Yopiq video CDN hali sozlanmagan.', 503);
  const path = `/${videoId}/`, signing = `token_path=${path}`;
  const hash = createHmac('sha256', key).update(`${path}${expires}${signing}`).digest('base64url');
  return `https://${host}/bcdn_token=HS256-${hash}&expires=${expires}&token_path=${encodeURIComponent(path)}${path}playlist.m3u8`;
}
export function validBunnyWebhook(raw: Buffer, signature: unknown, version: unknown, algorithm: unknown) {
  const key = process.env.BUNNY_STREAM_READ_ONLY_KEY;
  if (!key || version !== 'v1' || algorithm !== 'hmac-sha256' || typeof signature !== 'string' || !/^[0-9a-f]{64}$/.test(signature)) return false;
  const expected = createHmac('sha256', key).update(raw).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}
