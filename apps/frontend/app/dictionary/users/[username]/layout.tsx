import type { Metadata } from 'next';

/** Learners' own word lists stay out of search results. */
export function generateMetadata({ params }: { params: { username: string } }): Metadata {
  return {
    title: { absolute: `${decodeURIComponent(params.username)} lug'atlari | KitsuGO` },
    robots: { index: false, follow: true },
  };
}

export default function UserDictionaryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
