'use client';

import { useCallback, useEffect, useState } from 'react';
import { isMuted, setMuted, unlockAudio } from '@/lib/gameAudio';

/**
 * The sound switch in a game's top bar. The choice is shared by every game and
 * remembered between visits (see lib/gameAudio).
 */
export function useGameSound() {
  const [muted, setMutedState] = useState(false);

  useEffect(() => { setMutedState(isMuted()); }, []);

  const onToggle = useCallback(() => {
    const next = !muted;
    setMutedState(next);
    setMuted(next);
    if (!next) unlockAudio();
  }, [muted]);

  return { muted, onToggle };
}
