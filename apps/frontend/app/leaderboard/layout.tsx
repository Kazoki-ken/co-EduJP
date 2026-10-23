import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  '/leaderboard',
  'Haftalik reyting',
  "KitsuGO o'quvchilarining haftalik reytingi: ligalar, tangalar va tajriba ochkolari.",
);

export default function LeaderboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
