import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  '/ai-terms',
  'AI xizmatlaridan foydalanish shartlari',
  "KitsuGO'dagi AI suhbat va AI yordamchi xizmatlaridan foydalanish shartlari.",
);

export default function AiTermsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
