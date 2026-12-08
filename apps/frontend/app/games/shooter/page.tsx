'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Rocket } from 'lucide-react';
import { GameSetup } from '@/components/games/GameSetup';
import { ShooterCanvas, type ArcadeStats } from '@/components/games/ShooterCanvas';
import { GameTopBar, type GameProgress } from '@/components/games/GameTopBar';
import { ArcadeResultCard, GameResultView, resultItems, resultSubtitle } from '@/components/games/GameResultView';
import { GameLoading } from '@/components/games/GameFrame';
import { useGameSession, type GameSessionOptions } from '@/hooks/useGameSession';
import { useGameSubmit } from '@/hooks/useGameSubmit';
import { useAuth } from '@/context/AuthContext';
import { useGameSource } from '@/lib/gameSource';
import { isGameLocked } from '@/lib/gameAccess';
import { sfxComplete, unlockAudio } from '@/lib/gameAudio';
import { useGameSound } from '@/hooks/useGameSound';
import type { GameAnswer, GameType } from '@/lib/types';

type Step = 'setup' | 'starting' | 'play' | 'results';
type StartOptions = GameSessionOptions & { label?: string };

export default function ShooterPage() {
  return <Suspense fallback={null}><ShooterContent /></Suspense>;
}

function ShooterContent() {
  const GAME_TYPE: GameType = 'SHOOTER';
  const src = useGameSource(GAME_TYPE);
  const { user, isLoading: authLoading } = useAuth();
  const { session, isLoading: sessionLoading, error: sessionError, quotaExceeded, fetchSession, reset: resetSession } = useGameSession();
  // No submit gate here: the end screen renders from local arcade stats
  // immediately and the server's XP and word list appear when it lands.
  const { result, isLoading: submitLoading, error: submitError, submit, reset: resetSubmit } = useGameSubmit();
  const [step, setStep] = useState<Step>('setup');
  const [arcade, setArcade] = useState<ArcadeStats | null>(null);
  const [progress, setProgress] = useState<GameProgress | null>(null);
  const [setLabel, setSetLabel] = useState(src.setLabel);
  const [round, setRound] = useState(0);
  const lastOptions = useRef<StartOptions | null>(null);
  const sound = useGameSound();

  // Decode the effects before the first shot, and ring the finish jingle.
  useEffect(() => { if (step === 'play') unlockAudio(); }, [step]);
  useEffect(() => { if (step === 'results') sfxComplete(); }, [step]);

  const handleStart = useCallback(async (opts: StartOptions) => {
    // One wave holds 8–12 planets; the run itself is endless and just
    // reshuffles this pool into a fresh wave each time.
    lastOptions.current = opts;
    if (opts.label) setSetLabel(opts.label);
    setProgress(null);
    setStep('starting');
    const s = await fetchSession({ ...opts, limit: Math.min(opts.limit ?? 10, 12) });
    if (s) setRound((r) => r + 1);
    setStep(s ? 'play' : 'setup');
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
    if (lastOptions.current) void handleStart(lastOptions.current);
    else setStep('setup');
  }, [handleStart, resetSession, resetSubmit]);

  if (authLoading) {
    return <GameLoading text="Yuklanmoqda…" />;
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

  const asked = arcade ? arcade.correct + arcade.wrong : 0;

  return (
    <div
      data-game-active={step === 'setup' ? undefined : 'true'}
      className={step === 'play' ? 'mx-auto w-full max-w-4xl px-4 py-6' : 'mx-auto w-full max-w-2xl px-0 pb-8 pt-4 sm:px-6 sm:py-8'}
    >
      <GameTopBar
        closeHref={src.closeHref}
        progress={step === 'results' ? 1 : progress && progress.total ? progress.done / progress.total : 0}
        chip={{ kind: 'star', value: arcade?.correct ?? progress?.correct ?? 0, label: 'Topilgan sayyoralar' }}
        sound={sound}
      />

      {step === 'starting' ? (
        <GameLoading text="O‘yin tayyorlanmoqda…" />
      ) : step === 'setup' ? (
        <GameSetup gameType={GAME_TYPE} isLoading={sessionLoading} error={sessionError} quotaExceeded={quotaExceeded} defaultTopicId={src.topicId} onStart={handleStart} />
      ) : step === 'play' && session ? (
        <ShooterCanvas key={round} session={session} onComplete={handleComplete} onProgress={setProgress} />
      ) : step === 'results' && arcade ? (
        <GameResultView
          gameType={GAME_TYPE}
          correct={arcade.correct}
          total={asked}
          subtitle={resultSubtitle(setLabel, null, result?.xpEarned)}
          items={resultItems(session, result)}
          itemsPending={submitLoading}
          error={submitError}
          arcade={(
            <ArcadeResultCard
              label="To‘plangan XP"
              value={arcade.scoreXp}
              record={arcade.isNewHighScore ? { previous: arcade.prevHighScore, unit: 'XP' } : null}
              stats={[
                { label: 'Eng yuqori XP', value: Math.max(arcade.prevHighScore, arcade.scoreXp), isNew: arcade.isNewHighScore },
                { label: 'Eng yuqori daraja', value: Math.max(arcade.prevHighestLevel, arcade.level), isNew: arcade.isNewHighestLevel },
                { label: 'Eng uzun seriya', value: arcade.bestStreak },
                { label: 'To‘lqin', value: arcade.waves },
              ]}
            />
          )}
          note="Bu rejim so‘zlarning takrorlash jadvaliga ta’sir qilmaydi."
          badges={result?.badgesEarned}
          onAgain={handlePlayAgain}
          closeHref={src.closeHref}
        />
      ) : null}
    </div>
  );
}
