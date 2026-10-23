import { cn } from '@/lib/utils';

/**
 * The KitsuGO fox logo — the same artwork as the mobile app icon.
 *
 * It replaces the 🎌 emoji that used to stand in for a logo: emoji render
 * differently on every OS (and as a blank box on some), the mark does not.
 */
export function BrandMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/kitsugo-mark.png"
      alt="KitsuGO"
      width={size}
      height={size}
      draggable={false}
      className={cn('select-none shrink-0', className)}
    />
  );
}
