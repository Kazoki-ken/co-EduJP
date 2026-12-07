'use client';

/**
 * A long video on the website (design «Web 2»): the YouTube player with our
 * subtitle over it — every word can be clicked, its card opens in the
 * player's bottom-left corner — and beside it the panel: Subtitr, So‘zlar,
 * Gapirish. A link shared from the app opens here too: a visitor without an
 * account sees the video and its lines, and is asked to sign in to save words
 * or speak.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Bookmark, ChevronLeft, CircleHelp, Loader2, Maximize, Mic, Pause, Play, Plus, Repeat, Share2, Check } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { API_BASE_URL, errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { videoApi, type ShortDetail, type WordState } from '@/lib/videoApi';
import { activeLineIndex, clock, DIFFICULTY, videoWords, type ShortLine } from '@/lib/videoModel';
import { YouTubePlayer, type PlayerHandle } from '@/components/video/YouTubePlayer';
import { SubtitleLine } from '@/components/video/SubtitleLine';
import { openWordAt, WordCard, type OpenWord } from '@/components/video/WordCard';
import { SpeakPanel } from '@/components/video/SpeakPanel';
import { QuizDialog } from '@/components/video/QuizDialog';

type Tab = 'lines' | 'words' | 'speak';
type Captions = 'both' | 'jp' | 'off';
const CAPTION_LABEL: Record<Captions, string> = { both: 'JP + UZ', jp: 'JP', off: 'o‘chiq' };
const NEXT_CAPTION: Record<Captions, Captions> = { both: 'jp', jp: 'off', off: 'both' };
const RATES = [1, 0.75, 0.5];
const SLOW = 0.75;
const LEVEL_STYLE = { EASY: 'bg-[#E6EDCB] text-[#586625]', MEDIUM: 'bg-[#FBEBCB] text-[#875508]', HARD: 'bg-[#F6D7D2] text-[#A2402F]' } as const;

type PublicVideo = Omit<ShortDetail, 'lines' | 'questions' | 'progress' | 'likeCount' | 'viewCount' | 'previewJp' | 'topic'> & {
  lines: { idx: number; startMs: number; endMs: number; jp: string; romaji: string | null; uz: string }[];
};

/** A visitor gets the public view: the lines without word cards. */
function fromPublic(v: PublicVideo): ShortDetail {
  return {
    ...v, topic: null, progress: null, likeCount: 0, viewCount: 0, previewJp: v.lines[0]?.jp ?? null, questions: [],
    lines: v.lines.map((l) => ({ id: String(l.idx), idx: l.idx, startMs: l.startMs, endMs: l.endMs, jp: l.jp, kana: l.jp, romaji: l.romaji, uz: l.uz, furigana: null, grammar: null, shadowing: true, words: [] })),
  };
}

