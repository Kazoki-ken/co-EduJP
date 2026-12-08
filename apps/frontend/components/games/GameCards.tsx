'use client';

import type { MouseEvent } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, ChevronRight, Loader2, Lock, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * The game cards of the games hub. Word games and kanji games use the same
 * cards: a gradient tile with an icon (words) or a kanji glyph (kanji), the
 * title, a long description on desktop and a short one on phones, and a tag
 * that says how the game treats the SRS.
 */

export interface GameTag {
  label: string;
  Icon?: LucideIcon;
  className: string;
}

export interface GameCardData {
  /** Stable id; also the tour anchor (data-tour="game-<id>"). */
  id: string;
  href: string;
  /** Word games draw an icon, kanji games a glyph. */
  Icon?: LucideIcon;
  glyph?: string;
  title: string;
  desc: string;
  mobileDesc: string;
  /** Tailwind gradient stops for the icon tile. */
  gradient: string;
  border: string;
  glow: string;
  tag?: GameTag;
}

/** FLASHCARD and MATCH, words and kanji alike. */
export const PRACTICE_TAG: GameTag = {
  label: 'SRS’ga ta’sir qilmaydi',
  className: 'bg-amber-500/10 text-amber-400 border border-amber-500/30',
};
/** TEST, words and kanji alike: answers move the SRS. */
export const SRS_TAG: GameTag = { label: 'SRS’ga yoziladi', className: 'bg-emerald-500/20 text-emerald-300' };

export const cardItem = {
  hidden: { opacity: 0, y: 16 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } },
};

/**
 * The gradient tile every card leads with.
 *
 * `muted` is for cards that cannot be opened (admin-only, or not built yet) —
 * same shape and colour, just drained, so the grid still reads as one set.
 */
export function GameIcon({
  Icon, glyph, gradient, muted = false, busy = false,
}: {
  Icon?: LucideIcon;
  glyph?: string;
  gradient: string;
  muted?: boolean;
  busy?: boolean;
}) {
  return (
    <div
      className={cn(
        'relative w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center',
        'bg-gradient-to-br ring-1 ring-inset ring-white/20',
        gradient,
        'max-sm:h-11 max-sm:w-11 max-sm:rounded-[13px] max-sm:bg-none max-sm:bg-white/15 max-sm:ring-white/30 max-sm:shadow-none',
        muted
          ? 'grayscale opacity-40'
          : 'shadow-lg group-hover:scale-105 group-hover:-rotate-3 transition-transform duration-200',
      )}
    >
      {busy
        ? <Loader2 size={20} className="animate-spin text-white" />
        : glyph
          ? <span aria-hidden="true" className="font-kanji text-[22px] font-semibold leading-none text-white drop-shadow-sm">{glyph}</span>
          : Icon && <Icon size={22} strokeWidth={2} className="text-white drop-shadow-sm" />}
    </div>
  );
}

export function TagChip({ tag }: { tag: GameTag }) {
  return (
    <span
      className={cn(
        'absolute top-4 right-4 badge-chip text-[10px] font-bold px-2 py-0.5 max-sm:hidden',
        'inline-flex items-center gap-1',
        tag.className,
      )}
    >
      {tag.Icon && <tag.Icon size={11} strokeWidth={2.5} />}
      {tag.label}
    </span>
  );
}

export function SoonChip({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-border/40 bg-surface-2 px-2.5 py-0.5',
        'text-[10px] font-bold text-text-muted',
        className,
      )}
    >
      <Lock size={10} />
      Tez orada
    </span>
  );
}

