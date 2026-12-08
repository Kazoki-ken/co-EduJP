import type { Metadata } from 'next';
import { fetchPublic, pageMetadata, snippet } from '@/lib/seo';

interface PublicKanji {
  char: string;
  meaning: string;
  romaji: string;
  level: string;
  onyomi: string;
  kunyomi: string;
  strokeCount: number;
  categoryName: string;
}

/** "休 — dam olmoq": the card itself is a client component, so the title lives here. */
export async function generateMetadata({ params }: { params: { char: string } }): Promise<Metadata> {
  let char = params.char;
  try { char = decodeURIComponent(char); } catch { /* already decoded */ }
  const k = await fetchPublic<PublicKanji>(`/kanji/${encodeURIComponent(char)}`);
  if (!k) return { title: { absolute: 'Kanji topilmadi | KitsuGO' }, robots: { index: false, follow: true } };
  const description = [
    `${k.char} kanjisi — ${k.meaning}.`,
    `On’yomi: ${k.onyomi || '—'}, kun’yomi: ${k.kunyomi || '—'}.`,
    `JLPT ${k.level}, ${k.strokeCount} ta chiziq. Yozilish tartibi, yozish mashqi va misol so‘zlar.`,
  ].join(' ');
  return pageMetadata(`/kanji/${encodeURIComponent(k.char)}`, `${k.char} kanjisi — ${snippet(k.meaning, 60)}`, snippet(description));
}

export default function KanjiCardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
