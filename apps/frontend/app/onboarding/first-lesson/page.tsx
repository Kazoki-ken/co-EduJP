'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import api from '@/lib/api';
import { speakWord } from '@/lib/speak';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { syncPendingOnboarding } from '@/lib/onboarding';

interface LessonWord {
  id: string;
  japaneseWord: string;
  hiragana: string | null;
  meaning: string;
  exampleSentence: string | null;
  exampleTranslation: string | null;
  isSaved: boolean;
}

interface LessonResponse {
  level: string;
  completedAt: string | null;
  tourCompletedAt: string | null;
  words: LessonWord[];
}

type Stage = 'study' | 'quiz';

export default function FirstLessonPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [lesson, setLesson] = useState<LessonResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>('study');
  const [wordIndex, setWordIndex] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await syncPendingOnboarding();
      const { data } = await api.get<LessonResponse>('/auth/onboarding/first-lesson');
      if (data.words.length < 4) {
        setError("Birinchi dars uchun yetarli so'z topilmadi. Admin lug'atga kamida 4 ta so'z qo'shishi kerak.");
      } else {
        setLesson(data);
      }
    } catch {
      setError("Birinchi darsni yuklab bo'lmadi. Qaytadan urinib ko'ring.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      router.replace('/auth/login?next=/onboarding/first-lesson');
      return;
    }
    load();
  }, [authLoading, isAuthenticated, load, router]);

  const questions = useMemo(() => {
    if (!lesson) return [];
    return lesson.words.slice(0, 3).map((word, index) => {
      // Ease the learner in: 2 choices, then 3, then 4. The first success
      // should teach the interaction instead of testing endurance.
      const choiceCount = index + 2;
      const wrong = lesson.words
        .filter((item) => item.id !== word.id)
        .map((item) => item.meaning)
        .slice(0, choiceCount - 1);
      const choices = [...wrong];
      choices.splice(index % choiceCount, 0, word.meaning);
      return { word, choices };
    });
  }, [lesson]);

  const finish = async (finalScore: number) => {
    if (!lesson || saving) return;
    setSaving(true);
    setError(null);
    try {
      await api.post('/auth/onboarding/first-lesson/complete', {
        wordIds: lesson.words.map((word) => word.id),
        score: finalScore,
      });
      router.replace(lesson.tourCompletedAt ? '/' : '/?tour=1');
    } catch {
      setError("Natijani saqlab bo'lmadi. Javoblaringiz saqlandi, qayta urinishingiz mumkin.");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="page-container py-24 flex items-center justify-center gap-3 text-text-muted">
        <Loader2 className="animate-spin text-primary" size={22} /> Birinchi dars tayyorlanmoqda…
      </div>
    );
  }

  if (error && !lesson) {
    return (
      <div className="page-container py-20 max-w-xl text-center">
        <AlertCircle size={36} className="mx-auto text-danger mb-4" />
        <h1 className="text-2xl font-black text-text-primary mb-2">Darsni ochib bo‘lmadi</h1>
        <p className="text-text-muted mb-6">{error}</p>
        <button onClick={load} className="btn-primary inline-flex items-center gap-2">
          <RotateCcw size={16} /> Qayta urinish
        </button>
      </div>
    );
  }

  if (!lesson) return null;
  const word = lesson.words[wordIndex];
  const question = questions[questionIndex];
  const totalSteps = lesson.words.length + questions.length;
  const currentStep = stage === 'study' ? wordIndex : lesson.words.length + questionIndex;

  return (
    <div className="page-container py-10 max-w-2xl animate-fade-in">
      <div className="mb-8">
        <div className="flex justify-between text-xs font-bold text-text-muted mb-2">
          <span>Birinchi mini dars · {lesson.level}</span>
          <span>{currentStep + 1}/{totalSteps}</span>
        </div>
        <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all"
            style={{ width: `${((currentStep + 1) / totalSteps) * 100}%` }}
          />
        </div>
      </div>

      {stage === 'study' && word && (
        <section className="card-glass p-6 sm:p-9 text-center">
          <p className="text-xs uppercase tracking-widest text-primary font-bold mb-5">
            {wordIndex + 1}-so‘z
          </p>
          <div className="flex justify-center items-center gap-3 mb-2">
            <h1 className="text-5xl sm:text-6xl font-black text-text-primary">{word.japaneseWord}</h1>
            <button
              onClick={() => speakWord(word)}
              className="w-11 h-11 rounded-xl bg-primary/10 text-primary hover:bg-primary/20 flex items-center justify-center"
              aria-label="Talaffuzni eshitish"
            >
              <Volume2 size={21} />
            </button>
          </div>
          {word.hiragana && word.hiragana !== word.japaneseWord && (
            <p className="text-lg text-primary/80 font-semibold mb-4">{word.hiragana}</p>
          )}
          <p className="text-2xl font-bold text-text-secondary mb-7">{word.meaning}</p>

          <div className="rounded-2xl bg-surface-2/60 border border-border/60 p-5 text-left min-h-24">
            {word.exampleSentence ? (
              <>
                <p className="font-bold text-text-primary text-lg">{word.exampleSentence}</p>
                <p className="text-sm text-text-muted mt-2">{word.exampleTranslation}</p>
              </>
            ) : (
              <p className="text-sm text-text-muted">Misol gap keyinroq qo‘shiladi.</p>
            )}
          </div>

          <button
            onClick={() => {
              if (wordIndex + 1 < lesson.words.length) setWordIndex((index) => index + 1);
              else setStage('quiz');
            }}
            className="btn-primary w-full mt-7 py-3.5 flex items-center justify-center gap-2"
          >
            {wordIndex + 1 < lesson.words.length ? 'Keyingi so‘z' : '3 ta savolga o‘tish'}
            <ArrowRight size={17} />
          </button>
        </section>
      )}

      {stage === 'quiz' && question && (
        <section className="card-glass p-6 sm:p-9">
          <p className="text-xs uppercase tracking-widest text-primary font-bold mb-3">
            Savol {questionIndex + 1}/3
          </p>
          <h1 className="text-2xl font-black text-text-primary mb-2">Bu so‘zning ma’nosi nima?</h1>
          <p className="text-4xl font-black text-center text-text-primary my-7">{question.word.japaneseWord}</p>

          <div className="space-y-2.5">
            {question.choices.map((choice) => {
              const correct = choice === question.word.meaning;
              const active = selected === choice;
              return (
                <button
                  key={choice}
                  disabled={selected !== null}
                  onClick={() => {
                    setSelected(choice);
                    if (correct) setScore((value) => value + 1);
                  }}
                  className={cn(
                    'w-full p-4 rounded-xl border text-left font-semibold transition-colors',
                    selected && correct && 'border-success bg-success/10 text-success',
                    selected && active && !correct && 'border-danger bg-danger/10 text-danger',
                    !selected && 'border-border/70 hover:border-primary/50 hover:bg-primary/5 text-text-secondary',
                  )}
                >
                  {choice}
                </button>
              );
            })}
          </div>

          {selected && (
            <button
              onClick={() => {
                if (questionIndex + 1 < questions.length) {
                  setQuestionIndex((index) => index + 1);
                  setSelected(null);
                } else {
                  finish(score);
                }
              }}
              disabled={saving}
              className="btn-primary w-full mt-6 py-3.5 flex items-center justify-center gap-2"
            >
              {saving ? <Loader2 size={17} className="animate-spin" /> : <ArrowRight size={17} />}
              {questionIndex + 1 < questions.length ? 'Keyingi savol' : 'Dashboardga o‘tish'}
            </button>
          )}
          {error && <p className="text-danger text-sm mt-4 text-center">{error}</p>}
        </section>
      )}
    </div>
  );
}
