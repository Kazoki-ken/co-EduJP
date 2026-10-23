import { Crown, Gem, Medal, Star, type LucideIcon } from 'lucide-react';
import { cn, leagueColor } from '@/lib/utils';

const ICONS: Record<string, LucideIcon> = {
  BRONZE: Medal,
  SILVER: Medal,
  GOLD: Medal,
  PLATINUM: Gem,
  DIAMOND: Crown,
};

/** League tier icon, tinted with the league's own colour. */
export function LeagueIcon({
  league,
  size = 14,
  className,
}: {
  league: string;
  size?: number;
  className?: string;
}) {
  const Icon = ICONS[league] ?? Star;
  return (
    <Icon
      size={size}
      aria-hidden="true"
      className={cn('inline-block shrink-0 align-[-0.125em]', leagueColor(league), className)}
    />
  );
}
