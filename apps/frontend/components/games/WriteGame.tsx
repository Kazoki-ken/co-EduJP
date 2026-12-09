'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Volume2, CheckCircle, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSafeTimeout } from '@/hooks/useSafeTimeout';
import { useKanaComposer } from '@/hooks/useKanaComposer';
import { isAnswerCorrect } from '@/lib/answerCheck';
import { speakWord as speak } from '@/lib/speak';
import { sfxAnswer } from '@/lib/gameAudio';
import type { GameSession, GameAnswer } from '@/lib/types';
import type { GameProgress } from './GameTopBar';
import { KanaAnswerField, KanaKeyboard } from './KanaKeyboard';

type WriteState = 'idle' | 'correct' | 'wrong';

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

interface WriteGameProps {
  session:    GameSession;
  onComplete: (answers: GameAnswer[]) => void;
  /** Feeds the page's top bar (progress line and ★). */
  onProgress?: (progress: GameProgress) => void;
}

export function WriteGame({ session, onComplete, onProgress }: WriteGameProps) {
  const delay = useSafeTimeout();
  const words      = session.words;
  const [index,    setIndex]    = useState(0);
  const [state,    setState]    = useState<WriteState>('idle');
  const [answers,  setAnswers]  = useState<GameAnswer[]>([]);
  const [correctCount, setCorrectCount] = useState(0);
  const startedAt  = useRef<number>(Date.now());

  const currentWord = words[index];

  const handleSubmit = useCallback((input: string) => {
    if (state !== 'idle' || !input.trim()) return;

    const timeMs = Date.now() - startedAt.current;

    // Uses the same normalisation as the server so the feedback shown here
    // always agrees with the score that comes back from /games/submit.
    // 'toJapanese': this game asks for the Japanese, so kanji, hiragana and
    // katakana all pass — but typing the Uzbek prompt back does not.
    const isCorrect = isAnswerCorrect(currentWord, input, 'toJapanese');

    setState(isCorrect ? 'correct' : 'wrong');
    sfxAnswer(isCorrect);
    if (isCorrect) setCorrectCount((n) => n + 1);
    const newAnswer: GameAnswer = { wordId: currentWord.id, answer: input.trim(), timeMs };
    const updatedAnswers = [...answers, newAnswer];
    setAnswers(updatedAnswers);

    // A wrong answer stays up a little longer, so the right form can be read.
    delay(() => {
      if (index + 1 >= words.length) {
        onComplete(updatedAnswers);
      } else {
        setIndex((i) => i + 1);
      }
    }, isCorrect ? 1100 : 1700);
  }, [state, currentWord, index, words, answers, onComplete, delay]);

  // Japanese is typed on our kana keyboard (or the device's own, if it has one).
  const kana = useKanaComposer({ onSubmit: handleSubmit, disabled: state !== 'idle' });
  const { reset } = kana;

  useEffect(() => {
    reset();
    setState('idle');
    startedAt.current = Date.now();
  }, [index, reset]);

  const handleTts = useCallback(() => speak(currentWord), [currentWord]);

  useEffect(() => {
    onProgress?.({ done: answers.length, total: words.length, correct: correctCount });
  }, [answers.length, correctCount, words.length, onProgress]);

  return (
    <div className="max-w-xl mx-auto">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={index}
          initial={{ opacity: 0, x: 28 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -28 }}
          transition={{ duration: 0.28, ease: EASE_OUT }}
          className="space-y-4"
        >
          {/* Prompt — the Uzbek meaning; the Japanese is what we're asking for,
              so neither the word nor its audio may be shown before answering. */}
          <div className="card-glass p-7 sm:p-8 text-center">
            <p className="text-xs text-text-muted mb-3 font-medium uppercase tracking-widest">
              {"Yaponchasini yozing"}
            </p>
            <p className="text-3xl font-bold text-text-primary leading-snug">
              {currentWord.meaning}
            </p>
          </div>

          <KanaAnswerField composer={kana} verdict={state} />

          {/* Feedback */}
          <AnimatePresence initial={false}>
            {state !== 'idle' && (
              <motion.div
                initial={{ opacity: 0, height: 0, y: -6 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3, ease: EASE_OUT }}
                className="overflow-hidden"
              >
                <div
                  className={cn(
                    'flex items-start gap-2.5 p-4 rounded-xl border text-sm',
                    state === 'correct'
                      ? 'bg-success/10 border-success/40 text-success'
                      : 'bg-danger/10 border-danger/40 text-danger',
                  )}
                >
                  <motion.span
                    initial={{ scale: 0, rotate: -30 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 18, delay: 0.05 }}
                    className="shrink-0 mt-0.5"
                  >
                    {state === 'correct' ? <CheckCircle size={16} /> : <XCircle size={16} />}
                  </motion.span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold">
                      {state === 'correct' ? "To‘g‘ri!" : "Noto‘g‘ri"}
                    </p>

                    {/* Always reveal the Japanese afterwards — right or wrong,
                        seeing the written form is the point of this drill. */}
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className="text-text-muted">Javob:</span>
                      <span className="text-text-primary font-bold text-lg">
                        {currentWord.japaneseWord}
                      </span>
                      {currentWord.hiragana && currentWord.hiragana !== currentWord.japaneseWord && (
                        <span className="text-primary/80">({currentWord.hiragana})</span>
                      )}
                      <button
                        onClick={handleTts}
                        title="Talaffuzni eshitish"
                        className="p-1.5 rounded-lg hover:bg-surface-2 text-text-muted hover:text-primary transition-colors"
                      >
                        <Volume2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Example sentence (shown after answer) */}
          {state !== 'idle' && currentWord.exampleSentence && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.08, ease: EASE_OUT }}
              className="card-glass p-4 text-sm space-y-1"
            >
              <p className="text-text-secondary">{currentWord.exampleSentence}</p>
              {currentWord.exampleTranslation && (
                <p className="text-text-muted italic">{currentWord.exampleTranslation}</p>
              )}
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Outside the per-word animation, so the keyboard stays put between
          words; pinned to the bottom of the screen like a phone keyboard. */}
      <KanaKeyboard composer={kana} docked />
    </div>
  );
}
