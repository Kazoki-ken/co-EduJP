'use client';

/**
 * «Gapirish» on the website (design «Web 2»): the line plays slowly in the
 * player, the learner says it, and our server scores what the browser heard
 * (same free scoring as the phone app, no AI call).
 *
 * Speech is recognised by the browser's Web Speech API, in Japanese. Where the
 * browser can do it on this computer (Chrome's on-device recognition), it
 * does; otherwise the browser's usual recognizer is used, which in Chrome and
 * Edge is their maker's online service. Firefox has none: the panel says so.
 */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Loader2, Mic, Square, User, Volume2 } from 'lucide-react';
import { errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { videoApi, type SpeakResult } from '@/lib/videoApi';
import type { ShortLine } from '@/lib/videoModel';
import { SubtitleLine } from './SubtitleLine';

// ── Web Speech API (not in TypeScript's DOM types yet) ─────────────────────
type Alternative = { transcript: string };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<ArrayLike<Alternative> & { isFinal: boolean }> };
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number; processLocally?: boolean;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: RecognitionEvent) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
};
type RecognitionCtor = (new () => Recognition) & {
  available?: (o: { langs: string[]; processLocally: boolean }) => Promise<string>;
  install?: (o: { langs: string[]; processLocally: boolean }) => Promise<boolean>;
};
const recognitionCtor = (): RecognitionCtor | null => {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/** local: on this computer · online: the browser's service · none: not supported. */
type Engine = 'local' | 'online' | 'none' | 'checking';
const LOCAL = { langs: ['ja-JP'], processLocally: true };

const ERRORS: Record<string, string> = {
  'not-allowed': 'Mikrofonga ruxsat berilmadi. Manzil satridagi qulf belgisidan ruxsat bering.',
  'service-not-allowed': 'Brauzer ovozli tanishga ruxsat bermadi.',
  'audio-capture': 'Mikrofon topilmadi.',
  'network': 'Ovozni tanib bo‘lmadi: internet aloqasini tekshiring.',
  'no-speech': 'Ovoz eshitilmadi. Mikrofonga yaqinroq, balandroq ayting.',
  'language-not-supported': 'Brauzer yapon tilini tanimaydi.',
};

export function practiceLines(lines: ShortLine[]) {
  const all = lines.map((line, index) => ({ line, index }));
  const flagged = all.filter((x) => x.line.shadowing);
  return flagged.length ? flagged : all;
}

export function SpeakPanel({ shortId, lines, lineIndex, signedIn, onListen, onQuiet, onLineChange }: {
  shortId: string; lines: ShortLine[]; lineIndex: number; signedIn: boolean;
  /** Plays this line once, slowly, in the player. */
  onListen: (line: ShortLine) => void;
  /** Stops the video (recording, or playing back the learner's voice). */
  onQuiet: () => void;
  onLineChange?: (lineIndex: number) => void;
}) {
  const practice = practiceLines(lines);
  const [current, setCurrent] = useState(() => (practice.some((p) => p.index === lineIndex) ? lineIndex : practice.find((p) => p.index >= lineIndex)?.index ?? practice[0]?.index ?? 0));
  const [engine, setEngine] = useState<Engine>('checking');
  const [phase, setPhase] = useState<'idle' | 'recording' | 'checking' | 'result' | 'error'>('idle');
  const [live, setLive] = useState('');
  const [result, setResult] = useState<SpeakResult | null>(null);
  const [message, setMessage] = useState('');
  const [mine, setMine] = useState<string | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const heard = useRef('');
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const limit = useRef<number | null>(null);

  const line = lines[current];
  const position = practice.findIndex((p) => p.index === current);
  useEffect(() => { onLineChange?.(current); }, [current, onLineChange]);
  useEffect(() => { if (lineIndex !== current && practice.some((p) => p.index === lineIndex)) reset(lineIndex); }, [lineIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  // Which recognizer this browser offers.
  useEffect(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) { setEngine('none'); return; }
    if (!Ctor.available) { setEngine('online'); return; }
    Ctor.available(LOCAL).then((state) => setEngine(state === 'available' ? 'local' : 'online')).catch(() => setEngine('online'));
  }, []);

  // Free the microphone and the recording when leaving.
  useEffect(() => () => { recognition.current?.abort(); stopMedia(); if (mine) URL.revokeObjectURL(mine); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function stopMedia() {
    if (limit.current) { window.clearTimeout(limit.current); limit.current = null; }
    if (recorder.current?.state === 'recording') recorder.current.stop();
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }

  function reset(next: number) {
    recognition.current?.abort(); stopMedia();
    setCurrent(next); setPhase('idle'); setResult(null); setMessage(''); setLive('');
    if (mine) { URL.revokeObjectURL(mine); setMine(null); }
  }

  async function start() {
    const Ctor = recognitionCtor();
    if (!Ctor || !line) return;
    onQuiet();
    setMessage(''); setResult(null); setLive(''); heard.current = '';
    // Our own copy of the voice, for «Mening yozuvim».
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream.current);
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => { if (chunks.length) setMine((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })); }); };
      rec.start();
      recorder.current = rec;
    } catch {
      setPhase('error'); setMessage(ERRORS['not-allowed']); return;
    }
    const r = new Ctor();
    r.lang = 'ja-JP'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
    if (engine === 'local') r.processLocally = true;
    r.onresult = (e) => {
      let final = '', interim = '';
      for (let i = 0; i < e.results.length; i++) {
        const text = e.results[i][0]?.transcript ?? '';
        if (e.results[i].isFinal) final += text; else interim += text;
      }
      heard.current = final + interim;
      setLive(heard.current);
    };
    r.onerror = (e) => { if (e.error !== 'aborted') setMessage(ERRORS[e.error] ?? 'Ovozni tanib bo‘lmadi.'); };
    r.onend = () => {
      stopMedia();
      recognition.current = null;
      const said = heard.current.trim();
      if (said) void check(said);
      else { setPhase('error'); setMessage((m) => m || ERRORS['no-speech']); }
    };
    recognition.current = r;
    r.start();
    setPhase('recording');
    // A line is a few seconds: stop by itself after 12 s.
    limit.current = window.setTimeout(() => recognition.current?.stop(), 12_000);
  }

  function stop() { setPhase('checking'); recognition.current?.stop(); }

  async function check(said: string) {
    setPhase('checking');
    try { setResult(await videoApi.speakHeard(shortId, line.idx, said)); setPhase('result'); }
    catch (e) { setPhase('error'); setMessage(errorMessage(e, 'Ovozni tekshirib bo‘lmadi.')); }
  }

  async function installLocal() {
    const Ctor = recognitionCtor();
    if (!Ctor?.install) return;
    setMessage('Yapon tili kompyuterga yuklanmoqda…');
    try { if (await Ctor.install(LOCAL)) { setEngine('local'); setMessage(''); } else setMessage('Yuklab bo‘lmadi — oddiy usulda davom etamiz.'); }
    catch { setMessage('Yuklab bo‘lmadi — oddiy usulda davom etamiz.'); }
  }

  function playMine() {
    if (!mine) return;
    onQuiet();
    void new Audio(mine).play().catch(() => {});
  }

  if (!line) return <p className="p-6 text-center text-sm text-text-muted">Bu videoda gapirish uchun gap yo‘q.</p>;

  const score = result?.score ?? 0;
  const verdict = score >= 85 ? 'Juda yaxshi!' : score >= 60 ? 'Yaxshi, yana bir bor' : 'Qayta urinib ko‘ring';
  const ring = score >= 85 ? '#9AAE47' : score >= 60 ? '#E0A23A' : '#D9654F';
  const recording = phase === 'recording';
  const next = practice[position + 1];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-extrabold text-primary">GAP {Math.max(0, position) + 1} / {practice.length}</span>
          <span className="text-xs font-semibold text-text-muted">Karnay: gap 0.75x da qo‘yiladi</span>
        </div>

        {phase === 'result' && result ? (
          <div className="flex items-center gap-4">
            <div role="img" aria-label={`Ball: ${score} dan 100`} className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(${ring} 0 ${score}%, rgb(var(--c-surface-2)) ${score}% 100%)` }}>
              <span className="grid h-[58px] w-[58px] place-items-center rounded-full bg-surface text-2xl font-extrabold">{score}</span>
            </div>
            <div>
              <p className="text-lg font-extrabold">{verdict}</p>
              <p className="text-sm font-semibold text-text-muted">Shu videodagi eng yaxshi natijangiz: {result.bestSpeakScore}</p>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-lg font-extrabold">{recording ? 'Gapiring…' : phase === 'checking' ? 'Tekshirilmoqda…' : 'Shu gapni ayting'}</p>
            <p className="text-sm font-semibold text-text-muted">{recording ? 'Tugatgach, tugmani yana bosing.' : 'Avval karnay bilan tinglang, keyin mikrofonni bosib ayting.'}</p>
          </div>
        )}

        <div className="space-y-2 rounded-2xl border border-border p-4">
          {phase === 'result' && result
            ? <p lang="ja" aria-label={line.kana} className="text-2xl font-bold leading-relaxed">
                {Array.from(line.kana).map((ch, i) => <span key={i} className={result.marks[i] === false ? 'text-[#B7791F] underline decoration-2' : 'text-primary'}>{ch}</span>)}
              </p>
            : <SubtitleLine line={line} positionMs={null} tone="page" size="text-2xl" center={false} />}
          {line.romaji && <p className="text-sm font-bold text-primary">{line.romaji}</p>}
          {phase === 'result'
            ? <div className="flex gap-4 text-xs font-bold text-text-secondary">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" />To‘g‘ri</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#B7791F]" />Yana mashq qiling</span>
              </div>
            : <p className="text-sm font-semibold text-text-secondary">{line.uz}</p>}
        </div>

        {recording && <div aria-live="polite" className="rounded-2xl bg-surface-2/60 px-4 py-3 text-lg font-bold" lang="ja">{live || '…'}</div>}
        {phase === 'result' && result?.tip && (
          <div className="flex items-start gap-3 rounded-2xl bg-surface-2/60 px-4 py-3">
            <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary font-bold text-on-primary" lang="ja">先</span>
            <p className="text-sm font-semibold leading-relaxed text-text-secondary">{result.tip}</p>
          </div>
        )}
        {message && <p aria-live="polite" className="text-sm font-semibold text-danger">{message}</p>}

        {engine === 'none' && <p className="rounded-2xl bg-surface-2/60 px-4 py-3 text-sm font-semibold text-text-secondary">Bu brauzer ovozni tanimaydi. Gapirib ko‘rish uchun saytni Chrome, Edge yoki Safari’da oching.</p>}
        {engine === 'online' && recognitionCtor()?.install && (
          <button type="button" onClick={() => void installLocal()} className="text-left text-xs font-semibold text-text-muted underline">Ovoz shu kompyuterda tanilsin (yapon tilini bir marta yuklash)</button>
        )}
        {!signedIn && <p className="text-sm font-semibold text-text-secondary"><Link href="/auth/login" className="font-extrabold text-primary underline">Kiring</Link> — ball va natijalar saqlanadi.</p>}
      </div>

      <div className="flex items-center justify-center gap-3 border-t border-border p-3">
        <button type="button" aria-label="Asl ovozni eshitish" onClick={() => onListen(line)} className="grid h-12 w-12 place-items-center rounded-full bg-surface-2/70 hover:bg-surface-2"><Volume2 className="h-5 w-5" /></button>
        <button type="button" aria-label="Mening yozuvimni eshitish" disabled={!mine} onClick={playMine} className="grid h-12 w-12 place-items-center rounded-full bg-surface-2/70 hover:bg-surface-2 disabled:opacity-40"><User className="h-5 w-5" /></button>
        <button type="button" aria-label={recording ? 'Yozishni tugatish' : phase === 'result' ? 'Qayta yozish' : 'Yozishni boshlash'}
          disabled={phase === 'checking' || engine === 'none' || engine === 'checking' || !signedIn} onClick={() => (recording ? stop() : void start())}
          className={cn('grid h-[72px] w-[72px] place-items-center rounded-full text-[#202817] transition-transform active:scale-95 disabled:opacity-40', recording ? 'bg-[#F2A08E]' : 'bg-[#9AAE47]')}>
          {phase === 'checking' ? <Loader2 className="h-7 w-7 animate-spin" /> : recording ? <Square className="h-6 w-6 fill-current" /> : <Mic className="h-8 w-8" />}
        </button>
        <button type="button" onClick={() => next && reset(next.index)} disabled={!next}
          className="flex h-12 items-center gap-1 rounded-full bg-[rgb(var(--c-text-primary))] px-5 text-sm font-extrabold text-[rgb(var(--c-background))] disabled:opacity-40">
          Keyingi <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <p className="px-4 pb-3 text-center text-[11px] font-semibold text-text-muted">
        {engine === 'local' ? 'Ovoz shu kompyuterda tanib olinadi.' : engine === 'online' ? 'Ovozni brauzeringiz taniydi (Chrome va Edge’da ularning onlayn xizmati orqali).' : ''}
      </p>
    </div>
  );
}
