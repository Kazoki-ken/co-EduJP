import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState, useAudioStream, type AudioPlayer, type AudioStreamBuffer } from 'expo-audio';
import { randomUUID } from 'expo-crypto';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { aiApi, type CallTurn, type DeviceSpeech, type SupertonicSpeech } from './ai';
import { reportDeviceVoices, speakReply } from './device-speech';
import { disableSupertonic, prepareSupertonic, speakSupertonic } from './supertonic/speak';
import { ApiError, apiBaseUrl, freshAccessToken } from './api';
import { reportAppError } from './error-reporter';

/**
 * A turn-based voice call. The AI speaks first; once it finishes the talk
 * button opens (`ready`). The learner taps it to speak (`listening`) and taps
 * again to send; the AI thinks, answers, and the button opens again.
 *
 * Replies are played sentence by sentence through two players: while one
 * sentence plays, the next one is already loading in the other player, so the
 * sentences follow each other without a network wait in between.
 *
 * Live calls (admin: «Live») skip the recording: the microphone is streamed to
 * the server in pieces while the learner speaks, so the model has heard it all
 * by the time they tap send. They are hands-free: the mic opens by itself when
 * the AI finishes, and a pause after speaking sends the turn (a simple level
 * detector, see micBuffer). The mic stays off while the AI speaks: iOS streams
 * it without echo cancellation, so the model would hear its own voice.
 *
 * With «Telefon ovozi» (admin TTS) the reply comes as text and the phone's own
 * voices read it (device-speech.ts): no audio is downloaded. With «Supertonic»
 * the app makes the voice itself with the downloaded model (supertonic/); if
 * that fails, the server voices the same reply instead.
 *
 * The audio mode (play-and-record) is set once for the whole call. Switching
 * the iOS audio session between playback and recording on every sentence was
 * slow and left the recorder unable to start.
 */
export type CallPhase = 'idle' | 'connecting' | 'thinking' | 'speaking' | 'ready' | 'listening' | 'error';
/** Who voices the replies: Gemini Live itself, the Supertonic model or the phone's voices on the phone, or the server. */
export type VoiceSource = 'live' | 'supertonic' | 'phone' | 'server';
const MAX_RECORDING_MS = 58000;
const MIN_RECORDING_MS = 500;
const CALL_MODE = { allowsRecording: true, playsInSilentMode: true, shouldPlayInBackground: false } as const;
type Source = { uri: string; headers?: Record<string, string> };
/** `loaded`: the sentence index already loaded into the idle player, or -1. */
type Queue = { requestId: string; index: number; total: number | null; next: Promise<Source> | null; loaded: number };
/** A reply voiced on the phone: by its own voices, or by the Supertonic model. */
type LocalTurn = { requestId: string } & ({ kind: 'device'; speech: DeviceSpeech } | { kind: 'supertonic'; speech: SupertonicSpeech });
/** A failure with the step it happened in, so reports say where the call broke. */
class CallError extends Error { constructor(message: string, readonly step: string) { super(message); } }
/** How often a Live call sends the microphone pieces gathered so far. */
const LIVE_SEND_MS = 250;
const MIC_STREAM = { sampleRate: 16000, channels: 1, encoding: 'int16' as const };
/** Hands-free Live: speech needs this much voice to count, then this much quiet sends it. */
const VAD_SPEECH_MS = 300, VAD_SILENCE_MS = 800;
/** Nothing said for this long: the turn is sent anyway and the call waits for the talk button. */
const VAD_IDLE_MS = 25000;

