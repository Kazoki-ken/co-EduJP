'use client';

/**
 * Video on the website (design «Web 1»): sections, the recommendation card
 * (the admin picks it with ★; else the first video for this learner),
 * «Davom ettirish», a shelf of shorts and the long videos.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Clock, Eye, Loader2, Lock, Mic, Play } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { CATEGORIES, videoApi, wideThumb, type Banner, type Category, type FeedItem } from '@/lib/videoApi';
import { clock, DIFFICULTY, type Difficulty } from '@/lib/videoModel';

type Section = 'all' | Category;
const LEVEL_STYLE: Record<Difficulty, string> = { EASY: 'bg-[#E6EDCB] text-[#586625]', MEDIUM: 'bg-[#FBEBCB] text-[#875508]', HARD: 'bg-[#F6D7D2] text-[#A2402F]' };
const count = (n: number) => (n < 1000 ? String(n) : `${(Math.floor(n / 100) / 10).toString().replace('.', ',')}k`);
const hrefOf = (item: { id: string; format: 'VERTICAL' | 'WIDE' }) => (item.format === 'VERTICAL' ? `/video/shorts?start=${encodeURIComponent(item.id)}` : `/video/${encodeURIComponent(item.id)}`);

function Level({ difficulty }: { difficulty: Difficulty }) {
  return <span className={cn('rounded-lg px-2 py-0.5 text-xs font-extrabold', LEVEL_STYLE[difficulty])}>{(DIFFICULTY[difficulty] ?? DIFFICULTY.EASY).label}</span>;
}

/** The picture edge to edge: the 16:9 thumbnail, the usual one if that is missing. */
function Thumb({ url, className }: { url: string | null; className?: string }) {
  const [failed, setFailed] = useState(false);
  const wide = wideThumb(url);
  if (!url) return null;
  // eslint-disable-next-line @next/next/no-img-element -- YouTube thumbnails
  return <img src={failed ? url : wide ?? url} alt="" loading="lazy" onError={() => setFailed(true)} className={cn('absolute inset-0 h-full w-full object-cover', className)} />;
}

