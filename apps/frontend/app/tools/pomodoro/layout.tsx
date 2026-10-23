import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  '/tools/pomodoro',
  'Pomodoro taymer',
  "Diqqat bilan o'qish uchun Pomodoro taymer: 25 daqiqa ish, qisqa tanaffus.",
);

export default function PomodoroLayout({ children }: { children: React.ReactNode }) {
  return children;
}
