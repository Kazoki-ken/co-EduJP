import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { api } from '../api';
import type { SupertonicSpeech } from '../ai';
import { Supertonic, wavBytes, type Ort } from './engine';
import { ensureModel, MODEL_CONFIG, modelState } from './model';
import { readingPieces } from './text';

/**
 * «Supertonic» (admin TTS): the reply's voice is made on the phone. The reply
 * is cut into short pieces (text.ts); each is synthesized in turn, and while
 * one plays the next is already being made, so the voice starts after the
 * first piece (~0.5 s) instead of the whole reply.
 */
let engine: Promise<Supertonic> | null = null;
/** The model loaded into ONNX Runtime once per app run (1–3 s); null while it cannot be. */
export function loadEngine(): Promise<Supertonic> | null {
  const model = modelState();
  if (Platform.OS === 'web' || model.status !== 'ready') return null;
  engine ??= (async () => {
    // Required here, not imported: web builds and the tests have no native ONNX Runtime.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ort = require('onnxruntime-react-native') as Ort;
    const { files } = model;
    return Supertonic.load(ort, {
      durationPredictor: files.durationPredictor, textEncoder: files.textEncoder, vectorEstimator: files.vectorEstimator, vocoder: files.vocoder,
      config: MODEL_CONFIG, indexer: new File(files.indexer).bytesSync(), voices: new File(files.voices).bytesSync(),
    }, { executionProviders: ['cpu'], graphOptimizationLevel: 'all' });
  })();
  engine.catch(() => { engine = null; });
  return engine;
}
/** Set when the engine failed on this phone: the rest of this app run uses the server's voice. */
let broken = false;
export function disableSupertonic() { broken = true; engine = null; }
/** True once the model files are found; the call then asks the server for text instead of audio. */
export const supertonicReady = () => !broken && modelState().status === 'ready' && Platform.OS !== 'web';
/**
 * Finds the bundled model, and loads it into memory (~150 MB) only while the
 * admin has Supertonic on, so the first reply starts without the load wait.
 */
export function prepareSupertonic() {
  void ensureModel().then(async s => {
    if (s.status !== 'ready' || engine) return;
    const { enabled } = await api<{ enabled: boolean }>('/ai/tts-model');
    if (enabled) await loadEngine();
  }).catch(() => {});
}

export type SpeakHandlers = { onStart: () => void; onDone: () => void; onError: (error: Error) => void };
const scratch = () => new Directory(Paths.cache, 'supertonic-voice');

/** Voices the reply; returns a cancel function. Callbacks stop once cancelled. */
export function speakSupertonic(speech: SupertonicSpeech, handlers: SpeakHandlers): () => void {
  let cancelled = false, started = false, player: AudioPlayer | null = null;
  const pieces = readingPieces(speech.text, { uzbek: speech.uzbek, uzbekTags: speech.uzbekTags });
  const fail = (e: unknown) => { if (cancelled) return; cancelled = true; cleanup(); handlers.onError(e instanceof Error ? e : new Error(String(e))); };
  const cleanup = () => { try { player?.remove(); } catch { /* released */ } player = null; };
  void (async () => {
    if (!pieces.length) { handlers.onDone(); return; }
    const loading = loadEngine();
    if (!loading) { fail(new Error('Ovoz modeli tayyor emas.')); return; }
    const tts = await loading;
    const dir = scratch(); dir.create({ idempotent: true, intermediates: true });
    // Each piece becomes a WAV file; synthesis runs one piece ahead of playback.
    const make = async (index: number) => {
      const piece = pieces[index];
      const samples = await tts.synthesize(piece.text, piece.lang, { voice: speech.voice, speed: speech.speed, steps: speech.steps });
      const file = new File(dir, `piece-${Date.now()}-${index}.wav`);
      file.write(wavBytes(samples, tts.sampleRate));
      return file;
    };
    let next = make(0); next.catch(() => {});
    for (let index = 0; index < pieces.length; index++) {
      const file = await next;
      if (cancelled) return;
      if (index + 1 < pieces.length) { next = make(index + 1); next.catch(() => {}); } // awaited (and reported) on the next round
      await new Promise<void>((resolve, reject) => {
        cleanup();
        const p = createAudioPlayer({ uri: file.uri }, { updateInterval: 100 });
        player = p;
        const sub = p.addListener('playbackStatusUpdate', status => {
          if (cancelled) { sub.remove(); resolve(); return; }
          if (status.playing && !started) { started = true; handlers.onStart(); }
          // Reaching the end without didJustFinish (seen on iOS) counts too.
          if (status.didJustFinish || (started && !status.playing && status.duration > 0 && status.currentTime >= status.duration - 0.25)) { sub.remove(); resolve(); }
        });
        try { p.play(); } catch (e) { sub.remove(); reject(e); }
      });
      try { file.delete(); } catch { /* cache */ }
      if (cancelled) return;
    }
    cleanup();
    if (!cancelled) handlers.onDone();
  })().catch(fail);
  return () => { if (cancelled) return; cancelled = true; cleanup(); };
}

// ─── Words ───────────────────────────────────────────────────────────────────

/** The voice every word, kana and example in the app is read with (F1), a little slower for learners. */
const WORD_VOICE = { voice: 0, speed: 0.9, steps: 8 } as const;
const WORD_CACHE_LIMIT = 60;
const wordFiles = new Map<string, File>();
let wordQueue: Promise<unknown> = Promise.resolve();

/** True when this phone can read words itself (a store or dev build; not the web or Expo Go). */
export async function wordVoiceReady(): Promise<boolean> {
  if (broken || Platform.OS === 'web') return false;
  const model = await ensureModel();
  if (model.status !== 'ready') return false;
  const loading = loadEngine();
  if (!loading) return false;
  try { await loading; return true; } catch { disableSupertonic(); return false; }
}

/**
 * Japanese text → a WAV file made on the phone. Repeated words come from a small
 * cache; synthesis runs one at a time, since the ONNX sessions are shared.
 * Throws when the model cannot run here: the caller then uses the server voice.
 */
export function wordSpeechFile(text: string): Promise<string> {
  const cached = wordFiles.get(text);
  if (cached?.exists) { wordFiles.delete(text); wordFiles.set(text, cached); return Promise.resolve(cached.uri); }
  const job = wordQueue.then(async () => {
    if (!await wordVoiceReady()) throw new Error('Ovoz modeli bu qurilmada ishlamaydi.');
    const tts = await loadEngine()!;
    const samples = await tts.synthesize(text, 'ja', WORD_VOICE);
    const dir = new Directory(Paths.cache, 'supertonic-words'); dir.create({ idempotent: true, intermediates: true });
    const file = new File(dir, `w-${Date.now()}-${wordFiles.size}.wav`);
    file.write(wavBytes(samples, tts.sampleRate));
    wordFiles.set(text, file);
    while (wordFiles.size > WORD_CACHE_LIMIT) {
      const [oldest, old] = wordFiles.entries().next().value as [string, File];
      wordFiles.delete(oldest); try { old.delete(); } catch { /* cache */ }
    }
    return file.uri;
  });
  wordQueue = job.catch(() => {});
  return job;
}
