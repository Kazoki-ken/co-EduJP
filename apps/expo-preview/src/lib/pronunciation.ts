import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, type AudioPlayer } from 'expo-audio';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiBaseUrl } from './api';

const JAPANESE_VOICE = 'ja-JP-NanamiNeural';
const AUDIO_ERROR = 'Ovozni yuklab bo‘lmadi. Internet aloqasini tekshirib, qayta bosing.';
let activePronunciation: { player: AudioPlayer; stop: () => void } | null = null;

/** Uses the same server MP3 and natural pace as the web dictionary. */
export function usePronunciation() {
  const player = useAudioPlayer(null, { updateInterval: 150, crossOrigin: 'anonymous' });
  const status = useAudioPlayerStatus(player);
  const [error, setError] = useState('');
  const loadTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = useCallback(() => {
    if (loadTimeout.current) clearTimeout(loadTimeout.current);
    loadTimeout.current = null;
    if (activePronunciation?.player === player) activePronunciation = null;
    try { player.pause(); player.replace(null); } catch { /* The hook may have released the player. */ }
  }, [player]);

  useFocusEffect(useCallback(() => {
    void setAudioModeAsync({
      playsInSilentMode: true,
      allowsRecording: false,
      shouldRouteThroughEarpiece: false,
      shouldPlayInBackground: false,
      interruptionMode: 'duckOthers',
    }).catch(() => {});
    return stop;
  }, [stop]));

  useEffect(() => {
    if (activePronunciation?.player !== player) return;
    if (status.error) {
      stop();
      setError(AUDIO_ERROR);
    } else if (status.didJustFinish) {
      stop();
    } else if (status.isLoaded && loadTimeout.current) {
      clearTimeout(loadTimeout.current);
      loadTimeout.current = null;
    }
  }, [player, status.error, status.didJustFinish, status.isLoaded, stop]);

  const speak = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    activePronunciation?.stop();
    setError('');
    if (!apiBaseUrl()) { setError('API manzili sozlanmagan.'); return; }
    try {
      const uri = `${apiBaseUrl()}/tts?text=${encodeURIComponent(clean)}&voice=${JAPANESE_VOICE}`;
      player.replace({ uri });
      player.setPlaybackRate(1);
      activePronunciation = { player, stop };
      // Keep play inside the tap handler so the web preview can also play audio.
      player.play();
      loadTimeout.current = setTimeout(() => {
        if (activePronunciation?.player === player && !player.isLoaded) {
          stop();
          setError(AUDIO_ERROR);
        }
      }, 20_000);
    } catch {
      stop();
      setError(AUDIO_ERROR);
    }
  }, [player, stop]);

  const speakWord = useCallback((word: { japaneseWord: string; hiragana?: string | null }) => {
    speak(word.hiragana?.trim() || word.japaneseWord);
  }, [speak]);

  return { speak, speakWord, stop, error };
}
