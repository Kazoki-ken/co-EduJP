import type { Metadata } from 'next';

/**
 * Server-side helpers for search engines: the public site address and a
 * backend fetch that never throws. Only server files (metadata, sitemap)
 * import this — the browser keeps using lib/api.ts.
 */

/** The address search results and share previews point at. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://edujp.uz').replace(/\/$/, '');

/**
 * The Next server talks to the backend directly, not through nginx — the
 * relative `/api` the browser uses has no host on the server.
 */
const API_INTERNAL_URL = (process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4000/api').replace(/\/$/, '');

/**
 * GET a public backend route as an anonymous visitor. Returns null on any
 * failure, so a sleeping backend costs a page its rich preview, not its render.
 */
export async function fetchPublic<T>(path: string, revalidate = 3600): Promise<T | null> {
  try {
    const res = await fetch(`${API_INTERNAL_URL}${path}`, {
      next: { revalidate },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** Trim text to a search-snippet length without cutting a word in half. */
export function snippet(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[,;:.\s]+$/, '')}…`;
}

const OG_IMAGE = { url: `${SITE_URL}/og-image.png`, width: 1200, height: 630, alt: "KitsuGO — yapon tili so'zlarini o'rganing" };

/**
 * Title, description, canonical address and share preview for one page.
 * The " | KitsuGO" suffix is added here: the root title template does not
 * reach past a segment that sets its own title (the dictionary layout).
 */
export function pageMetadata(path: string, title: string, description: string): Metadata {
  return {
    title: { absolute: `${title} | KitsuGO` },
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${title} | KitsuGO`,
      description,
      url: path,
      type: 'website',
      locale: 'uz_UZ',
      siteName: 'KitsuGO',
      images: [OG_IMAGE],
    },
  };
}
