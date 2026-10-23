'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, Layers3, RotateCcw } from 'lucide-react';
import { FlashcardGame } from '@/components/games/FlashcardGame';
import { GameResults } from '@/components/games/GameResults';
import { UpgradeNotice } from '@/components/premium/UpgradeNotice';
import { useGameSession } from '@/hooks/useGameSession';
import { useGameSubmit } from '@/hooks/useGameSubmit';
import { useGameReturn } from '@/lib/gameReturn';
import type { GameAnswer, GameType } from '@/lib/types';

type Step = 'loading' | 'play' | 'submitting' | 'results' | 'error';

export default function CardsGamePage() {
  return (
    <Suspense fallback={null}>
      <CardsGameContent />
    </Suspense>
  );
}

function CardsGameContent() {
  const GAME_TYPE: GameType = 'FLASHCARD';
  const router = useRouter();
  const searchParams = useSearchParams();
  const topicId = searchParams.get('topicId') || undefined;
  const back = useGameReturn();
  const started = useRef(false);
  const [step, setStep] = useState<Step>('loading');

  const {
    session,
    error: sessionError,
    quotaExceeded,
    fetchSession,
    reset: resetSession,
  } = useGameSession();
  const {
    result,
    error: submitError,
    submit,
    reset: resetSubmit,
  } = useGameSubmit();

  const start = useCallback(async () => {
    resetSession();
    resetSubmit();
    setStep('loading');
    const nextSession = await fetchSession({
      gameType: GAME_TYPE,
      topicId,
      limit: 30,
      dueOnly: false,
    });
    setStep(nextSession ? 'play' : 'error');
  }, [fetchSession, resetSession, resetSubmit, topicId]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start();
  }, [start]);

  const complete = useCallback(async (answers: GameAnswer[]) => {
    if (!session) return;
    setStep('submitting');
    const nextResult = await submit(session.sessionId, answers);
    setStep(nextResult ? 'results' : 'error');
  }, [session, submit]);

  const returnHref = back.topicPath ?? (topicId ? `/library/topics/${topicId}` : '/games');

  return (
    <div data-game-active="true" className="mx-auto min-h-screen w-full max-w-4xl px-0 pb-8 pt-4 sm:px-6 sm:py-8">
      <div className="mb-5 flex items-center justify-between gap-4">
        <Link
          href={returnHref}
          aria-label="Ortga qaytish"
          className="grid h-11 w-11 place-items-center rounded-full border border-border bg-surface text-text-primary shadow-sm transition-colors hover:text-primary"
        >
          <ChevronLeft size={21} />
        </Link>
        <div className="flex items-center gap-2 text-sm font-extrabold text-text-primary">
          <Layers3 size={17} className="text-primary" /> Flashcard
        </div>
        <span className="w-11" aria-hidden="true" />
      </div>

      {step === 'loading' || step === 'submitting' ? (
        <div className="flex min-h-[65vh] flex-col items-center justify-center gap-3 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm font-semibold text-text-muted">
            {step === 'loading' ? 'Eng kerakli kartalar tanlanmoqda…' : 'Natijalar saqlanmoqda…'}
          </p>
        </div>
      ) : step === 'play' && session ? (
        <FlashcardGame session={session} onComplete={complete} />
      ) : step === 'results' && result ? (
        <GameResults result={result} onPlayAgain={() => void start()} onGoHome={() => router.push(returnHref)} />
      ) : (
        <div className="mx-auto max-w-lg py-12">
          {quotaExceeded ? (
            <UpgradeNotice message={sessionError ?? 'Bu o‘yin Premium bilan ochiladi.'} reason="games" />
          ) : (
            <div className="rounded-2xl border border-danger/25 bg-danger/10 p-5 text-sm text-danger">
              {submitError ?? sessionError ?? 'Flashcard o‘yinini boshlab bo‘lmadi.'}
            </div>
          )}
          <button type="button" onClick={() => void start()} className="btn-primary mt-4 flex w-full items-center justify-center gap-2 py-3">
            <RotateCcw size={17} /> Qayta urinish
          </button>
        </div>
      )}
    </div>
  );
}
