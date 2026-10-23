import type { AudioPlayer } from 'expo-audio';

type SoundPlayer = Pick<AudioPlayer, 'playing' | 'pause' | 'seekTo' | 'play'>;

/** Reuses idle voices so rapid answers don't cut off the previous feedback. */
export function createSoundPlayback<Effect extends string>(players: Record<Effect, readonly SoundPlayer[]>, web: boolean) {
  let request = 0;
  const pools = Object.fromEntries(Object.entries<readonly SoundPlayer[]>(players).map(([effect, voices]) => [
    effect, voices.map((player) => ({ player, pending: false, request: 0 })),
  ])) as Record<Effect, { player: SoundPlayer; pending: boolean; request: number }[]>;

  function stop() {
    for (const pool of Object.values<{ player: SoundPlayer; pending: boolean; request: number }[]>(pools)) {
      for (const slot of pool) {
        slot.request = ++request;
        slot.pending = false;
        try { slot.player.pause(); } catch { /* The screen may have released its player. */ }
      }
    }
  }

  function play(effect: Effect) {
    const pool = pools[effect];
    const slot = pool.find((voice) => !voice.pending && !voice.player.playing)
      ?? pool.reduce((oldest, voice) => voice.request < oldest.request ? voice : oldest);
    const currentRequest = ++request;
    const { player } = slot;
    slot.request = currentRequest;
    slot.pending = true;
    try {
      if (player.playing) player.pause();
      // Web's seek updates currentTime synchronously. Keep play in the gesture
      // so browsers allow it. Native seeks must finish before playing again.
      if (web) {
        void player.seekTo(0, 0, 0).catch((error: unknown) => console.warn('Sound rewind failed:', error));
        player.play();
        slot.pending = false;
      } else {
        void player.seekTo(0, 0, 0).then(() => {
          if (slot.request !== currentRequest) return;
          slot.pending = false;
          player.play();
        }).catch((error: unknown) => {
          if (slot.request === currentRequest) slot.pending = false;
          console.warn('Sound replay failed:', error);
        });
      }
    } catch (error) {
      slot.pending = false;
      console.warn('Sound playback failed:', error);
    }
  }

  return { play, stop };
}
