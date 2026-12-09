'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { GameSetup } from '@/components/games/GameSetup';
import { BlockBlastGame, type BlockStats } from '@/components/games/BlockBlastGame';
import { GameTopBar, type GameProgress } from '@/components/games/GameTopBar';
import { ArcadeResultCard, GameResultView, resultItems, resultSubtitle } from '@/components/games/GameResultView';
import { GameLoading } from '@/components/games/GameFrame';
import { useGameSession, type GameSessionOptions } from '@/hooks/useGameSession';
import { useGameSubmit } from '@/hooks/useGameSubmit';
import { useAuth } from '@/context/AuthContext';
import { useGameSource } from '@/lib/gameSource';
import { isMuted, setMuted, startMusic, unlockAudio } from '@/lib/gameAudio';
import { usePremiumGate } from '@/components/premium/PremiumSheet';
import type { GameAnswer, GameType } from '@/lib/types';

type Step = 'setup' | 'starting' | 'play' | 'results';
type StartOptions = GameSessionOptions & { label?: string };

export default function BlocksGamePage() {
  return <Suspense fallback={null}><BlocksGameContent /></Suspense>;
}

function BlocksGameContent() {
  const GAME_TYPE: GameType = 'BLOCKS';
  const src = useGameSource(GAME_TYPE);
  const { user } = useAuth();
  const { session, isLoading: sessionLoading, error: sessionError, quotaExceeded, fetchSession, reset: resetSession } = useGameSession();
  // Blok jumboq is Premium: free learners see it behind the paywall.
  usePremiumGate('games');
  const { result, isLoading: submitLoading, error: submitError, submit, reset: resetSubmit } = useGameSubmit();
  const [step, setStep] = useState<Step>(src.topicId ? 'starting' : 'setup');
  const [stats, setStats] = useState<BlockStats | null>(null);
  const [progress, setProgress] = useState<GameProgress | null>(null);
  const [muted, setMutedState] = useState(false);
  const [setLabel, setSetLabel] = useState(src.setLabel);
  const [round, setRound] = useState(0);
  const lastOptions = useRef<StartOptions | null>(null);

  useEffect(() => { setMutedState(isMuted()); }, []);
  const toggleSound = () => {
    const next = !muted;
    setMutedState(next);
    setMuted(next);
    if (!next && step === 'play') { unlockAudio(); startMusic(); }
  };

  const handleStart = useCallback(async (opts: StartOptions) => {
    // The word pool feeds the question gate, which repeats for as long as the
    // run lasts, so a modest pool is plenty.
    lastOptions.current = opts;
    if (opts.label) setSetLabel(opts.label);
    setProgress(null);
    setStep('starting');
    const s = await fetchSession({ ...opts, limit: Math.min(opts.limit ?? 20, 30) });
    if (s) setRound((r) => r + 1);
    setStep(s ? 'play' : 'setup');
  }, [fetchSession]);

  // Opened from a topic, the topic is already chosen: start straight away, as the app does.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!src.topicId || autoStarted.current) return;
    autoStarted.current = true;
    void handleStart({ gameType: GAME_TYPE, topicId: src.topicId, limit: 20, dueOnly: false });
  }, [GAME_TYPE, handleStart, src.topicId]);

  const handleComplete = useCallback(async (answers: GameAnswer[], blockStats: BlockStats) => {
    setStats(blockStats);
    setStep('results');
    // Show the summary immediately; the XP line and the word list fill in when
    // the submit resolves. An empty answer list means no question was ever reached.
    if (session && answers.length > 0) await submit(session.sessionId, answers);
  }, [session, submit]);

  const handlePlayAgain = useCallback(() => {
    resetSession(); resetSubmit();
    setStats(null);
    if (lastOptions.current) void handleStart(lastOptions.current);
    else setStep('setup');
  }, [handleStart, resetSession, resetSubmit]);

  const questions = stats ? stats.questionsCorrect + stats.questionsWrong : 0;

  return (
    <div data-game-active={step === 'setup' ? undefined : 'true'} className="mx-auto w-full max-w-2xl px-0 pb-8 pt-4 sm:px-6 sm:py-8">
      <GameTopBar
        closeHref={src.closeHref}
        progress={step === 'results' ? 1 : (progress?.done ?? 0) / 100}
        chip={{ kind: 'star', value: stats?.questionsCorrect ?? progress?.correct ?? 0, label: 'To‘g‘ri javoblar' }}
        sound={{ muted, onToggle: toggleSound }}
      />

      {step === 'starting' ? (
        <GameLoading text="O‘yin tayyorlanmoqda…" />
      ) : step === 'setup' ? (
        <GameSetup gameType={GAME_TYPE} isLoading={sessionLoading} error={sessionError} quotaExceeded={quotaExceeded} defaultTopicId={src.topicId} onStart={handleStart} />
      ) : step === 'play' && session ? (
        <BlockBlastGame key={round} session={session} userId={user?.id} onComplete={handleComplete} onProgress={setProgress} />
      ) : step === 'results' && stats ? (
        <GameResultView
          gameType={GAME_TYPE}
          correct={stats.questionsCorrect}
          total={questions}
          subtitle={resultSubtitle(setLabel, null, result?.xpEarned)}
          items={resultItems(session, result)}
          itemsPending={submitLoading}
          error={submitError}
          arcade={(
            <ArcadeResultCard
              label="To‘plangan ball"
              value={stats.score}
              record={stats.isNewHighScore && stats.prevHighScore > 0 ? { previous: stats.prevHighScore } : null}
              stats={[
                { label: 'Eng yuqori ball', value: Math.max(stats.prevHighScore, stats.score), isNew: stats.isNewHighScore },
                { label: 'Tozalangan qator', value: stats.lines },
                { label: 'Eng uzun kombo', value: stats.bestCombo },
                { label: 'Toza taxta', value: stats.perfectClears },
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
