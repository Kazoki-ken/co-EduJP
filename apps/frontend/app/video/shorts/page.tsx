'use client';

/**
 * Shorts on a computer (design «Web 3»): the tall video in the middle with its
 * subtitle (click a word — the card opens in the corner), actions beside it,
 * ↑ ↓ to move between shorts, and on the right this short's words and
 * «Gapirib ko‘r».
 */

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Bookmark, Check, ChevronDown, ChevronLeft, ChevronUp, Heart, Loader2, Mic, Plus, Repeat, Share2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { videoApi, type FeedItem, type WordState } from '@/lib/videoApi';
import { activeLineIndex, DIFFICULTY, videoWords, type ShortLine } from '@/lib/videoModel';
import { YouTubePlayer, type PlayerHandle } from '@/components/video/YouTubePlayer';
import { SubtitleLine } from '@/components/video/SubtitleLine';
import { openWordAt, WordCard, type OpenWord } from '@/components/video/WordCard';
import { SpeakPanel } from '@/components/video/SpeakPanel';

type Filter = 'all' | 'easy' | 'saved';
const RATES = [1, 0.75, 0.5];

function ShortsFeed() {
  const params = useSearchParams();
  const startId = params.get('start');
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [filter, setFilter] = useState<Filter>('all');
  const [items, setItems] = useState<FeedItem[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [open, setOpen] = useState<OpenWord | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [states, setStates] = useState<Record<string, WordState>>({});
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const player = useRef<PlayerHandle>(null);
  const stopAt = useRef<number | null>(null);
  const furthest = useRef(0);
  const wasPlaying = useRef(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    let alive = true;
    setLoading(true); setError('');
    (async () => {
      try {
        const feed = await videoApi.feed({ format: 'VERTICAL', limit: 30, ...(filter === 'easy' && { difficulty: 'EASY' as const }), ...(filter === 'saved' && { saved: true }) });
        let list = feed.items;
        if (startId && filter === 'all') {
          const at = list.findIndex((x) => x.id === startId);
          if (at > 0) list = [list[at], ...list.slice(0, at), ...list.slice(at + 1)];
          else if (at < 0) list = [await videoApi.get(startId), ...list];
        }
        if (!alive) return;
        setItems(list); setIndex(0);
        setLiked(Object.fromEntries(list.map((x) => [x.id, !!x.progress?.liked])));
        setSaved(Object.fromEntries(list.map((x) => [x.id, !!x.progress?.saved])));
      } catch (e) { if (alive) setError(errorMessage(e, 'Shortlar yuklanmadi.')); }
      finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [filter, startId, isAuthenticated]);

  const short = items[index];
  const lines = useMemo(() => short?.lines ?? [], [short]);
  const words = useMemo(() => videoWords(lines), [lines]);
  const wordKey = words.map((w) => w.word.id).join(',');
  useEffect(() => {
    if (!wordKey) return;
    let alive = true;
    videoApi.wordStates(wordKey.split(',')).then((s) => { if (alive) setStates((old) => ({ ...old, ...s })); }).catch(() => {});
    return () => { alive = false; };
  }, [wordKey]);
  const markSaved = useCallback((ids: string[]) => setStates((s) => ({ ...s, ...Object.fromEntries(ids.map((w) => [w, { state: 'SAVED' as const }])) })), []);

  const lineIndex = activeLineIndex(lines, position);
  const line = lineIndex >= 0 ? lines[lineIndex] : null;
  const from = (short?.playback.start ?? 0) * 1000;

  // A new short: start clean, report the last one's progress.
  const report = useCallback(() => {
    if (short && furthest.current > 0) void videoApi.progress(short.id, furthest.current).catch(() => {});
  }, [short]);
  useEffect(() => { setPosition(from); setOpen(null); setSpeaking(false); furthest.current = 0; return () => report(); }, [short?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (delta: number) => { if (!items.length) return; setIndex((i) => Math.min(items.length - 1, Math.max(0, i + delta))); };
  const onTime = useCallback((ms: number) => {
    setPosition(ms);
    furthest.current = Math.max(furthest.current, ms - from);
    if (stopAt.current != null && ms >= stopAt.current) { stopAt.current = null; player.current?.pause(); player.current?.setRate(rate); }
  }, [from, rate]);
  const toggle = () => { if (open) { closeWord(); return; } stopAt.current = null; if (playing) player.current?.pause(); else player.current?.play(); };
  const openWord = (l: number, w: number) => { const t = openWordAt(lines, l, w); if (!t) return; wasPlaying.current = playing || !!open; player.current?.pause(); setOpen(t); };
  const closeWord = () => { setOpen(null); if (wasPlaying.current) player.current?.play(); };
  const listen = useCallback((l: ShortLine) => { player.current?.setRate(0.75); player.current?.seekTo(l.startMs); stopAt.current = l.endMs; player.current?.play(); }, []);
  const quiet = useCallback(() => { stopAt.current = null; player.current?.pause(); }, []);
  const repeatLine = () => { const l = line ?? lines[0]; if (l) { stopAt.current = null; player.current?.seekTo(l.startMs); player.current?.play(); } };
  const cycleRate = () => { const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; setRate(next); player.current?.setRate(next); };
  const react = async (kind: 'liked' | 'saved') => {
    if (!short) return;
    const map = kind === 'liked' ? liked : saved;
    const set = kind === 'liked' ? setLiked : setSaved;
    const next = !map[short.id];
    set((m) => ({ ...m, [short.id]: next }));
    try { await videoApi.reaction(short.id, { [kind]: next }); } catch { set((m) => ({ ...m, [short.id]: !next })); }
  };
  const share = async () => {
    if (!short) return;
    const url = `${window.location.origin}/video/${encodeURIComponent(short.id)}`;
    try { if (navigator.share) await navigator.share({ title: short.title, url }); else { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } } catch { /* closed */ }
  };

  // Keyboard: space — pause, ↑ ↓ — another short, S — speak, Esc — close the card.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.closest('input, textarea, select') || (t.tagName === 'BUTTON' && e.code === 'Space'))) return;
      if (e.code === 'Space') { e.preventDefault(); toggle(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); go(-1); }
      else if (e.key === 's' || e.key === 'S') setSpeaking(true);
      else if (e.key === 'Escape' && open) closeWord();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (authLoading) return <div className="grid min-h-[60vh] place-items-center"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;
  if (!isAuthenticated) return <div className="page-container py-20 text-center"><p className="font-bold text-text-secondary">Shortlarni ko‘rish uchun kiring.</p><Link href="/auth/login" className="btn-primary mt-5 inline-flex">Kirish</Link></div>;

  const level = short ? DIFFICULTY[short.difficulty] ?? DIFFICULTY.EASY : null;
  const segments = lines.map((l) => Math.max(1, l.endMs - l.startMs));
  const total = segments.reduce((a, b) => a + b, 0) || 1;

  return (
    <div className="mx-auto w-full max-w-[1300px] px-4 pb-10 pt-5 animate-fade-in sm:px-7">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link href="/video" className="inline-flex items-center gap-1 text-sm font-bold text-text-secondary hover:text-text-primary"><ChevronLeft className="h-4 w-4" /> Videolar</Link>
        <div className="flex-1" />
        <div role="radiogroup" aria-label="Lenta" className="flex gap-1.5">
          {([['all', 'Siz uchun'], ['easy', 'Oson'], ['saved', 'Saqlangan']] as [Filter, string][]).map(([v, label]) => (
            <button key={v} type="button" role="radio" aria-checked={filter === v} onClick={() => setFilter(v)}
              className={cn('h-9 rounded-full px-4 text-[13px] font-bold', filter === v ? 'bg-[rgb(var(--c-text-primary))] text-[rgb(var(--c-background))]' : 'bg-surface-2/50 hover:bg-surface-2')}>{label}</button>
          ))}
        </div>
      </div>

      {loading ? <div className="grid place-items-center py-24"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
        : error ? <p className="py-20 text-center font-bold text-text-secondary">{error}</p>
        : !short ? <p className="py-20 text-center font-bold text-text-secondary">{filter === 'saved' ? 'Saqlangan short yo‘q.' : 'Shortlar tez orada qo‘shiladi.'}</p>
        : (
          <div className="flex flex-wrap items-start justify-center gap-6">
            <div className="flex items-end gap-3.5">
              {/* The short */}
              <div className="relative aspect-[9/16] h-[min(780px,calc(100vh-150px))] min-h-[480px] max-w-[calc(100vw-120px)] overflow-hidden rounded-3xl bg-[#161514]">
                <YouTubePlayer key={short.id} ref={player} videoId={short.playback.videoId} startMs={from} endSec={short.playback.end}
                  onTime={onTime} onPlayingChange={setPlaying} onEnded={() => { report(); go(1); }} />
                <button type="button" aria-label={playing ? 'Pauza' : 'Davom ettirish'} onClick={toggle} className="absolute inset-0 cursor-pointer" />
                <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[52%] bg-gradient-to-b from-transparent via-black/50 to-black/75" />
                <div className="pointer-events-none absolute inset-x-4 bottom-4 space-y-1.5 text-[#FAF9F6]">
                  {line && !open && <div className="pointer-events-auto"><SubtitleLine line={line} positionMs={position} onWord={(w) => openWord(lineIndex, w)} size="text-[28px]" center={false} /></div>}
                  {line && !open && line.romaji && <p className="text-sm font-bold text-[#C3D383]">{line.romaji}</p>}
                  {line && !open && <p className="text-[15px] font-semibold [text-shadow:0_1px_4px_rgba(0,0,0,.6)]">{line.uz}</p>}
                  <div className="flex items-center gap-2 pt-1.5">
                    <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-[#C3D383] text-xs font-extrabold text-[#202817]">{(short.channelName ?? 'K').slice(0, 1).toUpperCase()}</span>
                    <span className="min-w-0 flex-1 truncate text-[13px] font-bold">{short.title}{short.channelName ? ` · ${short.channelName}` : ''}</span>
                    {level && <span className="rounded-lg bg-[#C3D383] px-2 py-0.5 text-xs font-extrabold text-[#202817]">{level.label}</span>}
                  </div>
                  <div aria-hidden className="flex gap-[3px] pt-1">
                    {lines.map((l, i) => {
                      const filled = Math.min(1, Math.max(0, (position - l.startMs) / Math.max(1, l.endMs - l.startMs)));
                      return <span key={l.idx} className="h-[3px] overflow-hidden rounded-full bg-white/30" style={{ flex: segments[i] / total }}><span className="block h-full bg-[#9AAE47]" style={{ width: `${filled * 100}%` }} /></span>;
                    })}
                  </div>
                </div>
                {open && (
                  <div className="absolute bottom-4 left-4 right-4">
                    <WordCard shortId={short.id} open={open} state={open.word ? states[open.word.id] : undefined} signedIn
                      onSaved={(w) => markSaved([w])} onClose={closeWord} onSpeak={() => { setOpen(null); setSpeaking(true); }} />
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-4 pb-2">
                {[
                  { label: 'Yoqdi', text: liked[short.id] ? 'Yoqdi' : 'Yoqdi', icon: <Heart className={cn('h-[22px] w-[22px]', liked[short.id] && 'fill-[#D92350] text-[#D92350]')} />, act: () => void react('liked') },
                  { label: 'Gapni takrorlash', text: 'Takror', icon: <Repeat className="h-[22px] w-[22px]" />, act: repeatLine },
                  { label: `Tezlik ${rate}x`, text: `${rate}x`, icon: <span className="text-sm font-extrabold">{rate}x</span>, act: cycleRate },
                  { label: 'Saqlash', text: saved[short.id] ? 'Saqlangan' : 'Saqlash', icon: <Bookmark className={cn('h-[22px] w-[22px]', saved[short.id] && 'fill-current text-primary')} />, act: () => void react('saved') },
                  { label: 'Ulashish', text: copied ? 'Nusxalandi' : 'Ulashish', icon: <Share2 className="h-[22px] w-[22px]" />, act: () => void share() },
                ].map((r) => (
                  <button key={r.label} type="button" aria-label={r.label} onClick={r.act} className="flex flex-col items-center gap-1 text-xs font-bold text-text-primary">
                    <span className="grid h-12 w-12 place-items-center rounded-full bg-surface-2/60 hover:bg-surface-2">{r.icon}</span>{r.text}
                  </button>
                ))}
              </div>

              <div className="ml-1 flex flex-col gap-2.5 self-center">
                <button type="button" aria-label="Oldingi short" disabled={index === 0} onClick={() => go(-1)} className="grid h-[52px] w-[52px] place-items-center rounded-full bg-surface-2/60 hover:bg-surface-2 disabled:opacity-40"><ChevronUp className="h-6 w-6" /></button>
                <button type="button" aria-label="Keyingi short" disabled={index >= items.length - 1} onClick={() => go(1)} className="grid h-[52px] w-[52px] place-items-center rounded-full bg-surface-2/60 hover:bg-surface-2 disabled:opacity-40"><ChevronDown className="h-6 w-6" /></button>
                <span className="text-center text-[11px] font-bold text-text-muted">{index + 1} / {items.length}</span>
              </div>
            </div>

            {/* This short's words, and speaking */}
            <aside aria-label="Shu shortdagi so‘zlar" className="flex max-h-[min(780px,calc(100vh-150px))] min-h-[480px] w-full max-w-[380px] flex-[0_1_360px] flex-col overflow-hidden rounded-[20px] border border-border bg-surface">
              {speaking ? (
                <>
                  <div className="flex items-center justify-between border-b border-border px-4 py-3">
                    <span className="text-sm font-extrabold">Gapirib ko‘r</span>
                    <button type="button" onClick={() => setSpeaking(false)} className="text-sm font-bold text-primary">So‘zlarga qaytish</button>
                  </div>
                  <SpeakPanel key={short.id} shortId={short.id} lines={lines} lineIndex={Math.max(0, lineIndex)} signedIn onListen={listen} onQuiet={quiet} />
                </>
              ) : (
                <>
                  <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-4">
                    <p className="text-xs font-extrabold tracking-wider text-primary">SHORT {index + 1} / {items.length} · SO‘ZLAR · {words.length}</p>
                    {words.length === 0 && <p className="text-sm font-semibold text-text-muted">Bu shortda lug‘at so‘zlari yo‘q.</p>}
                    {words.map((w) => {
                      const isSaved = states[w.word.id]?.state === 'SAVED';
                      return (
                        <div key={w.word.id} className="flex items-center gap-3 rounded-2xl bg-surface-2/40 p-3">
                          <div className="min-w-0 flex-1">
                            <span lang="ja" className="text-lg font-bold">{w.word.japaneseWord}</span>{' '}
                            {w.word.hiragana && w.word.hiragana !== w.word.japaneseWord && <span lang="ja" className="text-xs font-bold text-text-muted">{w.word.hiragana}</span>}
                            <span className="block truncate text-[13px] font-semibold text-text-secondary">{w.word.meaning}</span>
                          </div>
                          <button type="button" disabled={isSaved} aria-label={isSaved ? 'Lug‘atlarimda bor' : 'Lug‘atlarimga qo‘shish'}
                            onClick={() => void videoApi.saveWord(short.id, w.word.id).then(() => markSaved([w.word.id])).catch(() => {})}
                            className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-full', isSaved ? 'bg-primary/15 text-primary' : 'bg-primary text-on-primary')}>
                            {isSaved ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                          </button>
                        </div>
                      );
                    })}
                    <p className="rounded-2xl bg-primary/10 px-3.5 py-3 text-[13px] font-semibold leading-relaxed text-text-secondary">So‘zni videoning o‘zida ham bosish mumkin: video to‘xtaydi va karta chiqadi.</p>
                  </div>
                  <div className="space-y-2 border-t border-border p-3">
                    <button type="button" onClick={() => setSpeaking(true)} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#9AAE47] font-extrabold text-[#202817]"><Mic className="h-5 w-5" />Gapirib ko‘r</button>
                    <p className="text-center text-[11px] font-semibold text-text-muted">Probel — pauza · ↑ ↓ — boshqa short · S — gapirish</p>
                  </div>
                </>
              )}
            </aside>
          </div>
        )}
    </div>
  );
}

export default function ShortsPage() {
  return <Suspense fallback={<div className="grid min-h-[60vh] place-items-center"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>}><ShortsFeed /></Suspense>;
}
