'use client';

import { Suspense } from 'react';
import { GameSetup } from '@/components/games/GameSetup';
import { MatchGame } from '@/components/games/MatchGame';
import { GameRunner } from '@/components/games/GameRunner';

/** Mos juftliklar — words or kanji (?source=kanji). Practice: no SRS change. */
export default function MatchGamePage() {
  return (
    <Suspense fallback={null}>
      <GameRunner
        gameType="MATCH"
        wordsLimit={200}
        kanjiLimit={20}
        chip={{ kind: 'timer' }}
        renderSetup={(s) => (
          <GameSetup gameType="MATCH" isLoading={s.isLoading} error={s.error} quotaExceeded={s.quotaExceeded} defaultTopicId={s.topicId} onStart={s.onStart} />
        )}
        renderGame={(session, onComplete, onProgress) => (
          <MatchGame session={session} onComplete={onComplete} onProgress={onProgress} />
        )}
      />
    </Suspense>
  );
}
