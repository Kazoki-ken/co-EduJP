'use client';

/**
 * The spoken line as karaoke: each word lights up while it is said (the
 * admin's word times, else an estimate), words with a card or a note are
 * buttons, furigana sits over kanji. `tone="over"` is white on the video;
 * `tone="page"` follows the site's day/night colours.
 */

import { memo, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { isTappable, karaokeState, lineTimeline, type ShortLine } from '@/lib/videoModel';

function SubtitleLineBase({ line, positionMs, selected = null, onWord, tone = 'over', size = 'text-3xl', furigana = true, center = true }: {
  line: ShortLine; positionMs: number | null; selected?: number | null; onWord?: (index: number) => void;
  tone?: 'over' | 'page'; size?: string; furigana?: boolean; center?: boolean;
}) {
  const segments = useMemo(() => lineTimeline(line), [line]);
  const over = tone === 'over';
  return (
    <div lang="ja" className={cn('flex flex-wrap items-end gap-x-0.5 gap-y-1 font-bold leading-snug', size, center && 'justify-center', over ? 'text-[#FAF9F6] [text-shadow:0_1px_4px_rgba(0,0,0,.6)]' : 'text-text-primary')}>
      {segments.map((segment, i) => {
        const index = segment.wordIndex;
        const tappable = index !== null && isTappable(line.words[index]) && !!onWord;
        const state = selected !== null ? (index === selected ? 'current' : 'idle') : positionMs === null ? 'idle' : karaokeState(segment, positionMs);
        const lit = state === 'current' && !segment.punct;
        const body = segment.tokens.map((token, t) => (
          furigana && token.reading
            ? <ruby key={t}>{token.text}<rt className={cn('text-[0.42em] font-semibold', lit ? 'text-[#202817]' : over ? 'text-[#D7D2CB]' : 'text-text-muted')}>{token.reading}</rt></ruby>
            : <span key={t}>{token.text}</span>
        ));
        const chip = cn(
          'rounded-md px-1 transition-colors',
          tappable && 'border-b-2 border-[#9AAE47]',
          state === 'past' && !lit && (over ? 'bg-[#9AAE47]/25' : 'bg-primary/10'),
          lit && 'bg-[#9AAE47] text-[#202817] [text-shadow:none]',
        );
        if (segment.punct) return <span key={i}>{body}</span>;
        if (!tappable) return <span key={i} className={chip}>{body}</span>;
        const entry = line.words[index!];
        return (
          <button key={i} type="button" aria-label={`${entry.surface} so‘zi`} onClick={() => onWord?.(index!)}
            className={cn(chip, 'cursor-pointer font-bold hover:bg-[#9AAE47]/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#9AAE47]')}>
            {body}
          </button>
        );
      })}
    </div>
  );
}

export const SubtitleLine = memo(SubtitleLineBase);
