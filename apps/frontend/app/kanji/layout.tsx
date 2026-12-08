import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  '/kanji',
  'Kanji o‘rganish — N5 dan N1 gacha',
  'JLPT darajalari va mavzular bo‘yicha 2212 ta kanji: o‘zbekcha ma’no, on’yomi va kun’yomi o‘qilishlari, yozilish tartibi va yozish mashqi, misol so‘zlar.',
);

export default function KanjiLayout({ children }: { children: React.ReactNode }) {
  return children;
}
