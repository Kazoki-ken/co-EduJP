'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { GameSetup } from '@/components/games/GameSetup';
import { TestGame } from '@/components/games/TestGame';
import { GameResults } from '@/components/games/GameResults';
import { useGameSession } from '@/hooks/useGameSession';
import { useGameSubmit } from '@/hooks/useGameSubmit';
import { useGameReturn } from '@/lib/gameReturn';
import type { GameAnswer, GameType } from '@/lib/types';

type Step = 'starting' | 'setup' | 'play' | 'results';

export default function TestGamePage() {
  // useSearchParams needs a Suspense boundary in the app router.
  return (
    <Suspense fallback={null}>
      <TestGameContent />
    </Suspense>
  );
}

function TestGameContent() {
  const GAME_TYPE: GameType = 'TEST';
  const router = useRouter();
  const searchParams = useSearchParams();
  /** The dashboard links here with ?due=1 to jump straight into SRS review. */
  const dueOnly = searchParams.get('due') === '1';
  const topicId = searchParams.get('topicId') || undefined;
  const back = useGameReturn();
  const { session, isLoading: sessionLoading, error: sessionError, quotaExceeded, fetchSession, reset: resetSession } = useGameSession();
  const { result,  isLoading: submitLoading,  error: submitError,  submit,       reset: resetSubmit  } = useGameSubmit();
  const [step, setStep] = useState<Step>('starting');
  const autoStarted = useRef(false);

  const handleStart = useCallback(async (opts: Parameters<typeof fetchSession>[0]) => {
    setStep('starting');
    const s = await fetchSession(opts);
    setStep(s ? 'play' : 'setup');
  }, [fetchSession]);

  const quickStart = useCallback(() => handleStart({
    gameType: GAME_TYPE,
    topicId,
    limit: 20,
    dueOnly,
  }), [dueOnly, handleStart, topicId]);

  useEffect(() => {
    if (autoStarted.current) return;
    autoStarted.current = true;
    void quickStart();
  }, [quickStart]);

  const handleComplete = useCallback(async (answers: GameAnswer[]) => {
    if (!session) return;
    const r = await submit(session.sessionId, answers);
    if (r) setStep('results');
  }, [session, submit]);

  const handlePlayAgain = useCallback(() => {
    resetSession(); resetSubmit();
    void quickStart();
  }, [quickStart, resetSession, resetSubmit]);

  return (
    <div data-game-active={step === 'play' ? 'true' : undefined} className="page-container py-10">
      {/* Back link */}
      <Link href={back.href} className="inline-flex items-center gap-1.5 text-sm text-text-muted
                                     hover:text-primary transition-colors mb-8">
        <ChevronLeft size={14} /> {back.label}
      </Link>

      {submitError && (
        <div className="mb-4 p-3 rounded-xl bg-danger/10 border border-danger/30 text-danger text-sm">
          {submitError}
        </div>
      )}

      {submitLoading || step === 'starting' ? (
        <div className="flex items-center justify-center py-24 gap-3">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-text-muted">
            {step === 'starting' ? 'O‘yin tayyorlanmoqda…' : 'Natijalar saqlanmoqda…'}
          </span>
        </div>
      ) : step === 'setup' ? (
        <GameSetup gameType={GAME_TYPE} isLoading={sessionLoading} error={sessionError} quotaExceeded={quotaExceeded} defaultDueOnly={dueOnly} defaultTopicId={topicId} onStart={handleStart} />
      ) : step === 'play' && session ? (
        <TestGame session={session} onComplete={handleComplete} />
      ) : step === 'results' && result ? (
        <GameResults result={result} onPlayAgain={handlePlayAgain} onGoHome={() => router.push(back.href)} />
      ) : null}
    </div>
  );
}
