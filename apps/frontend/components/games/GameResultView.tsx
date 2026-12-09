'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { CircleCheck, CircleX, Loader2, RefreshCw, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BadgeIcon } from '@/components/ui/BadgeIcon';
import { GAME_SHORT_NAME } from '@/lib/gameSource';
import type { EarnedBadge, GameResult, GameSession, GameType } from '@/lib/types';

/** One asked item on the end screen. */
export interface GameResultItem {
  id: string;
  /** The kanji or the word, drawn in the coloured tile. */
  tile: string;
  /** The expected answer (bold line). */
  answer: string;
  correct: boolean;
  /** Set only when this answer moved the SRS. */
  srs?: { from: number; to: number } | null;
  /** The kanji card or the word page. */
  href?: string;
  kanji?: boolean;
}

/**
 * One row per asked item, in the order the session dealt them: kanji open
 * their card, words their dictionary page.
 */
export function resultItems(session: GameSession | null, result: GameResult | null): GameResultItem[] {
  if (!session || !result) return [];
  const isKanji = session.source === 'kanji';
  const updates = new Map(result.srsUpdates.map((u) => [u.wordId, u]));
  return session.words.flatMap((word) => {
    const u = updates.get(word.id);
    if (!u) return [];
    return [{
      id: word.id,
      tile: word.japaneseWord,
      answer: word.meaning,
      correct: u.correct,
      srs: u.srs ? { from: u.oldLevel, to: u.newLevel } : null,
      href: isKanji ? `/kanji/${encodeURIComponent(word.id)}` : `/dictionary/words/${encodeURIComponent(word.id)}`,
      kanji: isKanji,
    }];
  });
}

/** "N5 · ma’no · +12 XP". */
export function resultSubtitle(setLabel: string, modeLabel: string | null, xpEarned?: number | null): string {
  return [setLabel, modeLabel, xpEarned && xpEarned > 0 ? `+${xpEarned} XP` : null].filter(Boolean).join(' · ');
}

/**
 * The one end screen every game uses (docs/GAMES_UNIFIED.md): fox, title,
 * score, subtitle, arcade card (arcade games only), the asked items, badges,
 * "Yana bir marta" and "Yopish". The page keeps its GameTopBar above it.
 */
