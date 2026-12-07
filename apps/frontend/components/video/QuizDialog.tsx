'use client';

/** «Video bo‘yicha test»: one question at a time, checked here (practice, nothing is awarded). */

import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ShortQuestion } from '@/lib/videoApi';
import type { ShortLine } from '@/lib/videoModel';

export function QuizDialog({ questions, lines, onClose, onPlayLine }: {
  questions: ShortQuestion[]; lines: ShortLine[]; onClose: () => void; onPlayLine: (line: ShortLine) => void;
}) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const q = questions[i];
  const done = i >= questions.length;
  const line = q?.lineIdx != null ? lines[q.lineIdx] : null;
  const answer = (k: number) => { if (picked !== null) return; setPicked(k); if (k === q.correctIdx) setRight((n) => n + 1); };
  const next = () => { setPicked(null); setI((n) => n + 1); };

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Video bo‘yicha test">
      <div className="w-full max-w-lg space-y-4 rounded-3xl bg-surface p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-extrabold text-primary">VIDEO BO‘YICHA TEST</span>
          <button type="button" aria-label="Yopish" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full hover:bg-surface-2/60"><X className="h-5 w-5" /></button>
        </div>
        {done ? (
          <div className="space-y-4 py-4 text-center">
            <p className="text-4xl font-extrabold">{right} / {questions.length}</p>
            <p className="font-semibold text-text-secondary">{right === questions.length ? 'Barchasi to‘g‘ri!' : 'Xatolarni videoda qayta eshitib ko‘ring.'}</p>
            <button type="button" onClick={onClose} className="h-12 w-full rounded-full bg-primary font-extrabold text-on-primary">Videoga qaytish</button>
          </div>
        ) : (
          <>
            <div className="flex gap-1">{questions.map((_, k) => <span key={k} className={cn('h-1.5 flex-1 rounded-full', k < i ? 'bg-primary' : k === i ? 'bg-primary/60' : 'bg-surface-2')} />)}</div>
            <p className="text-xl font-extrabold leading-snug">{q.prompt}</p>
            {line && (
              <button type="button" onClick={() => onPlayLine(line)} className="w-full rounded-2xl border border-border px-4 py-3 text-left hover:border-primary/50">
                <span className="block text-lg font-bold" lang="ja">{line.jp}</span>
                <span className="text-xs font-bold text-text-muted">▶ Shu gapni eshitish</span>
              </button>
            )}
            <div className="space-y-2">
              {q.choices.map((choice, k) => {
                const isRight = picked !== null && k === q.correctIdx;
                const isWrong = picked === k && k !== q.correctIdx;
                return (
                  <button key={k} type="button" onClick={() => answer(k)} aria-pressed={picked === k}
                    className={cn('flex w-full items-center gap-2 rounded-2xl border-2 px-4 py-3 text-left font-bold transition-colors',
                      isRight ? 'border-primary bg-primary/10' : isWrong ? 'border-[#E0A23A] bg-[#E0A23A]/10' : 'border-border hover:border-primary/40')}>
                    <span className="flex-1">{choice}</span>
                    {isRight && <Check className="h-5 w-5 text-primary" />}
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={next} className={cn('h-12 w-full rounded-full font-extrabold', picked === null ? 'bg-surface-2/70' : 'bg-primary text-on-primary')}>
              {picked === null ? 'O‘tkazib yuborish' : i + 1 < questions.length ? 'Keyingi savol' : 'Natija'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
