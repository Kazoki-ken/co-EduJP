import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

/**
 * Shadowing recognizer: the phone's own speech engine (Android/iOS, on-device
 * when the Japanese model is installed; the Web Speech API in browsers).
 * No AI API, no audio leaves through our servers, nothing to pay for.
 *
 * The native module exists only in development/store builds, not in Expo Go,
 * so it is loaded defensively and the UI says "unsupported" instead of crashing.
 */
type Module = typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule;
let recognizer: Module | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- optional native module
  recognizer = (require('expo-speech-recognition') as typeof import('expo-speech-recognition')).ExpoSpeechRecognitionModule;
} catch { recognizer = null; }

const LANG = 'ja-JP';
export type RecognizerState = 'checking' | 'ready' | 'listening' | 'unsupported' | 'denied' | 'needs-model' | 'downloading';

export function useShadowingRecognizer(onFinal: (alternatives: string[]) => void) {
  const [state, setState] = useState<RecognizerState>('checking');
  const [volume, setVolume] = useState(0);
  const [partial, setPartial] = useState('');
  const [error, setError] = useState('');
  const [onDevice, setOnDevice] = useState(false);
  const finalRef = useRef(onFinal);
  finalRef.current = onFinal;
  const delivered = useRef(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      if (!recognizer || !recognizer.isRecognitionAvailable()) { if (alive) setState('unsupported'); return; }
      if (Platform.OS === 'android') {
        try {
          const locales = await recognizer.getSupportedLocales({});
          const installed = locales.installedLocales.some(locale => locale.toLowerCase().startsWith('ja'));
          if (alive) { setOnDevice(installed); setState(installed || !recognizer.supportsOnDeviceRecognition() ? 'ready' : 'needs-model'); }
          return;
        } catch { /* Older Android: fall through to the system recognizer. */ }
      }
      if (alive) { setOnDevice(Platform.OS === 'ios' && recognizer.supportsOnDeviceRecognition()); setState('ready'); }
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!recognizer) return;
    const subscriptions = [
      recognizer.addListener('result', event => {
        const alternatives = event.results.map(result => result.transcript).filter(Boolean);
        setPartial(alternatives[0] ?? '');
        if (event.isFinal && !delivered.current) { delivered.current = true; finalRef.current(alternatives); }
      }),
      recognizer.addListener('volumechange', event => setVolume(Math.max(0, Math.min(1, (event.value + 2) / 12)))),
      recognizer.addListener('error', event => {
        setState(event.error === 'not-allowed' ? 'denied' : 'ready');
        if (event.error === 'no-speech' || event.error === 'speech-timeout') setError('Ovoz eshitilmadi. Mikrofonga yaqinroq gapiring.');
        else if (event.error !== 'aborted') setError(event.error === 'not-allowed' ? 'Mikrofonga ruxsat berilmagan. Sozlamalardan yoqing.' : 'Tanib bo‘lmadi. Qayta urinib ko‘ring.');
      }),
      recognizer.addListener('end', () => {
        setVolume(0);
        setState(current => (current === 'listening' ? 'ready' : current));
        if (!delivered.current) { delivered.current = true; finalRef.current([]); }
      }),
    ];
    return () => subscriptions.forEach(subscription => subscription.remove());
  }, []);

  const start = useCallback(async (contextualStrings: string[]) => {
    if (!recognizer) return;
    setError(''); setPartial('');
    const permission = await recognizer.requestPermissionsAsync();
    if (!permission.granted) { setState('denied'); setError('Mikrofonga ruxsat berilmagan. Sozlamalardan yoqing.'); return; }
    delivered.current = false;
    setState('listening');
    recognizer.start({
      lang: LANG, interimResults: true, maxAlternatives: 3, continuous: false, addsPunctuation: false,
      requiresOnDeviceRecognition: onDevice, contextualStrings,
      volumeChangeEventOptions: { enabled: true, intervalMillis: 120 },
    });
  }, [onDevice]);

  const stop = useCallback(() => { recognizer?.stop(); }, []);

  /** Android: ask the system to download the offline Japanese model. */
  const downloadModel = useCallback(async () => {
    if (!recognizer || Platform.OS !== 'android') return;
    setState('downloading'); setError('');
    try {
      const result = await recognizer.androidTriggerOfflineModelDownload({ locale: LANG });
      if (result.status === 'opened_dialog' || result.status === 'download_success') setState('ready');
      else { setState('ready'); setError(result.message || 'Model yuklanmadi; tizim tanuvchisi ishlatiladi.'); }
      setOnDevice(result.status === 'download_success');
    } catch { setState('ready'); setError('Model yuklanmadi; tizim tanuvchisi ishlatiladi.'); }
  }, []);

  return { state, volume, partial, error, onDevice, start, stop, downloadModel };
}
