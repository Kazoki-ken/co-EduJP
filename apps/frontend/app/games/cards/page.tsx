'use client';

import { Suspense } from 'react';
import { FlashcardGame } from '@/components/games/FlashcardGame';
import { GameRunner } from '@/components/games/GameRunner';

/** Flashcard — words or kanji (?source=kanji). Starts straight away; practice, no SRS change. */
export default function CardsGamePage() {
  return (
    <Suspense fallback={null}>
      <GameRunner
        gameType="FLASHCARD"
        wordsLimit={30}
        kanjiLimit={20}
        chip={{ kind: 'star', label: 'Bilaman' }}
        renderGame={(session, onComplete, onProgress) => (
          <FlashcardGame session={session} onComplete={onComplete} onProgress={onProgress} />
        )}
      />
    </Suspense>
  );
}
