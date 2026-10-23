import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

/**
 * Crawlers get the public pages — landing, dictionary, JLPT, tools, premium.
 * Everything behind sign-in or staff-only is kept out of the index: a crawler
 * would only ever see a login screen there.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/admin',
          '/auth',
          '/profile',
          '/onboarding',
          '/library',
          '/games',
          '/chat',
          '/course-workspace',
          '/course-reader',
          '/jlpt/run',
          '/jlpt/full',
          '/jlpt/test',
          '/jlpt/result',
          '/jlpt/review',
          '/html-test',
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
