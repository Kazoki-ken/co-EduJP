import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { randomUUID } from 'expo-crypto';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { aiApi } from './ai';
import { ApiError, apiBaseUrl, authorizedToken, refreshAccessToken } from './api';

export type CallPhase = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'muted' | 'error';
/** `onLimit` runs instead of the error banner when the plan's AI allowance is used up (402). */
export function useSenseiCall(onLimit?: (message: string) => void) {
  const onLimitRef = useRef(onLimit);
  onLimitRef.current = onLimit;
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true, numberOfChannels: 1, bitRate: 64000 });
  const recordingState = useAudioRecorderState(recorder, 100);
  const player = useAudioPlayer(null, { updateInterval: 100 });
  const playback = useAudioPlayerStatus(player);
  const [phase, setPhase] = useState<CallPhase>('idle');
  const [error, setError] = useState('');
  const [muted, setMuted] = useState(false);
  const [level, setLevel] = useState(0);
  const [replies, setReplies] = useState(0);
  /** The latest Sensei reply, so the learner can report it. */
  const [lastTurnId, setLastTurnId] = useState<string | null>(null);
  const connected = useRef(false), micMuted = useRef(false), recording = useRef(false), busy = useRef(false);
  const sessionId = useRef(''), epoch = useRef(0);
  const voice = useRef({ heard: false, lastVoice: 0, noise: -60 });
  const pending = useRef<{ id: string; uri: string } | null>(null);
  const pendingSpeech = useRef<string | null>(null);
  const webUrl = useRef<string | null>(null);
  const watchdog = useRef<ReturnType<typeof setTimeout> | null>(null);
  const beginRef = useRef<() => Promise<void>>(async () => {});
  const finishRef = useRef<(send: boolean) => Promise<void>>(async () => {});
  const phaseRef = useRef<CallPhase>('idle');
  const change = useCallback((value: CallPhase) => { phaseRef.current = value; setPhase(value); setLevel(0); }, []);
  const clearPlayer = useCallback(() => {
    if (watchdog.current) clearTimeout(watchdog.current); watchdog.current = null;
    try { player.pause(); player.replace(null); } catch { /* Released by navigation. */ }
    if (webUrl.current) URL.revokeObjectURL(webUrl.current); webUrl.current = null;
  }, [player]);
  const end = useCallback(() => {
    connected.current = false; epoch.current++; busy.current = false; pending.current = null; pendingSpeech.current = null;
    if (recording.current) { recording.current = false; void recorder.stop().catch(() => {}); }
    clearPlayer(); void setAudioModeAsync({ allowsRecording: false }).catch(() => {}); phaseRef.current = 'idle'; setPhase('idle'); setLevel(0);
  }, [recorder, clearPlayer]);
  useFocusEffect(useCallback(() => () => end(), [end]));
  useEffect(() => { const listener = AppState.addEventListener('change', value => { if (value === 'background' || (value === 'inactive' && phaseRef.current !== 'connecting')) end(); }); return () => listener.remove(); }, [end]);
  const fail = useCallback((value: string) => { busy.current = false; clearPlayer(); setError(value); change('error'); }, [clearPlayer, change]);
  const failError = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.status === 402 && onLimitRef.current) { end(); onLimitRef.current(e.message); return; }
    fail(message(e));
  }, [end, fail]);
  async function speak(id: string, current: number) {
    pendingSpeech.current = id;
    // Native audio sources cannot run the API client's silent refresh interceptor.
    const token = await refreshAccessToken() || await authorizedToken();
    if (!token) throw new Error('Hisobingizga qayta kiring.');
    if (!connected.current || current !== epoch.current) return;
    const uri = `${apiBaseUrl()}/ai/turns/${id}/speech`;
    let source: { uri: string; headers?: Record<string, string> } = { uri, headers: { Authorization: `Bearer ${token}` } };
    if (Platform.OS === 'web') {
      const response = await fetch(uri, { headers: source.headers, signal: AbortSignal.timeout(75000) });
      if (!response.ok) throw new Error('Ovoz yaratilmadi. Qayta urinib ko‘ring.');
      const blob = await response.blob();
      if (!connected.current || current !== epoch.current) return;
      webUrl.current = URL.createObjectURL(blob); source = { uri: webUrl.current };
    }
    if (!connected.current || current !== epoch.current) return;
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, shouldPlayInBackground: false });
    player.replace(source); player.play();
    watchdog.current = setTimeout(() => { if (connected.current && current === epoch.current && !player.playing) fail('Ovoz ochilmadi. Davom etishni bosing.'); }, 75000);
  }
  async function send(value: { id: string; uri: string }) {
    if (!connected.current) return;
    const current = epoch.current; busy.current = true; pending.current = value; setError(''); change('thinking');
    try {
      const turn = await aiApi.audio(sessionId.current, value.id, value.uri);
      if (!connected.current || current !== epoch.current) return;
      pending.current = null; setReplies(n => n + 1); setLastTurnId(turn.id); await speak(turn.id, current);
    } catch (e) { if (connected.current && current === epoch.current) failError(e); }
  }
  async function begin() {
    if (!connected.current || busy.current) return;
    if (micMuted.current) { change('muted'); return; }
    const current = epoch.current; busy.current = true;
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true, shouldPlayInBackground: false });
      await recorder.prepareToRecordAsync();
      if (!connected.current || current !== epoch.current || micMuted.current) { busy.current = false; await recorder.stop().catch(() => {}); await setAudioModeAsync({ allowsRecording: false }); return; }
      voice.current = { heard: false, lastVoice: Date.now(), noise: -60 };
      recorder.record(); recording.current = true; busy.current = false; change('listening');
    } catch (e) { if (connected.current && current === epoch.current) failError(e); }
  }
  async function finish(wantSend: boolean) {
    if (!recording.current) return;
    recording.current = false; busy.current = true; const current = epoch.current;
    try {
      await recorder.stop(); await setAudioModeAsync({ allowsRecording: false });
      if (!connected.current || current !== epoch.current) return;
      const uri = recorder.uri;
      if (wantSend && uri) { await send({ id: randomUUID(), uri }); }
      else { busy.current = false; await beginRef.current(); }
    } catch (e) { if (connected.current && current === epoch.current) failError(e); }
  }
  beginRef.current = begin; finishRef.current = finish;
  useEffect(() => {
    if (!connected.current || !recording.current || !recordingState.isRecording) return;
    if (recordingState.mediaServicesDidReset) { fail('Mikrofon uzildi. Suhbatni qayta boshlang.'); return; }
    const db = recordingState.metering;
    if (typeof db === 'number') {
      const v = voice.current;
      setLevel(Math.min(1, Math.max(0, (db + 55) / 40)));
      if (!v.heard && db < -30) v.noise = v.noise * .97 + db * .03;
      if (db > Math.max(-42, v.noise + 12)) { v.heard = true; v.lastVoice = Date.now(); }
      if (v.heard && Date.now() - v.lastVoice >= 1400 && recordingState.durationMillis > 1000) { void finishRef.current(true); return; }
    }
    if (recordingState.durationMillis >= 58000) void finishRef.current(voice.current.heard);
  }, [recordingState.isRecording, recordingState.durationMillis, recordingState.metering, recordingState.mediaServicesDidReset, fail]);
  useEffect(() => {
    if (!connected.current || !pendingSpeech.current) return;
    if (playback.error) { fail('Ovoz ochilmadi. Davom etishni bosing.'); return; }
    if (playback.playing && phaseRef.current !== 'speaking') { if (watchdog.current) clearTimeout(watchdog.current); change('speaking'); }
    if (playback.didJustFinish) { pendingSpeech.current = null; clearPlayer(); busy.current = false; void beginRef.current(); }
  }, [playback.error, playback.playing, playback.didJustFinish, clearPlayer, change, fail]);
  async function start(id: string) {
    end(); connected.current = true; sessionId.current = id; const current = epoch.current; micMuted.current = false; setMuted(false); setError(''); setReplies(0); change('connecting');
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) throw new Error('Ovozli suhbat uchun mikrofon ruxsatini yoqing.');
      if (connected.current && current === epoch.current) await beginRef.current();
    } catch (e) { if (connected.current && current === epoch.current) failError(e); }
  }
  function toggleMute() {
    micMuted.current = !micMuted.current; setMuted(micMuted.current);
    if (micMuted.current && recording.current) void finishRef.current(false);
    else if (!busy.current) void beginRef.current();
  }
  function interrupt() {
    if (phaseRef.current !== 'speaking') return;
    pendingSpeech.current = null; clearPlayer(); busy.current = false; void beginRef.current();
  }
  function resume() {
    setError(''); if (!connected.current) { void start(sessionId.current); return; }
    if (pending.current) void send(pending.current);
    else if (pendingSpeech.current) { busy.current = true; change('thinking'); void speak(pendingSpeech.current, epoch.current).catch(e => failError(e)); }
    else void beginRef.current();
  }
  return { phase, error, muted, level, replies, lastTurnId, start, end, resume, interrupt, toggleMute };
}
function message(error: unknown) { return error instanceof Error ? error.message : 'Ovozli aloqa uzildi. Qayta urinib ko‘ring.'; }
