import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  '/dictionary',
  "Yaponcha-o'zbekcha lug'at",
  "Minglab yaponcha so'zlar: kanji, hiragana o'qilishi, o'zbekcha tarjima va misol gaplar. Minna no Nihongo darslari bo'yicha mavzular, romaji bilan qidiruv.",
);

export default function DictionaryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
