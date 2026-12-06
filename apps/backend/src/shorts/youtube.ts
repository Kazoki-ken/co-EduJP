/**
 * Checks that a YouTube video can be embedded, using YouTube's public oEmbed
 * endpoint (no API key, no quota). It cannot see age restrictions; those
 * videos fail in the player with error 150 and the admin unpublishes them.
 */
export type YoutubeCheck =
  | { ok: true; title: string; channelName: string | null; thumbnailUrl: string | null }
  | { ok: false; reason: 'NOT_EMBEDDABLE' | 'NOT_FOUND' | 'UNREACHABLE'; message: string };

const MESSAGES = {
  NOT_EMBEDDABLE: 'Video yopiq yoki egasi boshqa saytlarda ko‘rsatishni taqiqlagan.',
  NOT_FOUND: 'Video topilmadi yoki o‘chirilgan.',
  UNREACHABLE: 'YouTube bilan bog‘lanib bo‘lmadi. Keyinroq qayta tekshiring.',
} as const;

export async function checkYoutube(videoId: string, fetcher: typeof fetch = fetch): Promise<YoutubeCheck> {
  const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`;
  let response: Response;
  try { response = await fetcher(url, { signal: AbortSignal.timeout(10_000) }); }
  catch { return { ok: false, reason: 'UNREACHABLE', message: MESSAGES.UNREACHABLE }; }
  if (response.status === 401 || response.status === 403) return { ok: false, reason: 'NOT_EMBEDDABLE', message: MESSAGES.NOT_EMBEDDABLE };
  if (response.status === 400 || response.status === 404) return { ok: false, reason: 'NOT_FOUND', message: MESSAGES.NOT_FOUND };
  if (!response.ok) return { ok: false, reason: 'UNREACHABLE', message: MESSAGES.UNREACHABLE };
  const data = await response.json().catch(() => null) as { title?: unknown; author_name?: unknown; thumbnail_url?: unknown } | null;
  return {
    ok: true,
    title: typeof data?.title === 'string' ? data.title.slice(0, 160) : '',
    channelName: typeof data?.author_name === 'string' ? data.author_name.slice(0, 120) : null,
    thumbnailUrl: typeof data?.thumbnail_url === 'string' && data.thumbnail_url.startsWith('https://i.ytimg.com/') ? data.thumbnail_url : null,
  };
}
