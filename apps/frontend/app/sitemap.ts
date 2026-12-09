import type { MetadataRoute } from 'next';
import { SITE_URL, fetchPublic } from '@/lib/seo';

// Rebuilt once a day: new words and lessons reach search engines by tomorrow.
export const revalidate = 86400;

interface Page<T> { data: T[]; meta: { totalPages: number } }
interface IdRow { id: string; createdAt?: string }

/** The landing and section pages a visitor can open without an account. */
const STATIC_PAGES: Array<[path: string, priority: number, changeFrequency: 'daily' | 'weekly' | 'monthly']> = [
  ['/', 1, 'weekly'],
  ['/dictionary', 0.9, 'daily'],
  ['/kanji', 0.8, 'weekly'],
  ['/jlpt', 0.8, 'weekly'],
  ['/jlpt/moji', 0.6, 'weekly'],
  ['/jlpt/bunpou', 0.6, 'weekly'],
  ['/jlpt/dokkai', 0.6, 'weekly'],
  ['/jlpt/choukai', 0.6, 'weekly'],
  ['/tools', 0.6, 'monthly'],
  ['/tools/alifbo', 0.6, 'monthly'],
  ['/tools/pomodoro', 0.4, 'monthly'],
  ['/premium', 0.5, 'monthly'],
  ['/leaderboard', 0.4, 'daily'],
  ['/ai-terms', 0.2, 'monthly'],
];

/** Every page of a paginated public list, stopping at the first failure. */
async function allPages<T>(path: string, limit: number, maxPages: number): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const result = await fetchPublic<Page<T>>(`${path}${sep}page=${page}&limit=${limit}`, revalidate);
    if (!result) break;
    rows.push(...result.data);
    if (page >= result.meta.totalPages) break;
  }
  return rows;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = STATIC_PAGES.map(([path, priority, changeFrequency]) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  }));

  // If the backend is down the sitemap still lists the main pages; the
  // dictionary entries come back on the next daily rebuild.
  const [books, topics, words] = await Promise.all([
    allPages<IdRow>('/books', 100, 20),
    fetchPublic<IdRow[]>('/topics', revalidate),
    // The live API serves at most 100 rows a page; 450 pages = 45 000 words,
    // still inside the 50 000-URL sitemap limit.
    allPages<IdRow>('/words?compact=true', 100, 450),
  ]);

  for (const book of books) {
    entries.push({ url: `${SITE_URL}/dictionary/${book.id}`, changeFrequency: 'weekly', priority: 0.7 });
  }
  for (const topic of Array.isArray(topics) ? topics : []) {
    entries.push({ url: `${SITE_URL}/dictionary/topics/${topic.id}`, changeFrequency: 'weekly', priority: 0.6 });
  }
  for (const word of words) {
    entries.push({ url: `${SITE_URL}/dictionary/words/${word.id}`, changeFrequency: 'monthly', priority: 0.5 });
  }

  return entries;
}