export function GameResultView({
  gameType,
  correct,
  total,
  subtitle,
  items,
  itemsPending = false,
  arcade,
  note,
  badges = [],
  error,
  onAgain,
  closeHref,
}: {
  gameType: GameType;
  correct: number;
  total: number;
  subtitle: string;
  items: GameResultItem[];
  /** Arcade games render before the submit answers; the list fills in after. */
  itemsPending?: boolean;
  /** Score/combo and record cards of the arcade games. */
  arcade?: ReactNode;
  /** A line under the list (MIXED: matching rounds do not count). */
  note?: string;
  badges?: EarnedBadge[];
  /** The submit failed: the score is still shown, the list is not. */
  error?: string | null;
  onAgain: () => void;
  closeHref: string;
}) {
  const perfect = total > 0 && correct === total;
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="mx-auto flex max-w-xl flex-col gap-4"
    >
      <div className="flex flex-col items-center gap-1.5 py-2 text-center">
        <Image
          src={perfect ? '/mascot/fox-celebrate-v1.png' : '/mascot/fox-encourage-v1.png'}
          alt=""
          width={120}
          height={120}
          priority
          className="h-[120px] w-[120px] object-contain"
        />
        <h2 className="text-xl font-black text-text-primary">
          {perfect ? 'Barakalla!' : `${GAME_SHORT_NAME[gameType]} tugadi`}
        </h2>
        <p className="text-[26px] font-black leading-tight text-primary tabular-nums">
          {correct} / {total} to‘g‘ri
        </p>
        {subtitle && <p className="text-xs text-text-secondary">{subtitle}</p>}
      </div>

      {arcade}

      {error && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-center text-sm text-danger">{error}</p>
      )}

      {itemsPending ? (
        <div className="flex items-center justify-center gap-2 py-4 text-sm text-text-muted">
          <Loader2 size={16} className="animate-spin text-primary" /> Natija saqlanmoqda…
        </div>
      ) : items.length > 0 && (
        <div className="overflow-hidden rounded-[20px] border border-border bg-surface">
          {items.map((item, i) => {
            const row = (
              <>
                <span
                  className={cn(
                    'grid h-11 min-w-11 max-w-[7.5rem] shrink-0 place-items-center rounded-xl px-1.5 font-semibold text-text-primary',
                    item.correct ? 'bg-success/15' : 'bg-danger/10',
                    item.kanji || item.tile.length <= 1 ? 'font-kanji text-[26px] leading-none'
                      : item.tile.length <= 3 ? 'text-base' : 'text-xs',
                  )}
                >
                  <span className="truncate">{item.tile}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-extrabold text-text-primary">{item.answer}</span>
                  <span className="block text-xs text-text-secondary">
                    {item.correct ? 'to‘g‘ri' : 'xato'}
                    {item.srs ? ` · SRS ${item.srs.from} → ${item.srs.to}` : ''}
                  </span>
                </span>
                {item.correct
                  ? <CircleCheck size={22} className="shrink-0 text-success" aria-label="to‘g‘ri" />
                  : <CircleX size={22} className="shrink-0 text-danger" aria-label="xato" />}
              </>
            );
            const cls = cn('flex items-center gap-3 px-3.5 py-2.5', i > 0 && 'border-t border-border/70');
            return item.href ? (
              <Link key={`${item.id}-${i}`} href={item.href} className={cn(cls, 'transition-colors hover:bg-surface-2/60')}>{row}</Link>
            ) : (
              <div key={`${item.id}-${i}`} className={cls}>{row}</div>
            );
          })}
        </div>
      )}

      {note && <p className="text-center text-[11px] text-text-muted">{note}</p>}

      {badges.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2">
          {badges.map((badge) => (
            <span key={badge.id} title={badge.description} className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-3 py-1.5 text-xs font-bold text-accent">
              <BadgeIcon icon={badge.icon} size={16} className="text-accent" /> {badge.name}
            </span>
          ))}
        </div>
      )}

      <button type="button" onClick={onAgain} className="btn-primary flex w-full items-center justify-center gap-2 py-3">
        <RefreshCw size={17} /> Yana bir marta
      </button>
      <Link href={closeHref} className="btn-ghost flex w-full items-center justify-center py-3">
        Yopish
      </Link>
    </motion.div>
  );
}

/**
 * Arcade games' run card (score/combo and the record), in the same card style
 * as the item list.
 */
export function ArcadeResultCard({
  label,
  value,
  record,
  stats,
}: {
  label: string;
  value: number;
  /** Set when this run beat the previous best. */
  record?: { previous: number; unit?: string } | null;
  stats: { label: string; value: number; isNew?: boolean }[];
}) {
  return (
    <div className={cn('overflow-hidden rounded-[20px] border bg-surface', record ? 'border-accent/50' : 'border-border')}>
      <div className="px-4 pb-3 pt-4 text-center">
        <p className="text-[10px] font-bold uppercase tracking-widest text-text-muted">{label}</p>
        <p className="mt-1 text-4xl font-black leading-none text-accent tabular-nums">{value}</p>
        {record && (
          <p className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-accent">
            <Trophy size={12} /> Yangi rekord! Avvalgi: {record.previous}{record.unit ? ` ${record.unit}` : ''}
          </p>
        )}
      </div>
      <div className="grid border-t border-border/70" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
        {stats.map((stat, i) => (
          <div key={stat.label} className={cn('px-2 py-3 text-center', i > 0 && 'border-l border-border/70')}>
            <p className="text-lg font-extrabold leading-none text-text-primary tabular-nums">{stat.value}</p>
            <p className="mt-1 text-[10px] text-text-muted">
              {stat.label}{stat.isNew && <span className="ml-1 font-black uppercase text-accent">yangi</span>}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
