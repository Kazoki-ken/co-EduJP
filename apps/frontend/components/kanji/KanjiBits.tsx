'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { kanjiHref, type KanjiBrief, type KanjiState } from '@/lib/kanjiApi';

/** The kanji drawn from its KanjiVG strokes — crisp at any size, no font needed. */
export function KanjiStrokesSvg({
  paths,
  label,
  strokeWidth = 4.2,
  className,
}: {
  paths: string[];
  label?: string;
  strokeWidth?: number;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 109 109" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={className}>
      <g fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
        {paths.map((d, i) => <path key={i} d={d} />)}
      </g>
    </svg>
  );
}

/**
 * One part of a kanji (亻, 氵, 艹…) drawn from the kanji's own strokes and
 * zoomed to fit its box, so radicals without a font glyph still look right.
 */
export function KanjiPartGlyph({ paths, label, className }: { paths: string[]; label: string; className?: string }) {
  const gRef = useRef<SVGGElement>(null);
  const [box, setBox] = useState<{ vb: string; w: number } | null>(null);

  useLayoutEffect(() => {
    const g = gRef.current;
    if (!g) return;
    try {
      const b = g.getBBox();
      if (!b.width && !b.height) return;
      const size = Math.max(b.width, b.height, 42) + 16;
      setBox({ vb: `${b.x + b.width / 2 - size / 2} ${b.y + b.height / 2 - size / 2} ${size} ${size}`, w: size * 0.042 });
    } catch { /* not rendered yet */ }
  }, [paths]);

  return (
    <svg viewBox={box?.vb ?? '0 0 109 109'} role="img" aria-label={label} className={className}>
      <g ref={gRef} fill="none" stroke="currentColor" strokeWidth={box?.w ?? 4.2} strokeLinecap="round" strokeLinejoin="round">
        {paths.map((d, i) => <path key={i} d={d} />)}
      </g>
    </svg>
  );
}

/** Five little bars: the SRS level (1–5) of a learned kanji. */
export function SrsBars({ level, className, barClassName }: { level: number | null; className?: string; barClassName?: string }) {
  return (
    <span aria-hidden="true" className={cn('grid grid-cols-5 gap-[3px]', className)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={cn('h-[5px] rounded-full', (level ?? 0) >= n ? 'bg-primary' : 'bg-surface-2', barClassName)} />
      ))}
    </span>
  );
}

export const STATE_LABEL: Record<KanjiState, string> = {
  new: 'Yangi',
  learning: 'O‘rganilmoqda',
  learned: 'O‘rganildi',
};

/** Tile colours for the three learner states (legend on the hub uses the same). */
export const STATE_TILE: Record<KanjiState, string> = {
  new: 'bg-surface border-border',
  learning: 'bg-primary/[0.07] border-primary/40',
  learned: 'bg-primary/25 border-primary/60',
};

/** A kanji tile linking to its card: big character, meaning underneath. */
export function KanjiTile({
  kanji,
  className,
  size = 'md',
  showSrs = false,
}: {
  kanji: Pick<KanjiBrief, 'char' | 'meaning' | 'state' | 'srsLevel' | 'due'>;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showSrs?: boolean;
}) {
  return (
    <Link
      href={kanjiHref(kanji.char)}
      aria-label={`${kanji.char} — ${kanji.meaning}${kanji.state !== 'new' ? `, ${STATE_LABEL[kanji.state].toLowerCase()}` : ''}`}
      className={cn(
        'relative flex flex-col items-center justify-center gap-0.5 rounded-xl border px-1 text-center transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-glow-sm',
        STATE_TILE[kanji.state],
        size === 'sm' && 'h-[62px]',
        size === 'md' && 'h-[86px]',
        size === 'lg' && 'h-[128px] rounded-2xl',
        className,
      )}
    >
      {showSrs && kanji.due && (
        <span className="absolute right-2 top-2 rounded-full bg-danger/10 px-1.5 py-px text-[9px] font-extrabold text-danger">VAQTI</span>
      )}
      <span
        className={cn(
          'font-kanji font-semibold leading-none text-text-primary',
          size === 'sm' && 'text-[26px]',
          size === 'md' && 'text-[32px]',
          size === 'lg' && 'text-[40px]',
        )}
      >
        {kanji.char}
      </span>
      <span className={cn('mt-1 max-w-full truncate font-semibold text-text-secondary', size === 'sm' ? 'text-[9px]' : size === 'lg' ? 'text-xs' : 'text-[11px]')}>
        {kanji.meaning}
      </span>
      {showSrs && <SrsBars level={kanji.srsLevel} className="mt-1.5 w-[72px]" />}
    </Link>
  );
}

/** A kanji that links to its card when it is in the catalog, plain text otherwise. */
export function KanjiLinkedText({
  text,
  known,
  className,
  linkClassName,
}: {
  text: string;
  known: Set<string>;
  className?: string;
  linkClassName?: string;
}) {
  return (
    <span className={className}>
      {Array.from(text).map((ch, i) =>
        known.has(ch) ? (
          <Link
            key={i}
            href={kanjiHref(ch)}
            title={`${ch} — kanji kartasi`}
            className={cn('border-b-2 border-dotted border-primary text-inherit hover:text-primary', linkClassName)}
          >
            {ch}
          </Link>
        ) : (
          <span key={i}>{ch}</span>
        ),
      )}
    </span>
  );
}

/**
 * A kanji search result: the character, meaning, readings and where it sits
 * in the course, with a "Kanji kartasi" call to action. Used by the hub's
 * search and by the dictionary (Kanji tab and the block above word results).
 */
export function KanjiResultCard({
  kanji,
  note,
  highlight = false,
  showState = true,
}: {
  kanji: KanjiBrief;
  /** Extra line, e.g. "topilgan 5 ta so‘zning hammasida bor". */
  note?: string;
  highlight?: boolean;
  showState?: boolean;
}) {
  return (
    <Link
      href={kanjiHref(kanji.char)}
      className={cn(
        'group flex flex-wrap sm:flex-nowrap items-center gap-4 rounded-xl border p-4 transition-all hover:border-primary hover:shadow-glow-sm',
        highlight ? 'border-primary/70 bg-gradient-to-r from-primary/10 to-surface' : 'border-border bg-surface',
      )}
    >
      <span className="grid h-16 w-16 shrink-0 place-items-center rounded-xl border border-primary/30 bg-surface font-kanji text-[40px] font-semibold leading-none text-text-primary">
        {kanji.char}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-base font-extrabold text-text-primary group-hover:text-primary transition-colors">{kanji.meaning}</span>
        <span className="text-[13px] text-primary">{kanji.romaji}</span>
        <span className="text-xs font-semibold text-text-muted">
          {kanji.level} · {kanji.categoryName}
          {showState && kanji.state !== 'new' && (
            <span className="text-primary"> · {kanji.state === 'learned' && kanji.srsLevel ? `SRS ${kanji.srsLevel}-daraja` : STATE_LABEL[kanji.state]}</span>
          )}
          {showState && kanji.saved && <span> · saqlangan</span>}
        </span>
        {note && <span className="text-xs font-semibold text-text-muted">{note}</span>}
      </span>
      <span className="btn-primary !px-3.5 !py-2 text-[13px] inline-flex items-center gap-1 shrink-0 max-sm:w-full max-sm:justify-center">
        Kanji kartasi <ChevronRight size={15} />
      </span>
    </Link>
  );
}
