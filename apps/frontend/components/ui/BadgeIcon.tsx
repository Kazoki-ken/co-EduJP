import {
  Award,
  BookOpen,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Gem,
  GraduationCap,
  Joystick,
  Landmark,
  Library,
  Medal,
  Sparkles,
  Star,
  Trophy,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Badge rows in the database still store an emoji in `icon` (see the seed).
 * The UI draws a matching line icon instead, so badges look the same on every
 * device; an unknown value falls back to a generic award.
 */
const BY_STORED_ICON: Record<string, LucideIcon> = {
  '🔥': Flame,
  '👑': Crown,
  '📖': BookOpen,
  '📚': Library,
  '🏛️': Landmark,
  '🏛': Landmark,
  '🎮': Gamepad2,
  '🕹️': Joystick,
  '🕹': Joystick,
  '🎓': GraduationCap,
  '⭐': Star,
  '💎': Gem,
  '🥋': Medal,
  '🏆': Trophy,
  '🧘': Sparkles,
  '🪙': Coins,
  '💰': Wallet,
};

export function BadgeIcon({
  icon,
  size = 20,
  className,
  style,
}: {
  icon?: string | null;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const Icon = (icon && BY_STORED_ICON[icon.trim()]) || Award;
  return <Icon size={size} aria-hidden="true" className={cn('shrink-0', className)} style={style} />;
}
