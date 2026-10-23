import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  '/tools/alifbo',
  'Hiragana va katakana alifbosi',
  "Yapon alifbosi: hiragana va katakana jadvali, har bir belgining o'qilishi va talaffuzi. Boshlovchilar uchun bepul.",
);

export default function AlifboLayout({ children }: { children: React.ReactNode }) {
  return children;
}
