'use client';

import { useRef, useState } from 'react';
import { animate, motion, type PanInfo, useMotionValue, useTransform } from 'framer-motion';
import { Check, RotateCcw, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { GameAnswer, GameSession, SessionWord } from '@/lib/types';

const UNKNOWN_ANSWER = '__FLASHCARD_UNKNOWN__';

export function FlashcardGame({
  session,
  onComplete,
}: {
  session: GameSession;
  onComplete: (answers: GameAnswer[]) => void;
}) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [answers, setAnswers] = useState<GameAnswer[]>([]);
  const [locked, setLocked] = useState(false);
  const cardStartedAt = useRef(Date.now());
  const lockedRef = useRef(false);

  const x = useMotionValue(0);
  const rotate = useTransform(x, [-280, 0, 280], [-16, 0, 16]);
  const knowOpacity = useTransform(x, [35, 145], [0, 1]);
  const unknownOpacity = useTransform(x, [-145, -35], [1, 0]);

  const current = session.words[index];
  const next = session.words[index + 1];
  const knownCount = answers.filter((answer) => answer.answer !== UNKNOWN_ANSWER).length;
  const unknownCount = answers.length - knownCount;

  const choose = async (known: boolean) => {
    if (!current || lockedRef.current) return;
    lockedRef.current = true;
    setLocked(true);

    const nextAnswers = [
      ...answers,
      {
        wordId: current.id,
        answer: known ? current.meaning : UNKNOWN_ANSWER,
        timeMs: Date.now() - cardStartedAt.current,
      },
    ];
    setAnswers(nextAnswers);

    await new Promise<void>((resolve) => {
      animate(x, known ? window.innerWidth * 1.25 : -window.innerWidth * 1.25, {
        duration: 0.24,
        ease: 'easeOut',
        onComplete: resolve,
      });
    });

    if (index === session.words.length - 1) {
      onComplete(nextAnswers);
      return;
    }

    setIndex((value) => value + 1);
    setFlipped(false);
    cardStartedAt.current = Date.now();
    x.set(0);
    lockedRef.current = false;
    setLocked(false);
  };

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x > 90 || info.velocity.x > 650) {
      void choose(true);
    } else if (info.offset.x < -90 || info.velocity.x < -650) {
      void choose(false);
    } else {
      animate(x, 0, { type: 'spring', stiffness: 420, damping: 32 });
    }
  };

  if (!current) return null;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col">
      <div className="mb-4">
        <div className="flex items-center justify-between gap-3 text-xs font-bold">
          <span className="text-danger">Bilmayman: {unknownCount}</span>
          <span className="text-text-primary">{index + 1} / {session.words.length}</span>
          <span className="text-success">Bilaman: {knownCount}</span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-3">
          <motion.div
            className="h-full rounded-full bg-primary"
            animate={{ width: `${((index + 1) / session.words.length) * 100}%` }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          />
        </div>
      </div>

      <div className="relative h-[min(55vh,450px)] min-h-[330px] w-full [perspective:1200px]">
        {next && (
          <div className="absolute inset-x-3 inset-y-2 translate-y-3 scale-[0.97] rounded-[28px] border border-border bg-surface-2 shadow-sm" aria-hidden="true">
            <span className="sr-only">{next.japaneseWord}</span>
          </div>
        )}

        <motion.div
          key={current.id}
          drag={locked ? false : 'x'}
          dragElastic={0.9}
          dragMomentum={false}
          onDragEnd={handleDragEnd}
          onTap={() => { if (!lockedRef.current) setFlipped((value) => !value); }}
          tabIndex={0}
          role="button"
          aria-label={flipped ? 'So‘z tomonini ko‘rsatish' : 'Tarjima tomonini ko‘rsatish'}
          onKeyDown={(event) => {
            if (event.key === ' ' || event.key === 'Enter') {
              event.preventDefault();
              setFlipped((value) => !value);
            }
            if (event.key === 'ArrowRight') void choose(true);
            if (event.key === 'ArrowLeft') void choose(false);
          }}
          style={{ x, rotate, touchAction: 'pan-y' }}
          className="absolute inset-0 cursor-grab select-none rounded-[28px] outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-primary"
        >
          <motion.div style={{ opacity: knowOpacity }} className="pointer-events-none absolute left-5 top-5 z-20 -rotate-6 rounded-xl border-2 border-success bg-success/10 px-3 py-1.5 text-sm font-black uppercase tracking-wider text-success">
            Bilaman
          </motion.div>
          <motion.div style={{ opacity: unknownOpacity }} className="pointer-events-none absolute right-5 top-5 z-20 rotate-6 rounded-xl border-2 border-danger bg-danger/10 px-3 py-1.5 text-sm font-black uppercase tracking-wider text-danger">
            Bilmayman
          </motion.div>

          <div
            className={cn(
              'relative h-full w-full rounded-[28px] shadow-[0_18px_50px_rgba(30,37,55,0.13)] transition-transform duration-500 [transform-style:preserve-3d]',
              flipped && '[transform:rotateY(180deg)]',
            )}
          >
            <CardFace word={current} back={false} />
            <CardFace word={current} back />
          </div>
        </motion.div>
      </div>

      <p className="mt-4 text-center text-[11px] font-medium text-text-muted">
        Kartani bosing — tarjima · Chapga — bilmayman · O‘ngga — bilaman
      </p>

      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        <button
          type="button"
          disabled={locked}
          onClick={() => void choose(false)}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-danger/30 bg-danger/10 px-4 text-sm font-extrabold text-danger transition-transform active:scale-95 disabled:opacity-50"
        >
          <X size={20} /> Bilmayman
        </button>
        <button
          type="button"
          disabled={locked}
          onClick={() => setFlipped((value) => !value)}
          aria-label="Kartani aylantirish"
          className="grid h-11 w-11 place-items-center rounded-full border border-border bg-surface text-text-muted shadow-sm transition-transform active:scale-95 disabled:opacity-50"
        >
          <RotateCcw size={18} />
        </button>
        <button
          type="button"
          disabled={locked}
          onClick={() => void choose(true)}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-success/30 bg-success/10 px-4 text-sm font-extrabold text-success transition-transform active:scale-95 disabled:opacity-50"
        >
          Bilaman <Check size={20} />
        </button>
      </div>
    </div>
  );
}

function CardFace({ word, back }: { word: SessionWord; back: boolean }) {
  return (
    <div
      className={cn(
        'absolute inset-0 flex flex-col items-center justify-center overflow-hidden rounded-[28px] border border-border bg-surface px-7 py-8 text-center [backface-visibility:hidden]',
        back && '[transform:rotateY(180deg)]',
      )}
    >
      <span className="absolute left-5 top-5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-text-muted">
        {back ? 'Tarjima' : 'So‘z'}
      </span>
      <p className={cn('max-w-full break-words font-extrabold leading-tight text-text-primary', back ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl')}>
        {back ? word.meaning : word.japaneseWord}
      </p>
      {!back && word.hiragana && word.hiragana !== word.japaneseWord && (
        <p className="mt-4 text-lg font-semibold text-text-muted">{word.hiragana}</p>
      )}
      {back && word.exampleTranslation && (
        <p className="mt-5 max-w-sm text-sm leading-relaxed text-text-muted">{word.exampleTranslation}</p>
      )}
    </div>
  );
}