export default function VideoHomePage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [section, setSection] = useState<Section>('all');
  const [banners, setBanners] = useState<Banner[]>([]);
  const [shorts, setShorts] = useState<FeedItem[]>([]);
  const [videos, setVideos] = useState<FeedItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const run = useRef(0);

  const load = useCallback(async () => {
    const current = ++run.current;
    setLoading(true); setError('');
    const category = section === 'all' ? undefined : section;
    try {
      const [b, s, v] = await Promise.all([
        videoApi.banners().catch(() => ({ items: [] as Banner[] })),
        videoApi.feed({ format: 'VERTICAL', category, limit: 12 }),
        videoApi.feed({ format: 'WIDE', category, limit: 12 }),
      ]);
      if (current !== run.current) return;
      setBanners(b.items); setShorts(s.items); setVideos(v.items); setPage(1); setHasMore(v.hasMore);
    } catch (e) {
      if (current === run.current) setError(errorMessage(e, 'Videolar yuklanmadi.'));
    } finally {
      if (current === run.current) setLoading(false);
    }
  }, [section]);
  useEffect(() => { if (isAuthenticated) void load(); }, [load, isAuthenticated]);

  const loadMore = async () => {
    if (more || !hasMore) return;
    setMore(true);
    try {
      const next = page + 1;
      const r = await videoApi.feed({ format: 'WIDE', category: section === 'all' ? undefined : section, page: next, limit: 12 });
      setVideos((prev) => [...prev, ...r.items.filter((x) => !prev.some((p) => p.id === x.id))]);
      setPage(next); setHasMore(r.hasMore);
    } catch { /* the button stays */ } finally { setMore(false); }
  };

  if (authLoading) return <div className="grid min-h-[60vh] place-items-center"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;
  if (!isAuthenticated) {
    return (
      <div className="page-container py-20 text-center">
        <h1 className="text-3xl font-extrabold text-text-primary">Video</h1>
        <p className="mx-auto mt-3 max-w-lg font-semibold text-text-secondary">Yapon tilidagi videolar: so‘zni bosing — tarjimasi chiqadi, gapni ayting — ilova talaffuzni baholaydi.</p>
        <Link href="/auth/login" className="btn-primary mt-6 inline-flex">Kirish</Link>
      </div>
    );
  }

  // The card on top: the admin's banner, else the first unfinished video of this section.
  const banner = section === 'all' ? banners.find((b) => b.shortId) ?? banners[0] : undefined;
  const first = videos[0] ?? shorts[0];
  const hero = banner
    ? { eyebrow: banner.eyebrow?.trim() || 'SIZ UCHUN TAVSIYA', title: banner.title, image: banner.imageUrl ?? banner.short?.thumbnailUrl ?? null, difficulty: banner.short?.difficulty ?? null,
        durationSec: banner.short?.durationSec ?? 0, href: banner.shortId ? (banner.short?.format === 'VERTICAL' ? `/video/shorts?start=${banner.shortId}` : `/video/${banner.shortId}`) : '/video/shorts', speakable: !!banner.shortId }
    : first ? { eyebrow: 'SIZ UCHUN TAVSIYA', title: first.title, image: first.thumbnailUrl, difficulty: first.difficulty, durationSec: first.durationSec, href: hrefOf(first), speakable: true } : null;
  const continuing = [...videos, ...shorts].filter((v) => v.progress && !v.progress.completed && v.progress.watchedMs > 5000).slice(0, 3);
  const nothing = !loading && !shorts.length && !videos.length;

  return (
    <div className="mx-auto w-full max-w-[1180px] space-y-8 px-4 pb-16 pt-7 animate-fade-in sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-[34px] font-extrabold tracking-tight text-text-primary">Video</h1>
          <p className="text-[15px] font-medium text-text-secondary">Yapon tilidagi videolar: so‘zni bosing — tarjimasi chiqadi, gapni ayting — ilova talaffuzni baholaydi.</p>
        </div>
        <div className="flex gap-1 rounded-full border border-border bg-surface p-1">
          <span className="flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold text-text-secondary" title="Tez orada"><Lock className="h-3.5 w-3.5" />Video kurs</span>
          <span aria-current="page" className="flex h-9 items-center rounded-full bg-[#9AAE47] px-4 text-sm font-extrabold text-[#202817]">Shorts va videolar</span>
        </div>
      </div>

      <div role="radiogroup" aria-label="Bo‘limlar" className="-mt-3 flex flex-wrap gap-2.5">
        {[{ id: 'all' as Section, label: 'Hammasi' }, ...CATEGORIES.map((c) => ({ id: c.id as Section, label: c.label }))].map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={section === s.id} onClick={() => setSection(s.id)}
            className={cn('h-10 rounded-full px-4 text-sm font-bold transition-colors', section === s.id ? 'bg-[rgb(var(--c-text-primary))] text-[rgb(var(--c-background))]' : 'bg-surface-2/50 text-text-primary hover:bg-surface-2')}>
            {s.label}
          </button>
        ))}
      </div>

      {loading && nothing ? <div className="grid place-items-center py-20"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
        : error ? (
          <div className="space-y-3 py-16 text-center">
            <p className="font-bold text-text-primary">{error}</p>
            <button type="button" onClick={() => void load()} className="btn-primary">Qayta urinish</button>
          </div>
        ) : nothing ? (
          <p className="py-16 text-center font-bold text-text-secondary">{section === 'all' ? 'Videolar tez orada qo‘shiladi.' : 'Bu bo‘limda hali video yo‘q.'}</p>
        ) : (
          <>
            {hero && (
              <div className="flex flex-wrap gap-5">
                <Link href={hero.href} className="relative flex min-h-[340px] flex-[2_1_520px] overflow-hidden rounded-3xl bg-[#2D3217]">
                  <Thumb url={hero.image} />
                  <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(45,60,14,0)_30%,rgba(45,60,14,0.5)_55%,rgba(38,52,12,0.88)_100%)]" />
                  <span className="absolute left-0 top-0 rounded-br-2xl bg-[#4F6B1E] px-3.5 py-1.5 text-[11px] font-extrabold tracking-wider text-[#FAF9F6]">{hero.eyebrow.toUpperCase()}</span>
                  <div className="relative mt-auto flex w-full flex-wrap items-end gap-4 p-6">
                    <div className="min-w-0 flex-[1_1_280px] space-y-2.5 text-[#FAF9F6]">
                      <p className="line-clamp-2 text-2xl font-extrabold leading-tight [text-shadow:0_1px_6px_rgba(0,0,0,.5)]">{hero.title}</p>
                      <div className="flex items-center gap-3 text-[13px] font-bold">
                        {hero.difficulty && <span className="rounded-lg bg-[#C3D383] px-2.5 py-0.5 font-extrabold text-[#202817]">{DIFFICULTY[hero.difficulty]?.label}</span>}
                        {hero.durationSec > 0 && <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{clock(hero.durationSec)}</span>}
                      </div>
                    </div>
                    <span className="flex h-12 items-center gap-2 rounded-full bg-[#FAF9F6] px-5 text-[15px] font-extrabold text-[#161514]">
                      {hero.speakable ? <Mic className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}{hero.speakable ? 'Ko‘rish va gapirish' : 'Ko‘rish'}</span>
                  </div>
                </Link>

                <section aria-labelledby="continue" className="flex flex-[1_1_300px] flex-col gap-3.5 rounded-3xl border border-border p-5">
                  <h2 id="continue" className="text-[17px] font-extrabold text-text-primary">Davom ettirish</h2>
                  {continuing.length === 0 && <p className="text-sm font-semibold text-text-muted">Boshlagan videolaringiz shu yerda chiqadi.</p>}
                  {continuing.map((c) => {
                    const total = Math.max(1, c.durationSec * 1000);
                    return (
                      <Link key={c.id} href={hrefOf(c)} className="flex items-center gap-3">
                        <div className="relative h-[63px] w-28 shrink-0 overflow-hidden rounded-xl bg-surface-2">
                          <Thumb url={c.thumbnailUrl} />
                          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/40"><div className="h-1 bg-[#9AAE47]" style={{ width: `${Math.min(100, (c.progress!.watchedMs / total) * 100)}%` }} /></div>
                        </div>
                        <div className="min-w-0">
                          <p className="line-clamp-2 text-sm font-bold text-text-primary">{c.title}</p>
                          <p className="text-xs font-semibold text-text-muted">{clock(c.progress!.watchedMs / 1000)} / {clock(c.durationSec)}</p>
                        </div>
                      </Link>
                    );
                  })}
                  <Link href="/video/shorts" className="mt-auto flex items-center gap-2.5 rounded-2xl bg-primary/10 px-3.5 py-3 text-[13px] font-bold text-primary">
                    <Mic className="h-5 w-5" />Shorts: qisqa gaplarni ayting, ball oling</Link>
                </section>
              </div>
            )}

            {shorts.length > 0 && (
              <section aria-labelledby="shorts" className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 id="shorts" className="text-[22px] font-extrabold text-text-primary">Shorts</h2>
                  <Link href="/video/shorts" className="text-sm font-bold text-primary">Hammasini ko‘rish ›</Link>
                </div>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4">
                  {shorts.map((s) => (
                    <Link key={s.id} href={hrefOf(s)} className="group space-y-2">
                      <div className="relative aspect-[9/16] overflow-hidden rounded-2xl bg-surface-2">
                        <Thumb url={s.thumbnailUrl} className="transition-transform duration-300 group-hover:scale-105" />
                        {s.previewJp && <p lang="ja" className="absolute inset-x-2.5 bottom-9 line-clamp-2 text-base font-bold text-[#FAF9F6] [text-shadow:0_1px_4px_rgba(0,0,0,.7)]">{s.previewJp}</p>}
                        {s.durationSec > 0 && <span className="absolute bottom-2 right-2 rounded-lg bg-[#161514]/80 px-1.5 py-0.5 text-[11px] font-extrabold text-[#FAF9F6]">{clock(s.durationSec)}</span>}
                        {s.progress?.completed && <span aria-label="Ko‘rilgan" className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-[#9AAE47]"><Check className="h-3.5 w-3.5 text-[#202817]" /></span>}
                      </div>
                      <p className="line-clamp-2 text-sm font-bold text-text-primary">{s.title}</p>
                      <div className="flex items-center gap-2"><Level difficulty={s.difficulty} />{s.viewCount > 0 && <span className="flex items-center gap-1 text-xs font-semibold text-text-muted"><Eye className="h-3.5 w-3.5" />{count(s.viewCount)}</span>}</div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {videos.length > 0 && (
              <section aria-labelledby="videos" className="space-y-3.5">
                <h2 id="videos" className="text-[22px] font-extrabold text-text-primary">Videolar</h2>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-x-5 gap-y-6">
                  {videos.map((v) => (
                    <Link key={v.id} href={hrefOf(v)} className="group space-y-2.5">
                      <div className="relative aspect-video overflow-hidden rounded-[18px] bg-surface-2">
                        <Thumb url={v.thumbnailUrl} className="transition-transform duration-300 group-hover:scale-105" />
                        {v.durationSec > 0 && <span className="absolute bottom-2.5 right-2.5 rounded-lg bg-[#161514]/80 px-2 py-0.5 text-xs font-extrabold text-[#FAF9F6]">{clock(v.durationSec)}</span>}
                        {v.progress?.completed && <span aria-label="Ko‘rilgan" className="absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full bg-[#9AAE47]"><Check className="h-3.5 w-3.5 text-[#202817]" /></span>}
                      </div>
                      <div className="flex items-start gap-2.5">
                        <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-extrabold text-primary">{(v.channelName ?? 'K').slice(0, 1).toUpperCase()}</span>
                        <div className="min-w-0 space-y-1">
                          <p className="line-clamp-2 text-base font-extrabold leading-snug text-text-primary">{v.title}</p>
                          <p className="text-[13px] font-semibold text-text-muted">{[v.channelName, v.lineCount ? `${v.lineCount} gap` : null, v.wordCount ? `${v.wordCount} so‘z` : null].filter(Boolean).join(' · ')}</p>
                          <div className="flex items-center gap-2"><Level difficulty={v.difficulty} />{v.viewCount > 0 && <span className="flex items-center gap-1 text-xs font-semibold text-text-muted"><Eye className="h-3.5 w-3.5" />{count(v.viewCount)}</span>}</div>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
                {hasMore && (
                  <div className="flex justify-center">
                    <button type="button" onClick={() => void loadMore()} className="h-11 rounded-full border border-border px-7 text-sm font-extrabold text-primary">
                      {more ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Ko‘proq video'}
                    </button>
                  </div>
                )}
              </section>
            )}
          </>
        )}
    </div>
  );
}
