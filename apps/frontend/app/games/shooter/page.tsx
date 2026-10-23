'use client';

import { Suspense, useCallback, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, Rocket } from 'lucide-react';
import { GameSetup } from '@/components/games/GameSetup';
import { ShooterCanvas, type ArcadeStats } from '@/components/games/ShooterCanvas';
import { ShooterResults } from '@/components/games/ShooterResults';
import { useGameSession } from '@/hooks/useGameSession';
import { useGameSubmit } from '@/hooks/useGameSubmit';
import { useAuth } from '@/context/AuthContext';
import { useGameReturn } from '@/lib/gameReturn';
import { isGameLocked } from '@/lib/gameAccess';
import type { GameAnswer, GameType } from '@/lib/types';

type Step = 'setup' | 'play' | 'results';

export default function ShooterPage() {
  return <Suspense fallback={null}><ShooterContent /></Suspense>;
}

function ShooterContent() {
  const GAME_TYPE: GameType = 'SHOOTER';
  const router = useRouter();
  const searchParams = useSearchParams();
  const topicId = searchParams.get('topicId') || undefined;
  const back = useGameReturn();
  const { user, isLoading: authLoading } = useAuth();
  const { session, isLoading: sessionLoading, error: sessionError, quotaExceeded, fetchSession, reset: resetSession } = useGameSession();
  // No submitLoading gate here: the results screen renders from local arcade
  // stats immediately and the server's profile XP line appears when it lands.
  const { result, error: submitError, submit, reset: resetSubmit } = useGameSubmit();
  const [step, setStep] = useState<Step>('setup');
  const [arcade, setArcade] = useState<ArcadeStats | null>(null);

  const handleStart = useCallback(async (opts: Parameters<typeof fetchSession>[0]) => {
    // One wave holds 8–12 planets; the run itself is endless and just
    // reshuffles this pool into a fresh wave each time.
    const s = await fetchSession({ ...opts, limit: Math.min(opts.limit ?? 10, 12) });
    if (s) setStep('play');
  }, [fetchSession]);

  const handleComplete = useCallback(async (answers: GameAnswer[], stats: ArcadeStats) => {
    setArcade(stats);
    // Show the run summary even if the submit fails — the score is the
    // player's, not the server's, and it would be galling to lose it.
    setStep('results');
    if (session) await submit(session.sessionId, answers);
  }, [session, submit]);

  const handlePlayAgain = useCallback(() => {
    resetSession(); resetSubmit();
    setArcade(null);
    setStep('setup');
  }, [resetSession, resetSubmit]);

  if (authLoading) {
    return (
      <div className="page-container py-24 flex items-center justify-center gap-3">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <span className="text-text-muted">Yuklanmoqda…</span>
      </div>
    );
  }

  // The server refuses this game to everyone but admins while it is built.
  if (isGameLocked('/games/shooter', user?.role)) {
    return (
      <div className="page-container py-20 flex flex-col items-center gap-3 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-surface-2 text-text-muted">
          <Rocket size={26} />
        </span>
        <h1 className="text-xl font-extrabold text-text-primary">Kosmik otishma tez orada</h1>
        <p className="max-w-sm text-sm text-text-secondary">
          O&lsquo;yin hali tayyorlanmoqda. Ochilishi bilan shu yerda o&lsquo;ynay olasiz.
        </p>
        <Link href="/games" className="btn-ghost mt-2 text-sm">O&lsquo;yinlarga qaytish</Link>
      </div>
    );
  }


  return (
    // Full-width for the canvas
    <div
      data-game-active={step === 'play' ? 'true' : undefined}
      className={step === 'play' ? 'px-4 py-6' : 'page-container py-10'}
    >
      <Link href={back.href} className="inline-flex items-center gap-1.5 text-sm text-text-muted
                                     hover:text-primary transition-colors mb-6">
        <ChevronLeft size={14} /> {back.label}
      </Link>

      {submitError && (
        <div className="mb-4 p-3 rounded-xl bg-danger/10 border border-danger/30 text-danger text-sm">
          {submitError}
        </div>
      )}

      {step === 'setup' ? (
        <GameSetup gameType={GAME_TYPE} isLoading={sessionLoading} error={sessionError} quotaExceeded={quotaExceeded} defaultTopicId={topicId} onStart={handleStart} />
      ) : step === 'play' && session ? (
        <ShooterCanvas session={session} onComplete={handleComplete} />
      ) : step === 'results' && arcade ? (
        // Rendered as soon as the run ends; `result` fills in the profile
        // Profile XP appears a moment later when the submit resolves.
        <ShooterResults
          stats={arcade}
          result={result}
          onPlayAgain={handlePlayAgain}
          onGoHome={() => router.push(back.href)}
        />
      ) : null}
    </div>
  );
}