export default function WatchVideoPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [short, setShort] = useState<ShortDetail | null>(null);
  const [failed, setFailed] = useState('');
  const [videoError, setVideoError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [reported, setReported] = useState(0);
  const [rate, setRate] = useState(1);
  const [captions, setCaptions] = useState<Captions>('both');
  const [romaji, setRomaji] = useState(false);
  const [tab, setTab] = useState<Tab>('lines');
  const [open, setOpen] = useState<OpenWord | null>(null);
  const [speakFrom, setSpeakFrom] = useState(0);
  const [quiz, setQuiz] = useState(false);
  const [states, setStates] = useState<Record<string, WordState>>({});
  const [savedVideo, setSavedVideo] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savingAll, setSavingAll] = useState(false);
  const player = useRef<PlayerHandle>(null);
  const frame = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const stopAt = useRef<number | null>(null);
  const furthest = useRef(0);
  const reportedAt = useRef(0);
  const resumeMs = useRef(0);
  const wasPlaying = useRef(false);

  // ── Load: the signed-in view (word cards, progress), else the public one.
  useEffect(() => {
    if (authLoading) return;
    let alive = true;
    const load = async () => {
      try {
        if (isAuthenticated) {
          const data = await videoApi.get(id);
          if (!alive) return;
          if (data.format === 'VERTICAL') { router.replace(`/video/shorts?start=${encodeURIComponent(id)}`); return; }
          const start = (data.playback.start ?? 0) * 1000;
          const saved = data.progress;
          resumeMs.current = saved && !saved.completed && saved.watchedMs > 5000 ? start + saved.watchedMs - 2000 : start;
          setSavedVideo(!!saved?.saved);
          setShort(data);
        } else {
          const res = await fetch(`${API_BASE_URL}/public/shorts/${encodeURIComponent(id)}`);
          if (!res.ok) throw new Error('Video topilmadi.');
          const data = fromPublic(await res.json());
          resumeMs.current = (data.playback.start ?? 0) * 1000;
          if (alive) setShort(data);
        }
        if (alive) setPosition(resumeMs.current);
      } catch (e) {
        if (alive) setFailed(errorMessage(e, 'Video topilmadi.'));
      }
    };
    void load();
    return () => { alive = false; };
  }, [id, isAuthenticated, authLoading, router]);

  const lines = useMemo(() => short?.lines ?? [], [short]);
  const words = useMemo(() => videoWords(lines), [lines]);
  const wordKey = words.map((w) => w.word.id).join(',');
  useEffect(() => {
    if (!isAuthenticated || !wordKey) return;
    let alive = true;
    videoApi.wordStates(wordKey.split(',')).then((s) => { if (alive) setStates(s); }).catch(() => {});
    return () => { alive = false; };
  }, [wordKey, isAuthenticated]);
  const markSaved = useCallback((ids: string[]) => setStates((s) => ({ ...s, ...Object.fromEntries(ids.map((w) => [w, { state: 'SAVED' as const }])) })), []);

  const lineIndex = activeLineIndex(lines, position);
  const current = lineIndex >= 0 ? lines[lineIndex] : null;
  const from = (short?.playback.start ?? 0) * 1000;
  const to = Math.max(from + 1, short?.playback.end != null ? short.playback.end * 1000 : reported > 0 ? reported * 1000 : from + (short?.durationSec ?? 0) * 1000);

  // ── Progress: the furthest point, every 10 s and on leaving.
  const report = useCallback((force = false) => {
    if (!short || !isAuthenticated || furthest.current <= 0 || (!force && furthest.current - reportedAt.current < 10_000)) return;
    reportedAt.current = furthest.current;
    const completed = to - from > 0 && furthest.current >= (to - from) * 0.9;
    void videoApi.progress(short.id, furthest.current, completed).catch(() => {});
  }, [short, isAuthenticated, from, to]);
  useEffect(() => () => report(true), [report]);

  const onTime = useCallback((ms: number) => {
    setPosition(ms);
    if (stopAt.current != null && ms >= stopAt.current) { stopAt.current = null; player.current?.pause(); player.current?.setRate(rate); }
    furthest.current = Math.max(furthest.current, ms - from);
    report();
  }, [from, rate, report]);

  // The transcript follows the voice.
  useEffect(() => {
    if (tab !== 'lines' || lineIndex < 0) return;
    list.current?.querySelector<HTMLElement>(`[data-line="${lineIndex}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [lineIndex, tab]);

  const seek = (ms: number) => { stopAt.current = null; player.current?.seekTo(ms); setPosition(ms); player.current?.play(); };
  const seekLine = (i: number) => { const l = lines[i]; if (l) seek(l.startMs); };
  const toggle = () => { if (open) { closeWord(); return; } stopAt.current = null; if (playing) player.current?.pause(); else player.current?.play(); };
  const openWord = (lineIdx: number, wordIndex: number) => {
    const target = openWordAt(lines, lineIdx, wordIndex);
    if (!target) return;
    wasPlaying.current = playing || !!open;
    player.current?.pause();
    setOpen(target);
  };
  const closeWord = () => { setOpen(null); if (wasPlaying.current) player.current?.play(); };
  /** Plays one line once, slowly (the speaking panel's «listen», a test question). */
  const listen = useCallback((line: ShortLine) => {
    player.current?.setRate(SLOW); player.current?.seekTo(line.startMs); setPosition(line.startMs);
    stopAt.current = line.endMs; player.current?.play();
  }, []);
  const quiet = useCallback(() => { stopAt.current = null; player.current?.pause(); }, []);
  const startSpeaking = (i: number) => { setOpen(null); player.current?.pause(); setSpeakFrom(Math.max(0, i)); setTab('speak'); };
  const cycleRate = () => { const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; setRate(next); player.current?.setRate(next); };
  const fullscreen = () => { const el = frame.current; if (!el) return; if (document.fullscreenElement) void document.exitFullscreen(); else void el.requestFullscreen?.(); };

  // Keyboard: space — pause, ← → — the previous/next line, Esc — close the card.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.closest('input, textarea, select, [contenteditable="true"]') || (target.tagName === 'BUTTON' && e.code === 'Space'))) return;
      if (e.code === 'Space') { e.preventDefault(); toggle(); }
      else if (e.key === 'ArrowLeft') seekLine(Math.max(0, lineIndex - 1));
      else if (e.key === 'ArrowRight') seekLine(Math.min(lines.length - 1, lineIndex + 1));
      else if (e.key === 'Escape' && open) closeWord();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const saveVideo = async () => {
    if (!short) return;
    if (!isAuthenticated) { router.push('/auth/login'); return; }
    const next = !savedVideo;
    setSavedVideo(next);
    try { await videoApi.reaction(short.id, { saved: next }); } catch { setSavedVideo(!next); }
  };
  const share = async () => {
    const url = `${window.location.origin}/video/${encodeURIComponent(id)}`;
    try {
      if (navigator.share) await navigator.share({ title: short?.title, url });
      else { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 2000); }
    } catch { /* closed the share sheet */ }
  };
  const saveAll = async () => {
    if (!short || savingAll) return;
    setSavingAll(true);
    try { await videoApi.saveAll(short.id); markSaved(words.map((w) => w.word.id)); } catch { /* the buttons stay */ } finally { setSavingAll(false); }
  };

  if (failed) {
    return (
      <div className="page-container py-24 text-center">
        <h1 className="text-xl font-extrabold text-text-primary">{failed}</h1>
        <Link href="/video" className="btn-ghost mt-5 inline-flex">Videolarga qaytish</Link>
      </div>
    );
  }
  if (!short) return <div className="grid min-h-[60vh] place-items-center"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;

  const vertical = short.format === 'VERTICAL';
  const level = DIFFICULTY[short.difficulty] ?? DIFFICULTY.EASY;
  const missing = words.filter((w) => states[w.word.id]?.state !== 'SAVED').length;
  const share01 = to > from ? Math.min(1, Math.max(0, (position - from) / (to - from))) : 0;

  return (
    <div className="mx-auto flex w-full max-w-[1420px] flex-wrap items-start gap-6 px-4 pb-16 pt-5 animate-fade-in sm:px-7">
      {/* ── Left: player, title, test */}
      <div className="min-w-0 flex-[999_1_560px] space-y-4">
        <Link href="/video" className="inline-flex items-center gap-1 text-sm font-bold text-text-secondary hover:text-text-primary"><ChevronLeft className="h-4 w-4" /> Videolar</Link>

        <div ref={frame} className={cn('group relative overflow-hidden rounded-[20px] bg-[#3A3532] [&:fullscreen]:rounded-none', vertical ? 'mx-auto aspect-[9/16] max-h-[78vh]' : 'aspect-video')}>
          <YouTubePlayer ref={player} videoId={short.playback.videoId} startMs={resumeMs.current} endSec={short.playback.end}
            onTime={onTime} onDuration={setReported} onPlayingChange={setPlaying} onError={setVideoError}
            onEnded={() => { report(true); if (short.questions.length) setQuiz(true); }} />
          <button type="button" aria-label={playing ? 'Pauza' : 'Davom ettirish'} onClick={toggle} className="absolute inset-0 cursor-pointer" />
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%] bg-gradient-to-b from-transparent to-[#161514]/85" />

          {current && captions !== 'off' && !open && (
            <div className="pointer-events-none absolute inset-x-[6%] bottom-16 flex flex-col items-center gap-1.5 text-center">
              <div className="pointer-events-auto">
                <SubtitleLine line={current} positionMs={position} onWord={(w) => openWord(lineIndex, w)} size="text-[clamp(18px,2.4vw,32px)]" />
              </div>
              {romaji && current.romaji && <p className="text-sm font-bold text-[#C3D383] [text-shadow:0_1px_4px_rgba(0,0,0,.6)]">{current.romaji}</p>}
              {captions === 'both' && <p className="text-[clamp(13px,1.3vw,17px)] font-bold text-[#D7D2CB] [text-shadow:0_1px_4px_rgba(0,0,0,.6)]">{current.uz}</p>}
            </div>
          )}

          <div className="absolute inset-x-3 bottom-2 flex items-center gap-3 text-[#FAF9F6]">
            <button type="button" aria-label={playing ? 'Pauza' : 'Davom ettirish'} onClick={toggle} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
              {playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current" />}
            </button>
            <span className="text-xs font-extrabold tabular-nums">{clock((position - from) / 1000)}</span>
            <div role="slider" tabIndex={0} aria-label="Video holati" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share01 * 100)}
              onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); seek(from + ((e.clientX - r.left) / r.width) * (to - from)); }}
              onKeyDown={(e) => { if (e.key === 'ArrowRight') { e.stopPropagation(); seek(Math.min(to, position + 10_000)); } if (e.key === 'ArrowLeft') { e.stopPropagation(); seek(Math.max(from, position - 10_000)); } }}
              className="relative flex h-6 flex-1 cursor-pointer items-center">
              <div className="h-1 w-full rounded-full bg-white/30"><div className="h-1 rounded-full bg-[#9AAE47]" style={{ width: `${share01 * 100}%` }} /></div>
              {lines.slice(1).map((l) => <span key={l.idx} aria-hidden className="absolute top-[9px] h-1.5 w-0.5 bg-white/50" style={{ left: `${Math.min(1, Math.max(0, (l.startMs - from) / (to - from))) * 100}%` }} />)}
              <span aria-hidden className="absolute h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-[#9AAE47]" style={{ left: `${share01 * 100}%` }} />
            </div>
            <span className="text-xs font-extrabold tabular-nums">{clock((to - from) / 1000)}</span>
            <button type="button" onClick={() => setCaptions(NEXT_CAPTION[captions])} className="hidden h-8 rounded-full bg-[#161514]/55 px-3 text-xs font-extrabold sm:block">Subtitr: {CAPTION_LABEL[captions]}</button>
            <button type="button" onClick={cycleRate} aria-label={`Tezlik ${rate}x`} className="h-8 rounded-full bg-[#161514]/55 px-3 text-xs font-extrabold">{rate}x</button>
            <button type="button" aria-label="To‘liq ekran" onClick={fullscreen} className="grid h-8 w-8 place-items-center rounded-full hover:bg-white/10"><Maximize className="h-4 w-4" /></button>
          </div>

          {open && short && (
            <div className="absolute bottom-4 left-4 right-4 sm:right-auto">
              <WordCard shortId={short.id} open={open} state={open.word ? states[open.word.id] : undefined} signedIn={isAuthenticated}
                onSaved={(w) => markSaved([w])} onClose={closeWord} onSpeak={startSpeaking} />
            </div>
          )}
          {videoError && <div className="absolute inset-x-4 top-4 rounded-xl bg-[#161514]/90 px-4 py-3 text-sm font-bold text-[#FAF9F6]">{videoError}</div>}
        </div>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-[1_1_360px] space-y-2">
            <h1 className="text-2xl font-extrabold leading-tight text-text-primary">{short.title}</h1>
            <div className="flex flex-wrap items-center gap-2.5 text-[13px] font-semibold text-text-secondary">
              <span className={cn('rounded-lg px-2.5 py-0.5 text-xs font-extrabold', LEVEL_STYLE[short.difficulty])}>{level.label}</span>
              {[short.channelName, clock((to - from) / 1000), `${lines.length} gap`, words.length ? `${words.length} so‘z` : null].filter(Boolean).map((t) => <span key={t}>{t}</span>)}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setRomaji((r) => !r)} aria-pressed={romaji} className={cn('h-10 rounded-full border px-4 text-[13px] font-bold', romaji ? 'border-primary bg-primary/10 text-primary' : 'border-border')}>Romaji</button>
            <button type="button" onClick={() => void saveVideo()} aria-pressed={savedVideo} className={cn('flex h-10 items-center gap-1.5 rounded-full border px-4 text-[13px] font-bold', savedVideo ? 'border-primary bg-primary/10 text-primary' : 'border-border')}>
              <Bookmark className={cn('h-4 w-4', savedVideo && 'fill-current')} />{savedVideo ? 'Saqlangan' : 'Saqlash'}</button>
            <button type="button" onClick={() => void share()} className="flex h-10 items-center gap-1.5 rounded-full border border-border px-4 text-[13px] font-bold">
              <Share2 className="h-4 w-4" />{copied ? 'Havola nusxalandi' : 'Ulashish'}</button>
          </div>
        </div>

        {short.questions.length > 0 && (
          <button type="button" onClick={() => { player.current?.pause(); setQuiz(true); }} className="flex w-full items-center gap-3 rounded-[18px] border border-border p-4 text-left hover:border-primary/40">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-primary/15 text-primary"><CircleHelp className="h-5 w-5" /></span>
            <span className="flex-1">
              <span className="block text-[15px] font-extrabold">Video bo‘yicha test · {short.questions.length} savol</span>
              <span className="text-[13px] font-semibold text-text-muted">Video tugagach o‘zi ochiladi — gapni eshitib, javobni tanlaysiz</span>
            </span>
          </button>
        )}
        {!isAuthenticated && (
          <div className="rounded-[18px] bg-primary/10 p-4 text-sm font-semibold text-text-primary">
            So‘zlarni bosib tarjimasini ko‘rish, lug‘atga qo‘shish va gapni aytib ball olish uchun <Link href="/auth/login" className="font-extrabold text-primary underline">KitsuGO’ga kiring</Link>.
          </div>
        )}
      </div>

      {/* ── Right: Subtitr · So‘zlar · Gapirish */}
      <aside aria-label="Video paneli" className="flex h-[min(780px,calc(100vh-120px))] min-h-[520px] w-full flex-[1_1_340px] flex-col overflow-hidden rounded-[20px] border border-border bg-surface lg:max-w-[420px]">
        <div role="tablist" className="flex border-b border-border">
          {([['lines', 'Subtitr'], ['words', `So‘zlar · ${words.length}`], ['speak', 'Gapirish']] as [Tab, string][]).map(([value, label]) => (
            <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => { if (value === 'speak') startSpeaking(lineIndex); else setTab(value); }}
              className={cn('h-[50px] flex-1 border-b-[3px] text-sm transition-colors', tab === value ? 'border-primary font-extrabold text-primary' : 'border-transparent font-bold text-text-secondary hover:text-text-primary')}>
              {label}
            </button>
          ))}
        </div>

        {tab === 'lines' && (
          <div ref={list} className="min-h-0 flex-1 overflow-y-auto py-1">
            {lines.map((l, i) => (
              <button key={l.idx} type="button" data-line={i} onClick={() => seekLine(i)}
                className={cn('flex w-full gap-3 px-4 py-3 text-left transition-colors', i === lineIndex ? 'bg-primary/10' : 'hover:bg-surface-2/40')}>
                <span className={cn('w-10 shrink-0 pt-0.5 text-xs font-extrabold tabular-nums', i === lineIndex ? 'text-primary' : 'text-text-muted')}>{clock((l.startMs - from) / 1000)}</span>
                <span className="min-w-0 space-y-0.5">
                  <span lang="ja" className={cn('block text-base font-bold', i === lineIndex ? 'text-text-primary' : 'text-text-secondary')}>{l.jp}</span>
                  {romaji && l.romaji && <span className="block text-xs font-bold text-primary">{l.romaji}</span>}
                  <span className="block text-[13px] font-semibold text-text-muted">{l.uz}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        {tab === 'words' && (
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
            {words.length === 0 && <p className="p-6 text-center text-sm font-semibold text-text-muted">{isAuthenticated ? 'Bu videoda lug‘at so‘zlari yo‘q.' : 'So‘zlarni ko‘rish uchun kiring.'}</p>}
            {words.map((w) => {
              const saved = states[w.word.id]?.state === 'SAVED';
              return (
                <div key={w.word.id} className="flex items-center gap-3 rounded-2xl bg-surface-2/40 p-3">
                  <button type="button" onClick={() => openWord(lines.findIndex((l) => l.idx === w.lineIdx), lines.find((l) => l.idx === w.lineIdx)?.words.findIndex((x) => x.word?.id === w.word.id) ?? -1)} className="min-w-0 flex-1 text-left">
                    <span lang="ja" className="text-lg font-bold">{w.word.japaneseWord}</span>{' '}
                    {w.word.hiragana && w.word.hiragana !== w.word.japaneseWord && <span lang="ja" className="text-xs font-bold text-text-muted">{w.word.hiragana}</span>}
                    <span className="block truncate text-[13px] font-semibold text-text-secondary">{w.word.meaning}</span>
                  </button>
                  <button type="button" disabled={saved || !isAuthenticated} aria-label={saved ? 'Lug‘atlarimda bor' : 'Lug‘atlarimga qo‘shish'}
                    onClick={() => void videoApi.saveWord(short.id, w.word.id).then(() => markSaved([w.word.id])).catch(() => {})}
                    className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-full', saved ? 'bg-primary/15 text-primary' : 'bg-primary text-on-primary disabled:opacity-40')}>
                    {saved ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  </button>
                </div>
              );
            })}
            {isAuthenticated && words.length > 0 && (
              <button type="button" disabled={!missing || savingAll} onClick={() => void saveAll()}
                className="mt-2 h-12 w-full rounded-full bg-primary font-extrabold text-on-primary disabled:bg-surface-2/70 disabled:text-primary">
                {savingAll ? 'Qo‘shilmoqda…' : missing ? `Hammasini qo‘shish · ${missing}` : 'Hammasi lug‘atlarimda'}
              </button>
            )}
          </div>
        )}

        {tab === 'speak' && <SpeakPanel shortId={short.id} lines={lines} lineIndex={speakFrom} signedIn={isAuthenticated} onListen={listen} onQuiet={quiet} />}

        {tab !== 'speak' && (
          <div className="flex gap-2.5 border-t border-border p-3">
            <button type="button" disabled={!lines.length} onClick={() => startSpeaking(lineIndex)} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#9AAE47] font-extrabold text-[#202817]">
              <Mic className="h-5 w-5" /> Shu gapni ayting</button>
            <button type="button" aria-label="Gapni takrorlash" onClick={() => seekLine(Math.max(0, lineIndex))} className="grid h-12 w-12 place-items-center rounded-full bg-surface-2/60 hover:bg-surface-2"><Repeat className="h-5 w-5" /></button>
          </div>
        )}
      </aside>

      {quiz && short.questions.length > 0 && <QuizDialog questions={short.questions} lines={lines} onClose={() => setQuiz(false)} onPlayLine={listen} />}
    </div>
  );
}
