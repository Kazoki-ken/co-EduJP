'use client';

import Link from 'next/link';
import { BookOpen, X } from 'lucide-react';

/**
 * Shown when a game cannot start because too few words are saved — the very
 * first thing most new learners run into. A friendly explanation with a way
 * to the dictionary, instead of a red error line.
 */
export function NeedWordsDialog({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="need-words-title"
      className="fixed inset-0 z-[90] flex items-end justify-center bg-stone-950/50 p-4 sm:items-center"
      onClick={onClose}
    >
      <div className="w-full max-w-sm rounded-2xl border border-border bg-background p-6 text-center shadow-xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex justify-end">
          <button type="button" onClick={onClose} aria-label="Yopish" className="-mr-2 -mt-2 grid h-8 w-8 place-items-center rounded-full text-text-muted hover:bg-surface-2">
            <X size={18} />
          </button>
        </div>
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-primary/15 text-primary">
          <BookOpen size={26} />
        </div>
        <h3 id="need-words-title" className="text-xl font-extrabold text-text-primary">Avval so‘z saqlang</h3>
        <p className="mt-2 text-sm leading-relaxed text-text-secondary">{message}</p>
        <div className="mt-6 flex flex-col gap-2">
          <Link href="/dictionary" className="btn-primary py-2.5 text-sm">Lug‘atga o‘tish</Link>
          <button type="button" onClick={onClose} className="btn-ghost text-sm">Keyinroq</button>
        </div>
      </div>
    </div>
  );
}
