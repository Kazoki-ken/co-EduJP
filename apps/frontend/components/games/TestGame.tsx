'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Volume2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSafeTimeout } from '@/hooks/useSafeTimeout';
import { speakWord as speak } from '@/lib/speak';
import { sfxAnswer } from '@/lib/gameAudio';
import type { GameSession, GameAnswer, SessionWord } from '@/lib/types';
import type { GameProgress } from './GameTopBar';

// Build 4 options: 1 correct + 3 distractors from the session pool (kanji also
// get the server's extra same-level kanji), never two identical texts.
function buildOptions(word: SessionWord, pool: SessionWord[]): string[] {
  const correct = word.meaning;
  const seen = new Set([correct]);
  const distractors: string[] = [];
  for (const w of [...pool].sort(() => Math.random() - 0.5)) {
    if (distractors.length >= 3) break;
    if (w.id === word.id || seen.has(w.meaning)) continue;
    seen.add(w.meaning);
    distractors.push(w.meaning);
  }

  // Pad with repeats if pool is tiny
  while (distractors.length < 3) {
    distractors.push(distractors[distractors.length - 1] ?? '—');
  }

  return [correct, ...distractors].sort(() => Math.random() - 0.5);
}

type AnswerState = 'idle' | 'correct' | 'wrong';

interface TestGameProps {
  session:    GameSession;
  onComplete: (answers: GameAnswer[]) => void;
  /** Feeds the page's top bar (progress line and ★). */
  onProgress?: (progress: GameProgress) => void;
}

export function TestGame({ session, onComplete, onProgress }: TestGameProps) {
  const delay = useSafeTimeout();
  const words       = session.words;
  const isKanji     = session.source === 'kanji';
  const reading     = isKanji && session.kanjiMode === 'reading';
  const pool        = useMemo(() => [...words, ...(session.distractors ?? [])], [words, session.distractors]);
  const [index,     setIndex]     = useState(0);
  const [options,   setOptions]   = useState<string[]>([]);
  const [selected,  setSelected]  = useState<string | null>(null);
  const [state,     setState]     = useState<AnswerState>('idle');
  const [answers,   setAnswers]   = useState<GameAnswer[]>([]);
  const startedAt   = useRef<number>(Date.now());

  const currentWord = words[index];

  // Rebuild options when index changes
  useEffect(() => {
    setOptions(buildOptions(currentWord, pool));
    setSelected(null);
    setState('idle');
    startedAt.current = Date.now();
  }, [index, pool]); // eslint-disable-line

  const handleSelect = useCallback((option: string) => {
    if (state !== 'idle') return;
    const timeMs  = Date.now() - startedAt.current;
    const correct = option === currentWord.meaning;
    setSelected(option);
    setState(correct ? 'correct' : 'wrong');
    sfxAnswer(correct);

    setAnswers((prev) => [
      ...prev,
      { wordId: currentWord.id, answer: option, timeMs },
    ]);

    // Advance after a moment
    delay(() => {
      if (index + 1 >= words.length) {
        onComplete([...answers, { wordId: currentWord.id, answer: option, timeMs }]);
      } else {
        setIndex((i) => i + 1);
      }
    }, 900);
  }, [state, currentWord, index, words, answers, onComplete, delay]);

  useEffect(() => {
    onProgress?.({
      done: answers.length,
      total: words.length,
      correct: answers.filter((a) => a.answer === words.find((w) => w.id === a.wordId)?.meaning).length,
    });
  }, [answers, words, onProgress]);

  // Keys 1–4 pick an option.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (state === 'idle' && n >= 1 && n <= options.length) handleSelect(options[n - 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, options, handleSelect]);

  // TTS
  const handleTts = useCallback(() => speak(currentWord), [currentWord]);

  return (
    <div className="max-w-xl mx-auto">
      {/* Question card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={index}
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -30 }}
          transition={{ duration: 0.25 }}
        >
          <div className="card-glass p-8 text-center mb-5">
            <p className="text-xs text-text-muted mb-3 font-bold">
              {!isKanji ? 'Bu so‘z nimani anglatadi?' : reading ? 'Bu kanji qanday o‘qiladi?' : 'Bu kanji nimani anglatadi?'}
            </p>
            <div className="flex items-center justify-center gap-3">
              <p className={cn(
                'font-bold text-text-primary',
                isKanji ? 'font-kanji text-[96px] sm:text-[112px] font-semibold leading-none my-2' : 'text-4xl tracking-wide',
              )}>
                {currentWord.japaneseWord}
              </p>
              {/* Kanji: the audio would read the answer out. */}
              {!isKanji && (
                <button onClick={handleTts} aria-label="Talaffuzni eshitish" className="p-2 rounded-lg hover:bg-surface-2 text-text-muted hover:text-primary transition-colors">
                  <Volume2 size={18} />
                </button>
              )}
            </div>
            {currentWord.hiragana !== currentWord.japaneseWord && (
              <p className="text-primary/70 text-lg mt-1">{currentWord.hiragana}</p>
            )}
            {reading && state !== 'idle' && currentWord.exampleTranslation && (
              <p className="mt-2 text-sm font-semibold text-text-secondary">{currentWord.exampleTranslation}</p>
            )}
          </div>

          {/* Options grid */}
          <div className="grid grid-cols-2 gap-3">
            {options.map((opt) => {
              const isSelected = selected === opt;
              const isCorrect  = opt === currentWord.meaning;

              const bgClass =
                !isSelected     ? ''
                : state === 'correct' && isSelected  ? 'bg-success/20 border-success shadow-[0_0_16px_rgba(16,185,129,0.4)]'
                : state === 'wrong'   && isSelected  ? 'bg-danger/20 border-danger'
                : '';

              const dimmed = selected !== null && !isSelected && !(state === 'wrong' && isCorrect);

              return (
                <motion.button
                  key={opt}
                  onClick={() => handleSelect(opt)}
                  disabled={state !== 'idle'}
                  whileTap={state === 'idle' ? { scale: 0.97 } : {}}
                  animate={
                    state === 'wrong' && isCorrect
                      ? { x: [0, -4, 4, -4, 0] }
                      : {}
                  }
                  transition={{ duration: 0.3 }}
                  className={cn(
                    'card-glass px-4 py-4 text-left font-medium',
                    reading ? 'text-center text-lg' : 'text-sm',
                    'hover:border-primary/50 transition-all duration-200 cursor-pointer',
                    bgClass,
                    dimmed && 'opacity-40',
                    state === 'idle' && 'hover:bg-surface-2/60',
                    // Highlight correct answer after wrong pick
                    state === 'wrong' && isCorrect && 'border-success bg-success/10',
                  )}
                >
                  {opt}
                </motion.button>
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
