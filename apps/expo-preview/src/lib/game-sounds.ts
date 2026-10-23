import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { createSoundPlayback } from './sound-playback';

export type GameSound = 'correct' | 'wrong' | 'complete';

function usePreparedSound(source: number | null) {
  const player = useAudioPlayer(source, { downloadFirst: true, keepAudioSessionActive: true });
  const status = useAudioPlayerStatus(player);
  return { player, status };
}

/** Owned by the screen so the finish sound survives the game's unmount. */
export function useGameSounds(muted: boolean, enabled = true) {
  // Keep iOS's audio session active between these very short sounds. Otherwise
  // every pause/end deactivates it, and the next answer needs another activation.
  const correctA = usePreparedSound(enabled ? require('../../assets/sounds/games/correct.wav') : null);
  const correctB = usePreparedSound(enabled ? require('../../assets/sounds/games/correct.wav') : null);
  const correctC = usePreparedSound(enabled ? require('../../assets/sounds/games/correct.wav') : null);
  const wrongA = usePreparedSound(enabled ? require('../../assets/sounds/games/wrong.wav') : null);
  const wrongB = usePreparedSound(enabled ? require('../../assets/sounds/games/wrong.wav') : null);
  const complete = usePreparedSound(enabled ? require('../../assets/sounds/games/complete.wav') : null);
  const [modeReady, setModeReady] = useState(false);
  const [modeError, setModeError] = useState('');
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  const focused = useRef(false);
  const playback = useMemo(() => createSoundPlayback({
    correct: [correctA.player, correctB.player, correctC.player],
    wrong: [wrongA.player, wrongB.player],
    complete: [complete.player],
  }, Platform.OS === 'web'), [correctA.player, correctB.player, correctC.player, wrongA.player, wrongB.player, complete.player]);
  const { stop } = playback;
  const statuses = [correctA.status, correctB.status, correctC.status, wrongA.status, wrongB.status, complete.status];
  const ready = modeReady && statuses.every((status) => status.isLoaded);
  const failed = statuses.some((status) => !!status.error);
  const error = enabled && !muted && !ready && (failed || loadTimedOut || modeError)
    ? 'Ovoz effektlarini yuklab bo‘lmadi. Ilovani qayta oching yoki ovozsiz davom eting.' : '';
  const loading = enabled && !muted && !ready && !error;

  useFocusEffect(useCallback(() => {
    focused.current = true;
    if (enabled) {
      void setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
        shouldRouteThroughEarpiece: false,
        shouldPlayInBackground: false,
        interruptionMode: 'mixWithOthers',
      }).then(() => {
        if (focused.current) setModeReady(true);
      }).catch(() => {
        if (focused.current) setModeError('Audio sozlanmadi.');
      });
    }
    return () => { focused.current = false; stop(); };
  }, [enabled, stop]));

  useEffect(() => {
    if (muted || !enabled) stop();
  }, [muted, enabled, stop]);

  useEffect(() => {
    if (!loading) return;
    const timeout = setTimeout(() => setLoadTimedOut(true), 8_000);
    return () => clearTimeout(timeout);
  }, [loading]);

  const play = useCallback((effect: GameSound) => {
    if (muted || !enabled || !focused.current || !ready) return;
    playback.play(effect);
  }, [muted, enabled, ready, playback]);

  return { play, stop, loading, error };
}
