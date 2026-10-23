import type { Metadata } from 'next';
import { getSection } from '@/lib/jlpt';
import { pageMetadata } from '@/lib/seo';

export function generateMetadata({ params }: { params: { section: string } }): Metadata {
  const section = getSection(params.section);
  if (!section) return {};
  return pageMetadata(
    `/jlpt/${section.id}`,
    `JLPT ${section.label} (${section.title})`,
    `JLPT N5–N1: ${section.subtitle}. Imtihon formati, vaqti va mashq testlari.`,
  );
}

export default function JlptSectionLayout({ children }: { children: React.ReactNode }) {
  return children;
}
