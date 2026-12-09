'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { Star, Timer, Volume2, VolumeX, X } from 'lucide-react';
import { cn } from '@/lib/utils';

/** What a game reports to the page's top bar while it runs. */
export interface GameProgress {
  /** Answered / shown items. */
  done: number;
  total: number;
  /** Correct answers (FLASHCARD: "Bilaman"). */
  correct: number;
}

/** What a game shows in the chip on the right of the bar. */
export type GameChip =
  /** Answer games and FLASHCARD: correct answers / "Bilaman" so far. */
  | { kind: 'star'; value: number; label: string }
  /** MATCH: elapsed time in seconds. */
  | { kind: 'timer'; seconds: number };

/** 75 → "1:15". */
export const formatElapsed = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/**
 * The one top bar every game uses (docs/GAMES_UNIFIED.md):
 * [ × ]  ━━━━━━━━━━━━━━━━  [🔊] [ ★ 3 ]
 * No title — the game itself says what it asks.
 */
export function GameTopBar({
  closeHref,
  progress,
  chip,
  sound,
  className,
}: {
  /** Where the close button leads (the topic page that opened the game, else the games hub). */
  closeHref: string;
  /** 0…1 */
  progress: number;
  chip?: GameChip | null;
  /** Only games that make sounds show the toggle. */
  sound?: { muted: boolean; onToggle: () => void } | null;
  className?: string;
}) {
  const pct = Math.min(100, Math.max(0, progress * 100));
  return (
    <div className={cn('mb-6 flex items-center gap-3', className)}>
      <Link
        href={closeHref}
        aria-label="O‘yinni yopish"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-border bg-surface text-text-primary shadow-sm transition-colors hover:text-primary"
      >
        <X size={20} />
      </Link>

      <div
        role="progressbar"
        aria-label="O‘yin jarayoni"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-2"
      >
        <motion.div
          className="h-full rounded-full bg-primary"
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ type: 'spring', stiffness: 220, damping: 30 }}
        />
      </div>

      {sound && (
        <button
          type="button"
          onClick={sound.onToggle}
          aria-label={sound.muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
          aria-pressed={!sound.muted}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-[17px] border border-border bg-surface-2 text-text-secondary transition-colors hover:text-primary"
        >
          {sound.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>
      )}

      {chip && (
        <span
          aria-label={chip.kind === 'star' ? `${chip.label}: ${chip.value}` : `Vaqt: ${formatElapsed(chip.seconds)}`}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-[17px] border border-border bg-surface-2 px-2.5 text-[13px] font-extrabold tabular-nums text-text-primary"
        >
          {chip.kind === 'star'
            ? <><Star size={14} className="fill-primary text-primary" aria-hidden="true" />{chip.value}</>
            : <><Timer size={14} className="text-text-secondary" aria-hidden="true" />{formatElapsed(chip.seconds)}</>}
        </span>
      )}
    </div>
  );
}
