import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  '/tools',
  'Yapon tili uskunalari',
  "Hiragana va katakana alifbosi jadvali, Pomodoro taymer — yapon tilini o'rganishda yordam beradigan bepul uskunalar.",
);

export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
