import type { Metadata } from 'next';
import { fetchPublic, pageMetadata, snippet } from '@/lib/seo';

interface PublicBook { id: string; title: string; description: string | null; _count?: { topics: number } }

export async function generateMetadata({ params }: { params: { bookId: string } }): Promise<Metadata> {
  const book = await fetchPublic<PublicBook>(`/books/${encodeURIComponent(params.bookId)}`);
  if (!book) return { title: { absolute: "Lug'at | KitsuGO" }, robots: { index: false, follow: true } };

  const lessons = book._count?.topics ? `${book._count.topics} ta dars. ` : '';
  return pageMetadata(
    `/dictionary/${book.id}`,
    `${book.title} — so'zlar`,
    snippet(`${book.title}: ${lessons}${book.description ? `${book.description.trim().replace(/[.!?]?$/, '.')} ` : ''}Har bir darsning yaponcha so'zlari o'zbekcha tarjimasi bilan.`),
  );
}

export default function BookLayout({ children }: { children: React.ReactNode }) {
  return children;
}
