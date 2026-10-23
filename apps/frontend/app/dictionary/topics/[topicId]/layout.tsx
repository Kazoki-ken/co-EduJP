import type { Metadata } from 'next';
import { fetchPublic, pageMetadata, snippet } from '@/lib/seo';

interface PublicTopic {
  id: string;
  name: string;
  description: string | null;
  _count?: { wordTopics: number };
  book?: { title: string } | null;
}

export async function generateMetadata({ params }: { params: { topicId: string } }): Promise<Metadata> {
  // There is no single-topic route for guests; the list is cached for an hour.
  const topics = await fetchPublic<PublicTopic[]>('/topics');
  const topic = Array.isArray(topics) ? topics.find((t) => t.id === params.topicId) : undefined;
  if (!topic) return { title: { absolute: 'Mavzu | KitsuGO' }, robots: { index: false, follow: true } };

  const book = topic.book?.title;
  const count = topic._count?.wordTopics;
  return pageMetadata(
    `/dictionary/topics/${topic.id}`,
    book ? `${book}: ${topic.name}` : topic.name,
    snippet(
      `${book ? `${book}, ` : ''}${topic.name}${count ? ` — ${count} ta yaponcha so'z` : ''} o'zbekcha tarjimasi bilan. ${topic.description ?? ''}`,
    ),
  );
}

export default function TopicLayout({ children }: { children: React.ReactNode }) {
  return children;
}
