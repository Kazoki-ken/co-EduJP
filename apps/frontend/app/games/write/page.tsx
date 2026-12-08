'use client';

import { Suspense } from 'react';
import { GameSetup } from '@/components/games/GameSetup';
import { WriteGame } from '@/components/games/WriteGame';
import { GameRunner } from '@/components/games/GameRunner';

/** Yozish amaliyoti — words only. */
export default function WriteGamePage() {
  return (
    <Suspense fallback={null}>
      <GameRunner
        gameType="WRITE"
        wordsLimit={20}
        chip={{ kind: 'star', label: 'To‘g‘ri javoblar' }}
        renderSetup={(s) => (
          <GameSetup gameType="WRITE" isLoading={s.isLoading} error={s.error} quotaExceeded={s.quotaExceeded} defaultTopicId={s.topicId} onStart={s.onStart} />
        )}
        renderGame={(session, onComplete, onProgress) => (
          <WriteGame session={session} onComplete={onComplete} onProgress={onProgress} />
        )}
      />
    </Suspense>
  );
}