/** `onLimit` runs instead of the error banner when the plan's AI allowance is used up (402). */
export function useSenseiCall(onLimit?: (message: string) => void) {
  const onLimitRef = useRef(onLimit);
  onLimitRef.current = onLimit;
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true, numberOfChannels: 1, bitRate: 64000 });
  const recordingState = useAudioRecorderState(recorder, 100);
  const playerA = useAudioPlayer(null, { updateInterval: 100 });
  const playerB = useAudioPlayer(null, { updateInterval: 100 });
  const statusA = useAudioPlayerStatus(playerA);
  const statusB = useAudioPlayerStatus(playerB);
  const players: [AudioPlayer, AudioPlayer] = [playerA, playerB];
  const micBuffer = useRef<(buffer: AudioStreamBuffer) => void>(() => {});
  const [micOptions] = useState(() => ({ ...MIC_STREAM, onBuffer: (buffer: AudioStreamBuffer) => micBuffer.current(buffer) }));
  const { stream: mic } = useAudioStream(micOptions);
  const [phase, setPhase] = useState<CallPhase>('idle');
  const [error, setError] = useState('');
  const [level, setLevel] = useState(0);
  const [replies, setReplies] = useState(0);
  const [voiceSource, setVoiceSource] = useState<VoiceSource | null>(null);
  /** Live calls listen by themselves; false after a long silence, until the talk button is tapped. */
  const [handsFree, setHandsFree] = useState(true);
  const handsFreeRef = useRef(true);
  /** The level detector of the turn being spoken: noise floor, voice heard, quiet since. */
  const vad = useRef({ noise: 0, speechMs: 0, silenceMs: 0, idleMs: 0, sent: false });
  /** The latest AI reply, so the learner can report it. */
  const [lastTurnId, setLastTurnId] = useState<string | null>(null);
  const connected = useRef(false), recording = useRef(false), busy = useRef(false), greeted = useRef(false), callMode = useRef(false);
  const sessionId = useRef(''), epoch = useRef(0), startedAt = useRef(0);
  const pending = useRef<{ id: string; uri: string } | null>(null);
  /** Live call state: the turn being spoken, its unsent microphone pieces and the send queue. */
  const live = useRef(false), liveTurn = useRef<string | null>(null), liveRate = useRef(16000);
  const liveChunks = useRef<Uint8Array[]>([]), liveSending = useRef<Promise<void>>(Promise.resolve()), liveTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  /** The sentence being played or about to be; null once the AI is done speaking. */
  const queue = useRef<Queue | null>(null);
  /** Which player holds the sentence being played. */
  const active = useRef(0);
  /** Each play gets an id, so one finished sentence advances the queue once. */
  const playId = useRef(0), startedPlay = useRef(-1), finishedPlay = useRef(-1);
  const speechAbort = useRef<AbortController | null>(null);
  /** The reply voiced on the phone (kept for «Davom etish») and how to stop it. */
  const deviceTurn = useRef<LocalTurn | null>(null), deviceCancel = useRef<(() => void) | null>(null);
  const webUrls = useRef<string[]>([]);
  const watchdog = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishRef = useRef<(send: boolean) => Promise<void>>(async () => {});
  const nextRef = useRef<() => void>(() => {});
  const phaseRef = useRef<CallPhase>('idle');
  const change = useCallback((value: CallPhase) => { phaseRef.current = value; setPhase(value); setLevel(0); }, []);
  const clearPlayer = useCallback(() => {
    if (watchdog.current) clearTimeout(watchdog.current); watchdog.current = null;
    speechAbort.current?.abort(); speechAbort.current = null;
    deviceCancel.current?.(); deviceCancel.current = null;
    playId.current++;
    for (const p of [playerA, playerB]) { try { p.pause(); p.replace(null); } catch { /* Released by navigation. */ } }
    webUrls.current.forEach(url => URL.revokeObjectURL(url)); webUrls.current = [];
  }, [playerA, playerB]);
  const stopMicStream = useCallback(() => {
    if (liveTimer.current) { clearInterval(liveTimer.current); liveTimer.current = null; }
    try { mic.stop(); } catch { /* not streaming */ }
  }, [mic]);
  const end = useCallback(() => {
    if (live.current && sessionId.current) void aiApi.liveClose(sessionId.current).catch(() => {});
    live.current = false; liveTurn.current = null; liveChunks.current = []; stopMicStream();
    connected.current = false; epoch.current++; busy.current = false; pending.current = null; queue.current = null; deviceTurn.current = null;
    if (recording.current) { recording.current = false; void recorder.stop().catch(() => {}); }
    clearPlayer(); callMode.current = false; void setAudioModeAsync({ allowsRecording: false }).catch(() => {}); phaseRef.current = 'idle'; setPhase('idle'); setLevel(0);
  }, [recorder, clearPlayer, stopMicStream]);
  useFocusEffect(useCallback(() => () => end(), [end]));
  // Only leaving the app ends the call. iOS also turns "inactive" for its own
  // sheets (the microphone prompt, Control Centre); ending the call there
  // closed it right as the learner tapped the talk button.
  useEffect(() => { const listener = AppState.addEventListener('change', value => { if (value === 'background') end(); }); return () => listener.remove(); }, [end]);
  const fail = useCallback((value: string) => { busy.current = false; clearPlayer(); setError(value); change('error'); }, [clearPlayer, change]);
  const failError = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.status === 402 && onLimitRef.current) { end(); onLimitRef.current(e.message); return; }
    // Server errors are logged by the server; the app reports its own (mic,
    // player, upload) and requests that never reached the server (status 0).
    if (!(e instanceof ApiError) || e.status === 0) {
      const cause = (e as { cause?: unknown }).cause;
      reportAppError(cause instanceof Error ? new Error(`${message(e)} | ${cause.message}`) : e, `ai-call:${e instanceof CallError ? e.step : phaseRef.current}:${Platform.OS}`, true);
    }
    fail(message(e));
  }, [end, fail]);
  /** The learner may talk again: the AI has finished speaking. */
  const openMic = useCallback(() => { busy.current = false; queue.current = null; deviceTurn.current = null; clearPlayer(); change('ready'); }, [clearPlayer, change]);
  const stale = (current: number) => !connected.current || current !== epoch.current;
  async function ensureCallMode() {
    if (callMode.current) return;
    await setAudioModeAsync(CALL_MODE); callMode.current = true;
  }

  /** One sentence of a reply, by the request that produced it. */
  async function partSource(requestId: string, index: number, signal?: AbortSignal): Promise<Source> {
    // Native audio sources cannot run the API client's silent refresh
    // interceptor, so the token must be valid; refresh only when it is close to expiring.
    const token = await freshAccessToken();
    if (!token) throw new Error('Hisobingizga qayta kiring.');
    const uri = `${apiBaseUrl()}/ai/sessions/${encodeURIComponent(sessionId.current)}/speech/${encodeURIComponent(requestId)}/${index}`;
    const headers = { Authorization: `Bearer ${token}` };
    if (Platform.OS !== 'web') return { uri, headers };
    const response = await fetch(uri, { headers, signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(180000)]) : AbortSignal.timeout(180000) });
    if (!response.ok) {
      const body = await response.json().catch(() => null) as { error?: string } | null;
      throw new ApiError(body?.error || 'Ovoz yaratilmadi. Qayta urinib ko‘ring.', response.status);
    }
    const total = Number(response.headers.get('X-Speech-Parts'));
    if (queue.current?.requestId === requestId && total > 0) queue.current.total = total;
    const url = URL.createObjectURL(await response.blob());
    webUrls.current.push(url);
    return { uri: url };
  }
  /** Starts the sentence in `slot`; `load` is given when it is not loaded there yet. */
  function playSlot(slot: number, current: number, load?: Source) {
    if (stale(current)) return;
    if (watchdog.current) clearTimeout(watchdog.current);
    const player = players[slot];
    if (load) player.replace(load);
    active.current = slot; playId.current++;
    player.play();
    const id = playId.current;
    watchdog.current = setTimeout(() => { if (!stale(current) && playId.current === id && startedPlay.current !== id) failError(new CallError('Ovoz ochilmadi. Davom etishni bosing.', 'play-timeout')); }, 75000);
  }
  /** Loads the following sentence into the idle player while the current one plays. */
  function prefetch(q: Queue, current: number) {
    if (q.total === null || q.index + 1 >= q.total || q.next) return;
    const index = q.index + 1;
    q.next = partSource(q.requestId, index, speechAbort.current?.signal);
    q.next.then(source => {
      if (stale(current) || queue.current !== q || q.index + 1 !== index) return;
      players[1 - active.current].replace(source); q.loaded = index;
    }).catch(() => {}); // surfaced when that sentence is due
  }
  async function playFrom(q: Queue, current: number, source?: Promise<Source>) {
    try {
      const slot = 1 - active.current;
      if (q.loaded === q.index) playSlot(slot, current);
      else playSlot(slot, current, await (source ?? partSource(q.requestId, q.index, speechAbort.current?.signal)));
      if (!stale(current)) prefetch(q, current);
    } catch (e) { if (!stale(current) && queue.current === q) failError(e); }
  }
  nextRef.current = () => {
    const q = queue.current;
    if (!q || q.total === null || q.index + 1 >= q.total) { openMic(); return; }
    const source = q.next ?? undefined;
    q.index++; q.next = null;
    void playFrom(q, epoch.current, source);
  };
  /** Voices a reply on the phone; the mic opens when the last part is read. */
  function speakDevice(turn: LocalTurn, current: number) {
    if (stale(current)) return;
    clearPlayer(); deviceTurn.current = turn; queue.current = null;
    const id = ++playId.current;
    // The first Supertonic reply also loads the model (a few seconds on older phones).
    watchdog.current = setTimeout(() => {
      if (stale(current) || playId.current !== id || startedPlay.current === id) return;
      if (turn.kind === 'supertonic') serverVoice(turn, current, new Error('Supertonic javob bermadi (40 s).'));
      else failError(new CallError('Telefon ovozi ishga tushmadi. Davom etishni bosing.', 'device-timeout'));
    }, turn.kind === 'supertonic' ? 40000 : 15000);
    const handlers = {
      onStart: () => {
        if (stale(current) || playId.current !== id) return;
        startedPlay.current = id;
        if (watchdog.current) { clearTimeout(watchdog.current); watchdog.current = null; }
        change('speaking');
      },
      onDone: () => { if (!stale(current) && playId.current === id) openMic(); },
      onError: (e: Error) => {
        if (stale(current) || playId.current !== id) return;
        if (turn.kind === 'supertonic') serverVoice(turn, current, e);
        else failError(new CallError(`Telefon ovozi o‘qiy olmadi: ${message(e)}`, 'device-tts'));
      },
    };
    deviceCancel.current = turn.kind === 'supertonic' ? speakSupertonic(turn.speech, handlers) : speakReply(turn.speech, handlers);
  }
  /** Supertonic failed on this phone: it is reported, switched off for this run, and the server voices the reply. */
  function serverVoice(turn: LocalTurn, current: number, error: Error) {
    reportAppError(new Error(`Supertonic: ${error.message}`), `ai-call:supertonic:${Platform.OS}`, true);
    disableSupertonic(); clearPlayer(); deviceTurn.current = null; setVoiceSource('server');
    const q: Queue = { requestId: turn.requestId, index: 0, total: 1, next: null, loaded: -1 };
    queue.current = q; speechAbort.current = new AbortController();
    void playFrom(q, current);
  }
  async function reply(requestId: string, request: () => Promise<CallTurn>) {
    const current = epoch.current; busy.current = true; setError(''); change('thinking');
    speechAbort.current?.abort(); speechAbort.current = new AbortController();
    const q: Queue = { requestId, index: 0, total: null, next: null, loaded: -1 };
    queue.current = q;
    let turn: CallTurn;
    try { await ensureCallMode(); turn = await request(); }
    catch (e) {
      // No reply, so there is no voice to resume: a retry sends the request again.
      speechAbort.current?.abort(); if (queue.current === q) queue.current = null;
      if (!stale(current)) { clearPlayer(); failError(e); }
      return;
    }
    if (stale(current)) return;
    pending.current = null; setReplies(n => n + 1); setLastTurnId(turn.id);
    if (turn.live) live.current = true;
    setVoiceSource(turn.supertonic ? 'supertonic' : turn.device ? 'phone' : live.current && turn.stream ? 'live' : 'server');
    if (turn.supertonic) { speakDevice({ kind: 'supertonic', requestId, speech: turn.supertonic }, current); return; }
    if (turn.device) { speakDevice({ kind: 'device', requestId, speech: turn.device }, current); return; }
    // A resumed Live call does not greet again: nothing to play.
    if (!turn.stream && turn.speechParts === 0) { openMic(); return; }
    // A stream is one growing file the server fills sentence by sentence: one
    // source, played as it arrives, no gaps. Otherwise the reply comes in parts.
    if (turn.stream) { q.total = 1; await playFrom(q, current, Promise.resolve({ uri: `${apiBaseUrl()}/ai/stream/${encodeURIComponent(turn.stream.ticket)}` })); return; }
    q.total = q.total ?? turn.speechParts ?? 1;
    await playFrom(q, current);
  }
  async function greet() {
    await reply('greeting', async () => { const turn = await aiApi.greet(sessionId.current); greeted.current = true; return turn; });
  }
  async function send(value: { id: string; uri: string }) {
    if (!connected.current) return;
    pending.current = value;
    await reply(value.id, async () => {
      try { return await aiApi.audio(sessionId.current, value.id, value.uri); }
      catch (e) { throw e instanceof ApiError ? e : new CallError(message(e), 'upload'); }
    });
  }
  async function micPermission() {
    const current = await AudioModule.getRecordingPermissionsAsync();
    if (current.granted) return;
    const asked = current.canAskAgain ? await AudioModule.requestRecordingPermissionsAsync() : current;
    if (asked.granted) return;
    if (!asked.canAskAgain && Platform.OS !== 'web') void Linking.openSettings().catch(() => {});
    throw new CallError('Gapirish uchun mikrofon ruxsatini yoqing (Sozlamalar → KitsuGO → Mikrofon).', 'permission');
  }
  // ─── Live: the microphone goes to the server while the learner speaks ───────
  micBuffer.current = buffer => {
    if (!recording.current || !live.current) return;
    const bytes = new Uint8Array(buffer.data);
    liveChunks.current.push(bytes); liveRate.current = buffer.sampleRate || 16000;
    // The talk button's level meter, from the loudness of this piece.
    const samples = new Int16Array(buffer.data, 0, Math.floor(bytes.length / 2));
    let sum = 0; for (let i = 0; i < samples.length; i += 8) sum += samples[i] * samples[i];
    const rms = Math.sqrt(sum / Math.max(1, samples.length / 8)) / 32768;
    setLevel(Math.min(1, rms * 6));
    // Hands-free: the noise floor follows the room (down at once, up slowly); speech
    // is clearly above it. Once voice was heard, a pause sends the turn.
    const v = vad.current, ms = samples.length / (buffer.sampleRate || 16000) * 1000;
    if (!handsFreeRef.current || v.sent) return;
    v.noise = !v.noise || rms < v.noise ? rms : v.noise + (rms - v.noise) * 0.02;
    const voiced = rms > Math.max(0.012, v.noise * 2.5);
    if (voiced) { v.speechMs += ms; v.silenceMs = 0; }
    else if (v.speechMs >= VAD_SPEECH_MS) v.silenceMs += ms;
    else v.idleMs += ms;
    if (v.speechMs >= VAD_SPEECH_MS && v.silenceMs >= VAD_SILENCE_MS) { v.sent = true; void finishRef.current(true); }
    else if (v.speechMs < VAD_SPEECH_MS && v.idleMs >= VAD_IDLE_MS) { v.sent = true; handsFreeRef.current = false; setHandsFree(false); void finishRef.current(true); }
  };
  /** Sends the pieces gathered so far, in order (each send waits for the one before). */
  function sendLiveAudio(requestId: string) {
    const chunks = liveChunks.current; liveChunks.current = [];
    if (!chunks.length) return liveSending.current;
    const all = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
    let at = 0; for (const c of chunks) { all.set(c, at); at += c.length; }
    const rate = liveRate.current;
    liveSending.current = liveSending.current.then(() => aiApi.liveAudio(sessionId.current, requestId, toBase64(all), rate).then(() => {}));
    return liveSending.current;
  }
  async function beginLive(current: number) {
    const requestId = randomUUID();
    await aiApi.liveStart(sessionId.current, requestId);
    if (stale(current)) return;
    liveTurn.current = requestId; liveChunks.current = []; liveSending.current = Promise.resolve();
    vad.current = { noise: 0, speechMs: 0, silenceMs: 0, idleMs: 0, sent: false };
    try { await mic.start(); }
    catch (e) { throw new CallError(`Mikrofon yoqilmadi: ${message(e)}`, 'mic-stream'); }
    recording.current = true; startedAt.current = Date.now(); busy.current = false; change('listening');
    liveTimer.current = setInterval(() => { void sendLiveAudio(requestId).catch(() => {}); }, LIVE_SEND_MS);
  }
  async function finishLive(current: number) {
    stopMicStream();
    const requestId = liveTurn.current; liveTurn.current = null;
    if (!requestId) { openMic(); return; }
    try { await sendLiveAudio(requestId); }
    catch (e) { throw e instanceof ApiError ? e : new CallError(message(e), 'live-audio'); }
    if (stale(current)) return;
    // The model answers now; its voice is one stream, as in the stream engine.
    await reply(requestId, () => aiApi.liveEnd(sessionId.current, requestId));
  }
  async function begin() {
    if (!connected.current || busy.current || phaseRef.current !== 'ready') return;
    const current = epoch.current; busy.current = true;
    try {
      await micPermission();
      if (stale(current)) return;
      await ensureCallMode();
      if (live.current) { await beginLive(current); return; }
      try { await recorder.prepareToRecordAsync(); }
      catch (e) { throw new CallError(`Mikrofon tayyorlanmadi: ${message(e)}`, 'prepare'); }
      if (stale(current)) { busy.current = false; await recorder.stop().catch(() => {}); return; }
      try { recorder.record(); }
      catch (e) { throw new CallError(`Mikrofon yoqilmadi: ${message(e)}`, 'record'); }
      // iOS returns from record() without recording when the recorder was not
      // ready; check that it really runs instead of listening to silence.
      await new Promise(resolve => setTimeout(resolve, 250));
      if (stale(current)) return;
      if (Platform.OS !== 'web' && !recorder.getStatus().isRecording) {
        await recorder.prepareToRecordAsync(); recorder.record();
        await new Promise(resolve => setTimeout(resolve, 250));
        if (!recorder.getStatus().isRecording) throw new CallError('Mikrofon yoqilmadi. Suhbatni qayta boshlang.', 'not-recording');
      }
      recording.current = true; startedAt.current = Date.now() - 250; busy.current = false; change('listening');
    } catch (e) { if (!stale(current)) failError(e); }
  }
  async function finish(wantSend: boolean) {
    if (!recording.current) return;
    recording.current = false; busy.current = true; const current = epoch.current;
    if (live.current) { try { await finishLive(current); } catch (e) { if (!stale(current)) failError(e); } return; }
    try {
      await recorder.stop();
      if (stale(current)) return;
      // A tap-tap with nothing said goes back to the open mic instead of spending a reply.
      if (!wantSend || Date.now() - startedAt.current < MIN_RECORDING_MS) { openMic(); return; }
      const uri = recorder.uri || recorder.getStatus().url;
      if (!uri) throw new CallError('Ovoz yozuvi saqlanmadi. Yana bir marta gapiring.', 'no-recording');
      await send({ id: randomUUID(), uri });
    } catch (e) { if (!stale(current)) failError(e); }
  }
  finishRef.current = finish;
  useEffect(() => {
    if (!connected.current || !recording.current || !recordingState.isRecording) return;
    if (recordingState.mediaServicesDidReset) { fail('Mikrofon uzildi. Suhbatni qayta boshlang.'); return; }
    if (typeof recordingState.metering === 'number') setLevel(Math.min(1, Math.max(0, (recordingState.metering + 55) / 40)));
    if (recordingState.durationMillis >= MAX_RECORDING_MS) void finishRef.current(true);
  }, [recordingState.isRecording, recordingState.durationMillis, recordingState.metering, recordingState.mediaServicesDidReset, fail]);
  // Follows the player that holds the current sentence.
  const playback = active.current === 0 ? statusA : statusB;
  useEffect(() => {
    if (!connected.current || !queue.current) return;
    const id = playId.current;
    if (playback.playbackState === 'failed') { failError(new CallError('Ovoz ochilmadi. Davom etishni bosing.', 'player')); return; }
    if (playback.playing) {
      startedPlay.current = id;
      if (watchdog.current) { clearTimeout(watchdog.current); watchdog.current = null; }
      if (phaseRef.current !== 'speaking') change('speaking');
      return;
    }
    // didJustFinish is the normal signal; reaching the end without it (seen on
    // iOS) counts too, so the mic always opens after the last sentence.
    const ended = playback.didJustFinish || (startedPlay.current === id && playback.duration > 0 && playback.currentTime >= playback.duration - 0.25);
    if (ended && finishedPlay.current !== id && startedPlay.current === id) { finishedPlay.current = id; nextRef.current(); }
  }, [playback.playing, playback.didJustFinish, playback.currentTime, playback.duration, playback.playbackState, change, failError]);
  // Hands-free Live: when the AI is done, the mic opens again by itself.
  useEffect(() => {
    if (phase !== 'ready' || !live.current || !handsFreeRef.current) return;
    const timer = setTimeout(() => { if (phaseRef.current === 'ready' && live.current && handsFreeRef.current) void begin(); }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- begin reads refs only
  }, [phase]);
  // A Live turn is limited like a recording, so a forgotten send still ends it.
  useEffect(() => {
    if (!live.current || phase !== 'listening') return;
    const timer = setTimeout(() => { if (recording.current) void finishRef.current(true); }, MAX_RECORDING_MS);
    return () => clearTimeout(timer);
  }, [phase]);
  async function start(id: string) {
    end(); handsFreeRef.current = true; setHandsFree(true); setVoiceSource(null); connected.current = true; sessionId.current = id; greeted.current = false; const current = epoch.current; setError(''); setReplies(0); change('connecting');
    reportDeviceVoices(); prepareSupertonic();
    try { await greet(); }
    catch (e) { if (!stale(current)) failError(e); }
  }
  /** The talk button: start speaking when the mic is open, send when speaking. */
  function talk() {
    if (phaseRef.current === 'ready') { handsFreeRef.current = true; setHandsFree(true); void begin(); }
    else if (phaseRef.current === 'listening') void finishRef.current(true);
  }
  /** Tapping the AI while it speaks cuts it short and opens the mic. */
  function interrupt() { if (phaseRef.current === 'speaking') openMic(); }
  function resume() {
    setError(''); if (!connected.current) { void start(sessionId.current); return; }
    if (pending.current) { void send(pending.current); return; }
    // A reply voiced on the phone is read again from the start: it is short.
    if (deviceTurn.current) { busy.current = true; change('thinking'); speakDevice(deviceTurn.current, epoch.current); return; }
    const q = queue.current;
    if (q) {
      // Pick up at the sentence that failed; the server keeps the others ready.
      busy.current = true; change('thinking'); q.next = null; q.loaded = -1;
      speechAbort.current = new AbortController();
      void playFrom(q, epoch.current);
    } else if (!greeted.current) void greet();
    else openMic();
  }
  /** `listensByItself`: a hands-free Live call; the screens say so instead of "tap to send". */
  return { phase, error, level, replies, lastTurnId, start, end, resume, interrupt, talk, listensByItself: live.current && handsFree, voiceSource };
}
/** Base64 of raw bytes (React Native has no Buffer). */
const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function toBase64(bytes: Uint8Array) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
    out += BASE64[a >> 2] + BASE64[((a & 3) << 4) | ((b ?? 0) >> 4)] + (b === undefined ? '=' : BASE64[((b & 15) << 2) | ((c ?? 0) >> 6)]) + (c === undefined ? '=' : BASE64[c & 63]);
  }
  return out;
}
function message(error: unknown) { return error instanceof Error ? error.message : 'Ovozli aloqa uzildi. Qayta urinib ko‘ring.'; }
