'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, ChevronRight, CornerDownLeft, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import {
  KANJI_LEVELS,
  kanjiApi,
  kanjiHref,
  type KanjiBrief,
  type KanjiCategoryDetail,
  type KanjiLevel,
  type KanjiLevelDetail,
  type KanjiSummary,
} from '@/lib/kanjiApi';
import { KanjiResultCard, KanjiTile, STATE_TILE } from '@/components/kanji/KanjiBits';

export default function KanjiHubPage() {
  return <Suspense fallback={null}><KanjiHub /></Suspense>;
}

const isLevel = (v: string | null): v is KanjiLevel => !!v && (KANJI_LEVELS as string[]).includes(v.toUpperCase());

function KanjiHub() {
  const router = useRouter();
  const params = useSearchParams();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [summary, setSummary] = useState<KanjiSummary | null>(null);
  const [levelDetail, setLevelDetail] = useState<KanjiLevelDetail | null>(null);
  const [categoryDetail, setCategoryDetail] = useState<KanjiCategoryDetail | null>(null);
  const [firstNew, setFirstNew] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<KanjiBrief[] | null>(null);
  const [searching, setSearching] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);

  const levelParam = params.get('level');
  const level: KanjiLevel = isLevel(levelParam) ? (levelParam.toUpperCase() as KanjiLevel) : (summary?.today.level ?? 'N5');
  const categoryParam = params.get('category');

  const setUrl = (next: { level?: KanjiLevel; category?: string | null }) => {
    const p = new URLSearchParams();
    p.set('level', next.level ?? level);
    const cat = next.category === undefined ? categoryParam : next.category;
    if (cat) p.set('category', cat);
    router.replace(`/kanji?${p.toString()}`, { scroll: false });
  };

  // Summary carries the learner's counts, so it waits for the sign-in check.
  useEffect(() => {
    if (authLoading) return;
    kanjiApi.summary().then(setSummary).catch(() => setError('Kanji ma’lumotlarini yuklab bo‘lmadi.'));
  }, [authLoading, isAuthenticated]);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    setLevelDetail(null);
    kanjiApi.level(level)
      .then((d) => { if (!cancelled) setLevelDetail(d); })
      .catch(() => { if (!cancelled) setError('Bo‘limlarni yuklab bo‘lmadi.'); });
    return () => { cancelled = true; };
  }, [level, authLoading, isAuthenticated]);

  // The selected category: the URL's, else the first one not finished yet.
  const categoryId = useMemo(() => {
    if (!levelDetail) return null;
    if (categoryParam && levelDetail.categories.some((c) => c.id === categoryParam)) return categoryParam;
    return (levelDetail.categories.find((c) => c.learned < c.total) ?? levelDetail.categories[0])?.id ?? null;
  }, [levelDetail, categoryParam]);

  useEffect(() => {
    if (!categoryId) return;
    let cancelled = false;
    kanjiApi.category(categoryId)
      .then((d) => { if (!cancelled) setCategoryDetail(d); })
      .catch(() => { if (!cancelled) setCategoryDetail(null); });
    return () => { cancelled = true; };
  }, [categoryId, isAuthenticated]);

  // First kanji to learn in this level, for "Yangilarini o‘rganish".
  useEffect(() => {
    if (!summary || !levelDetail) return;
    setFirstNew(null);
    if (summary.today.level === level && summary.today.newChars.length) {
      setFirstNew(summary.today.newChars[0].char);
      return;
    }
    if (isAuthenticated) {
      kanjiApi.set({ source: 'level', value: level, limit: 5 })
        .then((r) => setFirstNew((r.find((k) => k.state !== 'learned') ?? r[0])?.char ?? null))
        .catch(() => setFirstNew(levelDetail.categories[0]?.preview[0] ?? null));
    } else {
      setFirstNew(Array.from(levelDetail.categories[0]?.preview ?? '')[0] ?? null);
    }
  }, [summary, levelDetail, level, isAuthenticated]);

  // Search as you type, a moment after the last key.
  useEffect(() => {
    const q = query.trim();
    if (!q) { setResults(null); setSearching(false); return; }
    setSearching(true);
    const t = setTimeout(() => {
      kanjiApi.search(q, 30)
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 280);
    return () => clearTimeout(t);
  }, [query]);

  const levelSummary = summary?.levels.find((l) => l.level === level);
  const total = levelDetail?.total ?? levelSummary?.total ?? 0;
  const learned = levelDetail?.learned ?? levelSummary?.learned ?? 0;
  const newCount = summary && summary.today.level === level ? summary.today.newChars.length : Math.min(5, Math.max(0, total - learned));
  const due = isAuthenticated ? summary?.due ?? 0 : 0;
  const categories = levelDetail?.categories ?? [];
  const selectedCategory = categories.find((c) => c.id === categoryId);

  return (
    <div className="page-container max-sm:px-0 py-6 sm:py-10 pb-24 sm:pb-12 animate-fade-in space-y-6 sm:space-y-7">
      {/* ── Header ──────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-primary text-xs font-semibold mb-2">
            <span className="font-kanji text-sm" aria-hidden="true">漢</span> Kanji
          </div>
          <h1 className="text-[27px] sm:text-3xl font-black tracking-tight text-text-primary">Kanji o‘rganish</h1>
          <p className="mt-1.5 text-sm sm:text-[15px] text-text-secondary max-w-2xl">
            Belgilarni JLPT darajasi va mavzular bo‘yicha o‘rganing: ma’no, o‘qilish, yozish tartibi va misollar.
          </p>
        </div>
        {isAuthenticated && summary && (
          <div className="flex gap-2 shrink-0">
            <span className="stat-pill"><b className="text-text-primary">{summary.learned}</b> o‘rganildi</span>
            <Link href="/library?tab=kanji" className="stat-pill hover:border-primary/40 transition-colors">
              <b className="text-text-primary">{summary.saved}</b> saqlangan
            </Link>
          </div>
        )}
      </div>

      {/* ── Search ──────────────────────────────────────────────────── */}
      <div>
        <label className="group flex h-14 items-center gap-3 rounded-2xl border border-border bg-surface px-4 shadow-glass transition-all focus-within:border-primary focus-within:shadow-glow-sm">
          <Search size={20} className="shrink-0 text-text-muted group-focus-within:text-primary" />
          <span className="sr-only">Kanji qidirish</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Kanji, o‘qilishi (yama, やま) yoki ma’nosi (tog‘)…"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-text-primary placeholder:text-text-muted outline-none"
          />
          {query ? (
            <button type="button" onClick={() => setQuery('')} aria-label="Tozalash" className="rounded-lg p-1.5 text-text-muted hover:bg-surface-2 hover:text-text-primary">
              <X size={16} />
            </button>
          ) : (
            <kbd className="hidden sm:flex items-center gap-1 rounded-md border border-border/70 px-1.5 py-1 text-[11px] text-text-muted">
              <CornerDownLeft size={11} /> Enter
            </kbd>
          )}
        </label>

        {query.trim() && (
          <div ref={resultsRef} className="mt-4 scroll-mt-24 animate-fade-in">
            <p className="mb-3 text-sm font-medium text-text-muted">
              {searching && results === null ? 'Qidirilmoqda…' : <><b className="text-text-primary">{results?.length ?? 0}</b> ta kanji topildi</>}
            </p>
            {results && results.length > 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {results.map((k, i) => <KanjiResultCard key={k.char} kanji={k} highlight={i === 0} showState={isAuthenticated} />)}
              </div>
            ) : results && !searching ? (
              <p className="card-glass p-6 text-center text-sm text-text-muted">
                Kanji topilmadi. Kanjining o‘zini, o‘qilishini (yasu, やす) yoki o‘zbekcha ma’nosini yozing.
              </p>
            ) : null}
          </div>
        )}
      </div>

      {error && <p className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">{error}</p>}

      {/* ── Level tabs ──────────────────────────────────────────────── */}
      <div role="tablist" aria-label="JLPT darajasi" className="grid grid-cols-5 gap-1.5 rounded-2xl border border-border/60 bg-surface-2/60 p-1.5">
        {KANJI_LEVELS.map((lv) => {
          const s = summary?.levels.find((l) => l.level === lv);
          const on = lv === level;
          return (
            <button
              key={lv}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setUrl({ level: lv, category: null })}
              className={cn(
                'min-h-11 rounded-xl flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 transition-all',
                on ? 'bg-surface text-primary shadow-sm' : 'text-text-secondary hover:text-text-primary',
              )}
            >
              <span className="text-[15px] font-extrabold">{lv}</span>
              {s && (
                <span className={cn('rounded-full px-1.5 sm:px-2 py-px text-[10px] sm:text-[11px] font-bold', on ? 'bg-primary/15' : 'bg-border/60')}>
                  {s.total}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── Today's lesson ──────────────────────────────────────────── */}
      <div className="card-glass flex flex-col lg:flex-row lg:items-center gap-5 border-primary/40 bg-gradient-to-r from-primary/10 to-transparent p-5 sm:p-6 shadow-glow-sm">
        <div className="flex flex-1 items-center gap-5 min-w-0">
          <div className="shrink-0 border-r border-border pr-5 text-center">
            <p className="text-4xl font-black leading-none text-primary">{newCount + due}</p>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">kanji</p>
          </div>
          <div className="flex-1 min-w-0 space-y-1.5">
            <h2 className="text-lg font-extrabold text-text-primary">Bugungi dars · {level}</h2>
            <p className="text-sm text-text-secondary">
              {newCount > 0 ? `${newCount} ta yangi kanji` : 'Bu darajadagi hamma kanji o‘rganilgan'}
              {due > 0 && ` · ${due} ta takrorlash`}
            </p>
            <div className="flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${total ? (learned / total) * 100 : 0}%` }} />
              </div>
              <span className="shrink-0 text-xs font-extrabold text-primary">{learned} / {total}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href={firstNew ? `${kanjiHref(firstNew)}` : '#'}
            aria-disabled={!firstNew}
            className={cn('btn-primary inline-flex items-center gap-2 text-sm', !firstNew && 'pointer-events-none opacity-60')}
          >
            Yangilarini o‘rganish <ArrowRight size={15} />
          </Link>
          {due > 0 && (
            <Link href="/games/test?source=kanji&set=due&kanjiMode=meaning" className="btn-ghost bg-surface text-sm">
              Takrorlash · {due}
            </Link>
          )}
        </div>
      </div>

      {/* ── Categories + kanji of the selected one ──────────────────── */}
      <div className="flex flex-col lg:flex-row gap-5 items-stretch lg:items-start">
        <div className="card-glass p-4 sm:p-5 lg:w-[320px] lg:shrink-0">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-widest text-text-muted">Bo‘limlar</h2>
            <span className="text-xs text-text-muted">{categories.length || '—'} ta mavzu</span>
          </div>
          {!levelDetail ? (
            <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-14 skeleton rounded-xl" />)}</div>
          ) : (
            <div className="flex gap-1.5 overflow-x-auto pb-1 lg:block lg:space-y-1 lg:overflow-y-auto lg:max-h-[620px] lg:pb-0">
              {categories.map((c) => {
                const on = c.id === categoryId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setUrl({ category: c.id })}
                    className={cn(
                      'flex w-[220px] shrink-0 lg:w-full items-center gap-3 rounded-xl p-2.5 text-left transition-colors',
                      on ? 'bg-primary/[0.12]' : 'hover:bg-surface-2/60',
                    )}
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-primary/20 bg-primary/[0.07] font-kanji text-xl font-semibold text-text-primary">
                      {c.icon}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <span className="flex justify-between gap-2">
                        <span className={cn('truncate text-sm font-bold', on ? 'text-primary' : 'text-text-primary')}>{c.name}</span>
                        <span className="shrink-0 text-xs font-bold text-text-muted">{c.learned}/{c.total}</span>
                      </span>
                      <span className="h-[5px] overflow-hidden rounded-full bg-surface-2">
                        <span className="block h-full rounded-full bg-primary" style={{ width: `${c.total ? (c.learned / c.total) * 100 : 0}%` }} />
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="card-glass flex-1 min-w-0 p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h2 className="text-xs font-extrabold uppercase tracking-widest text-text-muted">
              {level} kanjilari{selectedCategory ? ` · ${selectedCategory.name}` : ''}
            </h2>
            <span className="flex flex-wrap gap-3 text-xs font-semibold text-text-secondary">
              {(['new', 'learning', 'learned'] as const).map((s) => (
                <span key={s} className="flex items-center gap-1.5">
                  <span className={cn('h-[11px] w-[11px] rounded border', STATE_TILE[s])} />
                  {s === 'new' ? 'Yangi' : s === 'learning' ? 'O‘rganilmoqda' : 'O‘rganildi'}
                </span>
              ))}
            </span>
          </div>
          {selectedCategory && (
            <Link
              href={isAuthenticated ? `/games?source=kanji&set=category&category=${encodeURIComponent(selectedCategory.id)}` : '/auth/login'}
              className="-mt-1 self-start inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
            >
              Bo‘limni o‘yinlarda mashq qilish <ChevronRight size={13} />
            </Link>
          )}
          {categoryDetail && categoryDetail.category.id === categoryId ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(78px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(86px,1fr))] gap-2.5">
              {categoryDetail.kanji.map((k) => <KanjiTile key={k.char} kanji={k} />)}
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(86px,1fr))] gap-2.5">
              {Array.from({ length: 12 }).map((_, i) => <div key={i} className="h-[86px] skeleton rounded-xl" />)}
            </div>
          )}
        </div>
      </div>

      {/* ── Modes ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            glyph: '書', title: 'Yozish mashqi', cta: 'Boshlash',
            detail: 'Chiziq tartibi bilan: namuna, andoza bilan, xotiradan.',
            href: firstNew ? `${kanjiHref(firstNew)}?mashq=2` : '/kanji',
            grad: 'from-primary to-primary-hover',
          },
          {
            glyph: '問', title: 'Kanji testi', cta: 'Boshlash',
            detail: 'O‘qilish va ma’no savollari. O‘rganilgan kanjilar natijasi SRS takrorlashga yoziladi.',
            href: isAuthenticated ? `/games/test?source=kanji&set=level&value=${level}&kanjiMode=meaning` : '/auth/login',
            grad: 'from-emerald-500 to-emerald-800',
          },
          {
            glyph: '遊', title: 'Kanji o‘yinlari', cta: 'O‘yinlarga o‘tish',
            detail: 'Flashcard, o‘qilishni va ma’noni topish, mos juftliklar.',
            href: isAuthenticated ? '/games?source=kanji' : '/auth/login',
            grad: 'from-sky-500 to-indigo-700',
          },
        ].map((m) => (
          <Link key={m.title} href={m.href} className="group card-glass p-5 flex flex-col gap-2.5 hover:border-primary/50 hover:-translate-y-0.5 transition-all">
            <span className={cn('grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br font-kanji text-xl font-semibold text-white', m.grad)}>
              {m.glyph}
            </span>
            <span className="text-[17px] font-extrabold text-text-primary group-hover:text-primary transition-colors">{m.title}</span>
            <span className="text-[13px] leading-relaxed text-text-secondary">{m.detail}</span>
            <span className="mt-auto inline-flex items-center gap-1 text-[13px] font-bold text-primary">
              {isAuthenticated || m.glyph === '書' ? m.cta : 'Tizimga kiring'} <ChevronRight size={14} />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
