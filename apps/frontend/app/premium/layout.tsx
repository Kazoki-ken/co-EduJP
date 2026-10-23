import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  '/premium',
  'Premium',
  "KitsuGO Premium: ko'proq o'yin, kengroq shaxsiy lug'at va AI suhbatdosh. Takrorlash (SRS) esa har doim bepul va cheksiz.",
);

export default function PremiumLayout({ children }: { children: React.ReactNode }) {
  return children;
}
