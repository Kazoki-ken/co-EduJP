'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useGameSession, type GameSessionOptions } from '@/hooks/useGameSession';
import { useGameSubmit } from '@/hooks/useGameSubmit';
import { useAuth } from '@/context/AuthContext';
import { useGameSource } from '@/lib/gameSource';
import { sfxComplete, unlockAudio } from '@/lib/gameAudio';
import { useGameSound } from '@/hooks/useGameSound';
import { GameTopBar, type GameProgress } from './GameTopBar';
import { GameResultView, resultItems, resultSubtitle } from './GameResultView';
import { GameLoading, GameStartError, useElapsed } from './GameFrame';
import type { GameAnswer, GameResult, GameSession, GameType } from '@/lib/types';

type Step = 'starting' | 'setup' | 'play' | 'submitting' | 'results' | 'error';

/** GameSetup's start options; `label` names the chosen words on the end screen. */
export type StartOptions = GameSessionOptions & { label?: string };

export interface SetupArgs {
  isLoading: boolean;
  error: string | null;
  quotaExceeded: boolean;
  /** Words from the URL (?topicId / ?due=1) to preselect. */
  topicId?: string;
  dueOnly: boolean;
  onStart: (opts: StartOptions) => void;
}

/**
 * One flow for the question games (Flashcard, Variantli test, Mos juftliklar,
 * Yozish amaliyoti, Aralash mashq) and both sources (docs/GAMES_UNIFIED.md):
 * top bar → setup or straight start → game → one end screen.
 *
 * Kanji (?source=kanji…) always starts straight away: the set was chosen on
 * the games hub. Words start straight away too when `autoStart` is set, and
 * fall back to the setup screen if that fails.
 */
export function GameRunner({
  gameType,
  wordsLimit,
  kanjiLimit = 20,
  autoStart = true,
  chip,
  renderSetup,
  renderGame,
  resultNote,
}: {
  gameType: GameType;
  wordsLimit: number;
  kanjiLimit?: number;
  autoStart?: boolean;
  /** star: ★ correct answers (label for screen readers). timer: MATCH clock. */
  chip: { kind: 'star'; label: string } | { kind: 'timer' };
  renderSetup?: (args: SetupArgs) => ReactNode;
  renderGame: (
    session: GameSession,
    onComplete: (answers: GameAnswer[]) => void,
    onProgress: (progress: GameProgress) => void,
  ) => ReactNode;
  resultNote?: (result: GameResult) => string | undefined;
}) {
  const src = useGameSource(gameType);
  const { isLoading: authLoading } = useAuth();
  const { session, isLoading: sessionLoading, error: sessionError, quotaExceeded, fetchSession, reset: resetSession } = useGameSession();
  const { result, error: submitError, submit, reset: resetSubmit } = useGameSubmit();
  const [step, setStep] = useState<Step>(src.isKanji || autoStart ? 'starting' : 'setup');
  const [progress, setProgress] = useState<GameProgress | null>(null);
  const [setLabel, setSetLabel] = useState(src.setLabel);
  const [round, setRound] = useState(0);
  const lastOptions = useRef<StartOptions | null>(null);
  const lastAnswers = useRef<GameAnswer[]>([]);
  const canSetup = !src.isKanji && !!renderSetup;
  const sound = useGameSound();

  // Decode the effects ahead of the first answer, so it is not silent.
  useEffect(() => { if (step === 'play') unlockAudio(); }, [step]);
  // The finish jingle, once the results are on screen.
  useEffect(() => { if (step === 'results') sfxComplete(); }, [step]);

  const start = useCallback(async (opts: StartOptions) => {
    resetSubmit();
    setProgress(null);
    setStep('starting');
    if (opts.label) setSetLabel(opts.label);
    lastOptions.current = opts;
    const s = await fetchSession(opts);
    if (s) setRound((r) => r + 1);
    setStep(s ? 'play' : canSetup ? 'setup' : 'error');
  }, [canSetup, fetchSession, resetSubmit]);

  const quickOptions = useCallback((): StartOptions => (src.kanjiOptions
    ? { gameType, ...src.kanjiOptions, limit: kanjiLimit }
    : { gameType, topicId: src.topicId, limit: wordsLimit, dueOnly: src.dueOnly }
  ), [gameType, kanjiLimit, src, wordsLimit]);

  const autoStarted = useRef(false);
  useEffect(() => {
    // Wait for the session token before asking for a game.
    if (authLoading || autoStarted.current || !(src.isKanji || autoStart)) return;
    autoStarted.current = true;
    void start(quickOptions());
  }, [authLoading, autoStart, quickOptions, src.isKanji, start]);

  const sendAnswers = useCallback(async (answers: GameAnswer[]) => {
    if (!session) return;
    lastAnswers.current = answers;
    setStep('submitting');
    const r = await submit(session.sessionId, answers);
    setStep(r ? 'results' : 'error');
  }, [session, submit]);

  /** "Yana bir marta": the same game with the same source and set. */
  const again = useCallback(() => {
    resetSession();
    void start(lastOptions.current ?? quickOptions());
  }, [quickOptions, resetSession, start]);

  const seconds = useElapsed(chip.kind === 'timer' && step === 'play', round);
  const total = progress?.total || session?.words.length || 0;
  const done = step === 'results' ? total : progress?.done ?? 0;
  const correct = step === 'results' && result ? result.totalCorrect : progress?.correct ?? 0;

  return (
    <div
      data-game-active={step === 'setup' ? undefined : 'true'}
      className="mx-auto w-full max-w-2xl px-0 pb-8 pt-4 sm:px-6 sm:py-8"
    >
      <GameTopBar
        closeHref={src.closeHref}
        progress={total ? done / total : 0}
        chip={chip.kind === 'timer' ? { kind: 'timer', seconds } : { kind: 'star', value: correct, label: chip.label }}
        sound={sound}
      />

      {step === 'starting' || step === 'submitting' ? (
        <GameLoading text={step === 'starting' ? 'O‘yin tayyorlanmoqda…' : 'Natijalar saqlanmoqda…'} />
      ) : step === 'setup' && renderSetup ? (
        renderSetup({
          isLoading: sessionLoading,
          error: sessionError,
          quotaExceeded,
          topicId: src.topicId,
          dueOnly: src.dueOnly,
          onStart: (opts) => void start(opts),
        })
      ) : step === 'play' && session ? (
        <div key={round}>{renderGame(session, (answers) => void sendAnswers(answers), setProgress)}</div>
      ) : step === 'results' && result ? (
        <GameResultView
          gameType={gameType}
          correct={result.totalCorrect}
          total={result.totalQuestions}
          subtitle={resultSubtitle(setLabel, src.modeLabel, result.xpEarned)}
          items={resultItems(session, result)}
          note={resultNote?.(result)}
          badges={result.badgesEarned}
          onAgain={again}
          closeHref={src.closeHref}
        />
      ) : submitError && session ? (
        <GameStartError message={submitError} onRetry={() => void sendAnswers(lastAnswers.current)} closeHref={src.closeHref} />
      ) : (
        <GameStartError
          message={sessionError ?? (src.isKanji ? 'Bu to‘plamda o‘ynash uchun kanji yetarli emas.' : 'O‘yinni boshlab bo‘lmadi.')}
          quotaExceeded={quotaExceeded}
          onRetry={() => void start(lastOptions.current ?? quickOptions())}
          closeHref={src.closeHref}
        />
      )}
    </div>
  );
}