/** Phone card: the whole card is the gradient. */
export function MobileGameCard({
  game,
  isAuthenticated,
  locked,
  busy = false,
  onSelect,
}: {
  game: GameCardData;
  isAuthenticated: boolean;
  /** Still being built — shown, but not playable. */
  locked: boolean;
  busy?: boolean;
  /** Runs on click; call `preventDefault()` to stay on the hub (quota, Premium, writing practice). */
  onSelect?: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  if (locked) {
    return (
      <motion.div variants={cardItem}>
        <div
          aria-disabled="true"
          className="relative flex min-h-[72px] select-none items-center gap-3 overflow-hidden rounded-[17px]
                     border border-dashed border-border bg-surface/40 p-3 opacity-70"
        >
          <GameIcon Icon={game.Icon} glyph={game.glyph} gradient={game.gradient} muted />
          <div className="min-w-0 flex-1">
            <h3 className="mb-0.5 text-sm font-extrabold text-text-muted">{game.title}</h3>
            <p className="text-xs font-medium leading-relaxed text-text-muted">{game.mobileDesc}</p>
          </div>
          <SoonChip className="shrink-0" />
        </div>
      </motion.div>
    );
  }

  const BgIcon = game.Icon;
  return (
    <motion.div variants={cardItem}>
      <Link
        data-tour={`game-${game.id}`}
        href={isAuthenticated ? game.href : '/auth/login'}
        onClick={isAuthenticated ? onSelect : undefined}
        className={cn(
          'group relative flex min-h-[72px] items-center gap-3 overflow-hidden rounded-[17px] p-3 text-white shadow-sm',
          'bg-gradient-to-br transition-transform active:scale-[0.985]',
          game.gradient,
        )}
      >
        {BgIcon ? (
          <BgIcon
            size={64}
            strokeWidth={1.5}
            aria-hidden="true"
            className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 rotate-[-8deg] text-white/10 blur-[0.6px]"
          />
        ) : game.glyph && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rotate-[-8deg] font-kanji text-[58px] leading-none text-white/10 blur-[0.6px]"
          >
            {game.glyph}
          </span>
        )}

        <GameIcon Icon={game.Icon} glyph={game.glyph} gradient={game.gradient} busy={busy} />

        <div className="relative z-[1] min-w-0 flex-1">
          <h3 className="mb-0.5 text-sm font-extrabold text-white">{game.title}</h3>
          <p className="text-xs font-medium leading-relaxed text-white/85">{game.mobileDesc}</p>
        </div>

        {isAuthenticated ? (
          <ChevronRight size={18} strokeWidth={2.3} className="relative z-[1] shrink-0 text-white/90" />
        ) : (
          <Lock size={15} className="relative z-[1] shrink-0 text-white/90" />
        )}
      </Link>
    </motion.div>
  );
}

/** Desktop card (tablet and up). */
export function DesktopGameCard({
  game,
  isAuthenticated,
  locked,
  premiumTag,
  busy = false,
  onSelect,
}: {
  game: GameCardData;
  isAuthenticated: boolean;
  locked: boolean;
  /** Shown instead of the game's own tag when the learner needs Premium for it. */
  premiumTag?: GameTag | null;
  busy?: boolean;
  onSelect?: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  if (locked) {
    return (
      <motion.div variants={cardItem}>
        <div
          aria-disabled="true"
          className="relative card-glass p-6 flex flex-col gap-4 h-full select-none overflow-hidden
                     border-dashed border-border bg-surface/20 opacity-60"
        >
          <SoonChip className="absolute top-4 right-4" />
          <GameIcon Icon={game.Icon} glyph={game.glyph} gradient={game.gradient} muted />
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-bold text-text-muted mb-1.5">{game.title}</h3>
            <p className="text-xs text-text-muted leading-relaxed font-medium">{game.desc}</p>
          </div>
        </div>
      </motion.div>
    );
  }

  const tag = premiumTag ?? game.tag;
  return (
    <motion.div variants={cardItem}>
      <Link
        data-tour={`game-${game.id}`}
        href={isAuthenticated ? game.href : '/auth/login'}
        onClick={isAuthenticated ? onSelect : undefined}
        className={cn(
          'group relative card-glass p-6 flex flex-col gap-4 h-full',
          'transition-all duration-200 hover:-translate-y-1',
          game.border, game.glow,
        )}
      >
        {isAuthenticated ? (
          tag && <TagChip tag={tag} />
        ) : (
          <span className="absolute top-4 right-4 text-text-muted">
            <Lock size={13} />
          </span>
        )}

        <GameIcon Icon={game.Icon} glyph={game.glyph} gradient={game.gradient} busy={busy} />

        <div className="relative z-[1] flex-1 min-w-0">
          <h3 className="text-lg font-bold text-text-primary group-hover:text-primary transition-colors mb-1.5">
            {game.title}
          </h3>
          <p className="text-xs text-text-secondary leading-relaxed font-medium">{game.desc}</p>
        </div>

        <div className="flex items-center gap-1.5 text-xs font-semibold text-primary group-hover:gap-2.5 transition-all mt-2">
          {!isAuthenticated ? 'O‘ynash uchun tizimga kiring' : premiumTag ? 'Premium bilan ochiladi' : 'Hozir o‘ynash'}
          <ArrowRight size={12} />
        </div>
      </Link>
    </motion.div>
  );
}
