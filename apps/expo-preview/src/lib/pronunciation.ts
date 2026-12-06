import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, type AudioPlayer } from 'expo-audio';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { apiBaseUrl } from './api';
import { wordSpeechFile, wordVoiceReady } from './supertonic/speak';

const JAPANESE_VOICE = 'ja-JP-NanamiNeural';
const AUDIO_ERROR = 'Ovozni yuklab bo‘lmadi. Internet aloqasini tekshirib, qayta bosing.';
/** The server's MP3 for the same text (the web preview, and phones where the model cannot run). */
const serverUri = (text: string) => `${apiBaseUrl()}/tts?text=${encodeURIComponent(text)}&voice=${JAPANESE_VOICE}`;
let activePronunciation: { player: AudioPlayer; stop: () => void } | null = null;

/** Reads Japanese with the app's own voice (Supertonic, on the phone); the server MP3 only where it cannot run. */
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

  const request = useRef(0);
  const play = useCallback((uri: string) => {
    player.replace({ uri });
    player.setPlaybackRate(1);
    activePronunciation = { player, stop };
    player.play();
    loadTimeout.current = setTimeout(() => {
      if (activePronunciation?.player === player && !player.isLoaded) {
        stop();
        setError(AUDIO_ERROR);
      }
    }, 20_000);
  }, [player, stop]);

  // Load the on-device voice while the screen is open, so the first tap is quick.
  useEffect(() => { if (Platform.OS !== 'web') void wordVoiceReady(); }, []);

  const speak = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    activePronunciation?.stop();
    setError('');
    const id = ++request.current;
    if (Platform.OS === 'web') {
      // The web preview has no on-device model; play stays inside the tap handler.
      if (!apiBaseUrl()) { setError('API manzili sozlanmagan.'); return; }
      try { play(serverUri(clean)); } catch { stop(); setError(AUDIO_ERROR); }
      return;
    }
    // Every voice in the app is made on the phone (Supertonic). Only where the
    // model cannot run (Expo Go) does the server's voice stand in.
    void wordSpeechFile(clean)
      .catch(() => apiBaseUrl() ? serverUri(clean) : Promise.reject(new Error('no api')))
      .then(uri => { if (id === request.current) play(uri); })
      .catch(() => { if (id === request.current) { stop(); setError(AUDIO_ERROR); } });
  }, [play, stop]);

  const speakWord = useCallback((word: { japaneseWord: string; hiragana?: string | null }) => {
    speak(word.hiragana?.trim() || word.japaneseWord);
  }, [speak]);

  return { speak, speakWord, stop, error };
}
