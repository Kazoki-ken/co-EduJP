import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  '/jlpt',
  'JLPT N5–N1 tayyorgarlik',
  "Yapon tili bilish imtihoni (JLPT) N5 dan N1 gacha: iyerogliflar va so'z, grammatika, o'qish va tinglash bo'limlari bo'yicha testlar.",
);

export default function JlptLayout({ children }: { children: React.ReactNode }) {
  return children;
}
