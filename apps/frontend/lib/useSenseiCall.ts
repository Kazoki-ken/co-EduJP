'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { aiApi, aiError } from './ai';

export type CallPhase = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'muted' | 'error';
/** `onLimit` runs instead of the error banner when the plan's AI allowance is used up (402). */
export function useSenseiCall(onLimit?: (message: string) => void) {
  const onLimitRef = useRef(onLimit);
  onLimitRef.current = onLimit;
  const [phase, setPhase] = useState<CallPhase>('idle');
  const [level, setLevel] = useState(0);
  const [error, setError] = useState('');
  const [muted, setMuted] = useState(false);
  const [replies, setReplies] = useState(0);
  const context = useRef<AudioContext | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const analyzer = useRef<AnalyserNode | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval>>();
  const player = useRef<HTMLAudioElement | null>(null);
  const objectUrl = useRef<string | null>(null);
  const sessionId = useRef('');
  const epoch = useRef(0);
  const connected = useRef(false);
  const micMuted = useRef(false);
  const beginRef = useRef<() => void>(() => {});
  const busy = useRef(false);
  const pending = useRef<{ id: string; blob: Blob } | null>(null);
  const pendingSpeech = useRef<string | null>(null);
  const mime = useRef('');
  const changePhase = useCallback((value: CallPhase) => { setPhase(value); setLevel(0); }, []);
  const clearPlayback = useCallback(() => {
    if (player.current) { player.current.onended = null; player.current.onerror = null; player.current.pause(); player.current = null; }
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current); objectUrl.current = null;
  }, []);
  const discardRecording = useCallback(() => {
    clearInterval(timer.current); timer.current = undefined;
    if (recorder.current) { recorder.current.onstop = null; recorder.current.ondataavailable = null; if (recorder.current.state !== 'inactive') recorder.current.stop(); recorder.current = null; }
    stream.current?.getAudioTracks().forEach(t => { t.enabled = false; });
  }, []);
  const end = useCallback(() => {
    connected.current = false; epoch.current++; busy.current = false; pending.current = null; pendingSpeech.current = null;
    discardRecording(); clearPlayback();
    stream.current?.getTracks().forEach(t => t.stop()); stream.current = null;
    void context.current?.close().catch(() => {}); context.current = null; analyzer.current = null;
    changePhase('idle');
  }, [changePhase, clearPlayback, discardRecording]);
  const fail = (message: string) => { discardRecording(); clearPlayback(); setError(message); changePhase('error'); };
  async function respond(value: { id: string; blob: Blob }) {
    if (!connected.current || busy.current) return;
    busy.current = true; const current = epoch.current; pending.current = value; setError(''); changePhase('thinking');
    try {
      const turn = await aiApi.audio(sessionId.current, value.id, value.blob);
      if (!connected.current || current !== epoch.current) return;
      pending.current = null; setReplies(n => n + 1); pendingSpeech.current = turn.id;
      await playSpeech(turn.id, current);
    } catch (e) {
      if (!connected.current || current !== epoch.current) return;
      busy.current = false;
      if (isAxiosError(e) && e.response?.status === 402 && onLimitRef.current) { end(); onLimitRef.current(aiError(e)); return; }
      fail(aiError(e));
    }
  }
  async function playSpeech(id: string, current: number) {
      const speech = await aiApi.speech(id);
      if (!connected.current || current !== epoch.current) return;
      const url = URL.createObjectURL(speech); objectUrl.current = url;
      const sound = new Audio(url); player.current = sound;
      sound.onended = () => { pendingSpeech.current = null; clearPlayback(); busy.current = false; if (connected.current) beginRef.current(); };
      sound.onerror = () => { busy.current = false; fail('Ovoz ijro etilmadi. Davom etishni bosing.'); };
      changePhase('speaking'); await sound.play();
  }
  function begin() {
    if (!connected.current || busy.current) return;
    if (micMuted.current) { changePhase('muted'); return; }
    const input = stream.current;
    if (!input || !analyzer.current) { fail('Mikrofon bilan aloqa uzildi. Suhbatni qayta boshlang.'); return; }
    input.getAudioTracks().forEach(t => { t.enabled = true; });
    const recording = new MediaRecorder(input, { mimeType: mime.current, audioBitsPerSecond: 64000 }); recorder.current = recording;
    const chunks: Blob[] = []; let bytes = 0, heard = false, lastVoice = Date.now(), noise = 0.004;
    const started = Date.now(), samples = new Uint8Array(analyzer.current.fftSize);
    recording.ondataavailable = event => { if (event.data.size) { chunks.push(event.data); bytes += event.data.size; } };
    recording.onerror = () => fail('Mikrofon ovoz yoza olmadi. Suhbatni qayta boshlang.');
    recording.onstop = () => {
      if (!connected.current) return;
      if (heard && bytes > 0 && bytes <= 8 * 1024 * 1024) void respond({ id: crypto.randomUUID(), blob: new Blob(chunks, { type: mime.current }) });
      else beginRef.current();
    };
    recording.start(250); changePhase('listening');
    timer.current = setInterval(() => {
      if (!connected.current || !analyzer.current || recording.state === 'inactive') return;
      analyzer.current.getByteTimeDomainData(samples);
      const rms = Math.sqrt(samples.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / samples.length);
      setLevel(Math.min(1, rms * 12));
      if (!heard && rms < 0.025) noise = noise * 0.95 + rms * 0.05;
      if (rms > Math.max(0.015, noise * 2.8)) { heard = true; lastVoice = Date.now(); }
      if ((heard && Date.now() - lastVoice >= 1400 && Date.now() - started >= 1000) || Date.now() - started >= 58000 || bytes > 8 * 1024 * 1024) {
        clearInterval(timer.current); stream.current?.getAudioTracks().forEach(t => { t.enabled = false; }); recording.stop();
      }
    }, 100);
  }
  beginRef.current = begin;
  async function start(id: string) {
    end(); sessionId.current = id; connected.current = true; const current = epoch.current; micMuted.current = false; setMuted(false); setError(''); setReplies(0); changePhase('connecting');
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('Ovozli suhbat uchun HTTPS va mikrofonni qo‘llaydigan brauzer kerak.');
      mime.current = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(v => MediaRecorder.isTypeSupported(v)) || '';
      if (!mime.current) throw new Error('Brauzer ovoz yozishni qo‘llamaydi. Chrome yoki Safari’da oching.');
      const input = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      if (!connected.current || current !== epoch.current) { input.getTracks().forEach(t => t.stop()); return; }
      stream.current = input;
      const audioContext = new AudioContext(); context.current = audioContext; await audioContext.resume();
      const node = audioContext.createAnalyser(); node.fftSize = 1024; analyzer.current = node;
      audioContext.createMediaStreamSource(input).connect(node); beginRef.current();
    } catch (e) {
      if (current === epoch.current && connected.current) {
        const name = e instanceof Error ? e.name : '';
        fail(name === 'NotAllowedError' ? 'Ovozli suhbat uchun brauzerda mikrofonga ruxsat bering.' : name === 'NotFoundError' ? 'Mikrofon topilmadi. Mikrofon ulang va qayta urinib ko‘ring.' : name === 'NotReadableError' ? 'Mikrofon boshqa dasturda band. Uni yoping va qayta urinib ko‘ring.' : aiError(e));
      }
    }
  }
  function toggleMute() {
    micMuted.current = !micMuted.current; setMuted(micMuted.current);
    if (micMuted.current) { discardRecording(); if (!busy.current) changePhase('muted'); }
    else if (!busy.current) beginRef.current();
  }
  function resume() {
    setError('');
    if (!stream.current) { void start(sessionId.current); return; }
    if (pending.current) void respond(pending.current);
    else if (pendingSpeech.current) { busy.current = true; changePhase('thinking'); void playSpeech(pendingSpeech.current, epoch.current).catch(e => { busy.current = false; fail(aiError(e)); }); }
    else beginRef.current();
  }
  function interrupt() { if (phase === 'speaking') { pendingSpeech.current = null; clearPlayback(); busy.current = false; beginRef.current(); } }
  useEffect(() => {
    const hide = () => { if (document.hidden) end(); };
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); end(); };
  }, [end]);
  return { phase, level, error, muted, replies, start, end, toggleMute, resume, interrupt };
}
