import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect } from 'react';

export function useBlockSounds(muted: boolean) {
  const pick = useAudioPlayer(require('../../assets/sounds/blocks/pick.wav'));
  const place = useAudioPlayer(require('../../assets/sounds/blocks/place.wav'));
  const clear = useAudioPlayer(require('../../assets/sounds/blocks/clear.wav'));
  const correct = useAudioPlayer(require('../../assets/sounds/blocks/correct.wav'));
  const denied = useAudioPlayer(require('../../assets/sounds/blocks/denied.wav'));
  const over = useAudioPlayer(require('../../assets/sounds/blocks/over.wav'));

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
  }, []);

  useEffect(() => {
    for (const player of [pick, place, clear, correct, denied, over]) {
      player.volume = 0.65;
      player.muted = muted;
      if (muted) player.pause();
    }
  }, [muted, pick, place, clear, correct, denied, over]);

  return useCallback((effect: 'pick' | 'place' | 'clear' | 'correct' | 'denied' | 'over') => {
    if (muted) return;
    const player = { pick, place, clear, correct, denied, over }[effect];
    // Play directly in the user gesture so browser audio policies allow it.
    try { void player.seekTo(0).catch(() => {}); player.play(); } catch { /* Audio must not block a move. */ }
  }, [muted, pick, place, clear, correct, denied, over]);
}
