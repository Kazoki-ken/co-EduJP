'use client';

import { Suspense } from 'react';
import { GameSetup } from '@/components/games/GameSetup';
import { TestGame } from '@/components/games/TestGame';
import { GameRunner } from '@/components/games/GameRunner';

/** Variantli test — words or kanji (?source=kanji&kanjiMode=meaning|reading). */
export default function TestGamePage() {
  // useSearchParams needs a Suspense boundary in the app router.
  return (
    <Suspense fallback={null}>
      <GameRunner
        gameType="TEST"
        wordsLimit={20}
        kanjiLimit={10}
        chip={{ kind: 'star', label: 'To‘g‘ri javoblar' }}
        renderSetup={(s) => (
          <GameSetup gameType="TEST" isLoading={s.isLoading} error={s.error} quotaExceeded={s.quotaExceeded} defaultDueOnly={s.dueOnly} defaultTopicId={s.topicId} onStart={s.onStart} />
        )}
        renderGame={(session, onComplete, onProgress) => (
          <TestGame session={session} onComplete={onComplete} onProgress={onProgress} />
        )}
      />
    </Suspense>
  );
}
