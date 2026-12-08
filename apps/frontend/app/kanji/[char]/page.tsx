'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowLeft, Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Loader2, Volume2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { speak } from '@/lib/speak';
import { errorMessage } from '@/lib/api';
import { kanjiApi, kanjiHref, relativeReview, type KanjiDetail, type KanjiProgress } from '@/lib/kanjiApi';
import { partStrokes } from '@/lib/kanjiStrokes';
import { KanjiWriting, type WritingTab } from '@/components/kanji/KanjiWriting';
import { KanjiPartGlyph, KanjiStrokesSvg, SrsBars } from '@/components/kanji/KanjiBits';

export default function KanjiCardPage() {
  return <Suspense fallback={null}><KanjiCard /></Suspense>;
}

const safeDecode = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

const TAB_PARAM: Record<string, WritingTab> = { '1': 'demo', '2': 'guided', '3': 'recall' };

function KanjiCard() {
  const params = useParams();
  const router = useRouter();
  const search = useSearchParams();
  const char = safeDecode(String(params.char ?? ''));
  const initialTab = TAB_PARAM[search.get('mashq') ?? ''] ?? 'demo';
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [kanji, setKanji] = useState<KanjiDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    // Wait for the sign-in check so the learner's own state comes back with the card.
    if (authLoading) return;
    let cancelled = false;
    setError(null);
    kanjiApi.detail(char)
      .then((d) => { if (!cancelled) setKanji(d); })
      .catch((err) => { if (!cancelled) setError(errorMessage(err, 'Kanji topilmadi.')); });
    return () => { cancelled = true; };
  }, [char, authLoading, isAuthenticated]);

  useEffect(() => {
    if (kanji && search.get('mashq')) document.getElementById('yozish')?.scrollIntoView({ block: 'start' });
  }, [kanji, search]);

  const onPracticed = useCallback((r: { learnedNow: boolean; progress: KanjiProgress }) => {
    setKanji((k) => k && {
      ...k,
      progress: r.progress,
      state: r.progress.learnedAt ? 'learned' : 'learning',
      srsLevel: r.progress.learnedAt ? r.progress.level : null,
    });
  }, []);

  const toggleSave = async () => {
    if (!kanji || saving) return;
    if (!isAuthenticated) { router.push('/auth/login'); return; }
    const next = !kanji.saved;
    setSaving(true);
    setSaveError(null);
    setKanji({ ...kanji, saved: next });
    try {
      const r = await kanjiApi.setSaved(kanji.char, next);
      setKanji((k) => k && { ...k, saved: r.saved });
    } catch (err) {
      setKanji((k) => k && { ...k, saved: !next });
      setSaveError(errorMessage(err, 'Saqlab bo‘lmadi.'));
    } finally {
      setSaving(false);
    }
  };

  const listen = () => {
    if (!kanji || playing) return;
    void speak(kanji.char, { onStart: () => setPlaying(true), onEnd: () => setPlaying(false) });
  };

  if (error) {
    return (
      <div className="page-container py-10">
        <div className="flex items-center gap-3 p-4 rounded-xl bg-danger/10 border border-danger/30 text-danger text-sm">
          <AlertCircle size={16} className="shrink-0" /> {error}
        </div>
        <Link href="/kanji" className="btn-ghost mt-4 inline-flex items-center gap-2 text-sm">
          <ArrowLeft size={15} /> Kanji bo‘limiga qaytish
        </Link>
      </div>
    );
  }

  if (!kanji) {
    return (
      <div className="page-container py-10">
        <div className="h-4 w-64 skeleton rounded mb-6" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
          <div className="aspect-[4/5] skeleton rounded-xl" />
          <div className="space-y-4">
            <div className="h-32 skeleton rounded-xl" />
            <div className="h-24 skeleton rounded-xl" />
            <div className="h-40 skeleton rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  const levelHref = `/kanji?level=${kanji.level}`;
  const categoryHref = `/kanji?level=${kanji.level}&category=${encodeURIComponent(kanji.category.id)}`;
  const partPaths = partStrokes(kanji.parts.map((p) => p.char), kanji.strokes.comps);
  const p = kanji.progress;

  return (
    <div className="page-container py-6 sm:py-10 animate-fade-in">
      {/* ── Breadcrumb + back ────────────────────────────────────────── */}
      <nav aria-label="Yo‘l" className="flex items-center gap-2 text-sm text-text-muted mb-4 flex-wrap">
        <Link href="/kanji" className="hover:text-primary transition-colors">Kanji</Link>
        <ChevronRight size={14} />
        <Link href={levelHref} className="hover:text-primary transition-colors">{kanji.level}</Link>
        <ChevronRight size={14} />
        <Link href={categoryHref} className="hover:text-primary transition-colors">{kanji.category.name}</Link>
        <ChevronRight size={14} />
        <span className="text-text-secondary font-kanji text-base">{kanji.char}</span>
      </nav>

      <div className="flex items-center justify-between gap-3 mb-6">
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? router.back() : router.push(categoryHref))}
          className="btn-ghost inline-flex items-center gap-2 text-sm !py-2 !px-3.5"
        >
          <ArrowLeft size={15} /> Orqaga
        </button>
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline text-xs font-semibold text-text-muted">
            {kanji.position.index} / {kanji.position.total}
          </span>
          {kanji.prev && (
            <Link href={kanjiHref(kanji.prev)} aria-label={`Oldingi kanji: ${kanji.prev}`} className="btn-ghost !px-3 !py-1.5 inline-flex items-center gap-1.5 text-xs">
              <ChevronLeft size={14} /> <span className="font-kanji text-lg text-text-primary">{kanji.prev}</span>
            </Link>
          )}
          {kanji.next && (
            <Link href={kanjiHref(kanji.next)} aria-label={`Keyingi kanji: ${kanji.next}`} className="btn-ghost !px-3 !py-1.5 inline-flex items-center gap-1.5 text-xs">
              <span className="font-kanji text-lg text-text-primary">{kanji.next}</span> <ChevronRight size={14} />
            </Link>
          )}
        </div>
      </div>

      <div className="flex flex-col-reverse lg:flex-row gap-6 lg:gap-7 items-stretch lg:items-start">
        {/* ── Left: writing ─────────────────────────────────────────── */}
        <div className="w-full lg:w-[420px] lg:shrink-0 lg:sticky lg:top-24">
          <KanjiWriting
            key={kanji.char}
            char={kanji.char}
            strokes={kanji.strokes}
            progress={p}
            initialTab={initialTab}
            isAuthenticated={isAuthenticated}
            onPracticed={onPracticed}
          />
        </div>

        {/* ── Right: the card ───────────────────────────────────────── */}
        <div className="flex-1 min-w-0 flex flex-col gap-5">
          <div className="card-glass p-5 sm:p-6 flex flex-wrap items-center gap-5 sm:gap-6">
            <div className="relative h-28 w-28 sm:h-32 sm:w-32 shrink-0 rounded-xl border border-primary/30 bg-primary/[0.07] text-text-primary">
              <KanjiStrokesSvg paths={kanji.strokes.paths} label={`${kanji.char} kanjisi`} className="absolute inset-0 h-full w-full" />
            </div>
            <div className="flex-1 min-w-[200px] flex flex-col gap-1.5">
              <h1 className="text-[28px] sm:text-[32px] leading-tight font-black tracking-tight text-text-primary">{kanji.meaning}</h1>
              <p className="text-base text-primary font-medium">({kanji.romaji})</p>
              <div className="flex flex-wrap gap-1.5 mt-1">
                <Link href={levelHref} className="badge-chip bg-primary/20 text-primary hover:bg-primary/30">{kanji.level}</Link>
                <Link href={categoryHref} className="badge-chip bg-surface-2 text-text-secondary hover:text-primary font-semibold">{kanji.category.name}</Link>
                <span className="badge-chip bg-surface-2 text-text-secondary font-semibold">{kanji.strokeCount} ta chiziq</span>
              </div>
            </div>
            <div className="flex gap-2 self-start">
              <button
                type="button"
                onClick={listen}
                aria-label="Talaffuzni eshitish"
                title="Tinglash"
                className={cn(
                  'h-10 w-10 rounded-xl border border-border flex items-center justify-center transition-colors',
                  playing ? 'bg-primary/15 text-primary' : 'text-text-muted hover:text-primary hover:bg-surface-2',
                )}
              >
                {playing ? <Loader2 size={17} className="animate-spin" /> : <Volume2 size={17} />}
              </button>
              <button
                type="button"
                onClick={toggleSave}
                disabled={saving}
                aria-pressed={kanji.saved}
                aria-label={kanji.saved ? 'Saqlanganlardan olib tashlash' : 'Shaxsiy lug‘atga saqlash'}
                title={isAuthenticated ? (kanji.saved ? 'Saqlangan' : 'Saqlash') : 'Saqlash uchun tizimga kiring'}
                className={cn(
                  'h-10 px-3 rounded-xl border flex items-center justify-center gap-1.5 text-[13px] font-bold transition-colors',
                  kanji.saved
                    ? 'border-primary bg-primary/15 text-primary'
                    : 'border-border text-text-muted hover:text-primary hover:bg-surface-2',
                  saving && 'opacity-60',
                )}
              >
                {kanji.saved ? <BookmarkCheck size={17} className="fill-current" /> : <Bookmark size={17} />}
                <span className="hidden sm:inline">{kanji.saved ? 'Saqlangan' : 'Saqlash'}</span>
              </button>
            </div>
            {saveError && <p className="basis-full text-xs text-danger">{saveError}</p>}
          </div>

          {/* Readings + learner state */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="card-glass !shadow-none p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">On’yomi</p>
              <p className="mt-1 text-xl font-bold text-text-primary break-words">{kanji.onyomi || '—'}</p>
            </div>
            <div className="card-glass !shadow-none p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">Kun’yomi</p>
              <p className="mt-1 text-xl font-bold text-text-primary break-words">{kanji.kunyomi || '—'}</p>
            </div>
            <SrsCard progress={p} isAuthenticated={isAuthenticated} />
          </div>

          {/* Parts */}
          <div className="card-glass p-5 sm:p-6 flex flex-col gap-3.5">
            <h2 className="text-xs font-extrabold uppercase tracking-widest text-text-muted">Tarkibi</h2>
            <div className="flex flex-wrap items-center gap-2.5">
              {kanji.parts.map((part, i) => {
                const strokesFor = partPaths[i];
                const target = part.target && part.target !== kanji.char ? part.target : null;
                const glyph = strokesFor
                  ? <KanjiPartGlyph paths={strokesFor.map((n) => kanji.strokes.paths[n]).filter(Boolean)} label={part.char} className="h-9 w-9 text-text-primary" />
                  : <span className="font-kanji text-[28px] leading-none font-semibold text-text-primary">{part.char}</span>;
                const body = (
                  <>
                    {glyph}
                    <span className="flex flex-col min-w-0">
                      <span className="text-[13px] font-bold text-text-primary">{part.meaning || '—'}</span>
                      {target && (
                        <span className="text-xs font-bold text-primary">
                          O‘rganish{target !== part.char && <> <span className="font-kanji">{target}</span></>} →
                        </span>
                      )}
                    </span>
                  </>
                );
                return (
                  <span key={i} className="contents">
                    {i > 0 && <span aria-hidden="true" className="text-lg font-extrabold text-text-muted">+</span>}
                    {target ? (
                      <Link href={kanjiHref(target)} title={`${target} kanjisini o‘rganish`} className="rounded-xl border border-border bg-surface px-3.5 py-2.5 flex items-center gap-2.5 hover:border-primary transition-colors">
                        {body}
                      </Link>
                    ) : (
                      <span className="rounded-xl border border-border bg-surface px-3.5 py-2.5 flex items-center gap-2.5">{body}</span>
                    )}
                  </span>
                );
              })}
              {kanji.parts.length > 0 && (
                <span aria-hidden="true" className="text-lg font-extrabold text-text-muted">{kanji.parts.length > 1 ? '=' : '→'}</span>
              )}
              <span className="rounded-xl border-[1.5px] border-primary bg-primary/10 px-3.5 py-2.5 flex items-center gap-2.5">
                <span className="font-kanji text-[28px] leading-none font-semibold text-text-primary">{kanji.char}</span>
                <span className="text-[13px] font-bold text-text-primary">{kanji.meaning}</span>
              </span>
            </div>
            {kanji.parts.length === 0 && (
              <p className="text-sm text-text-secondary max-w-prose">
                Bu kanji — <b className="text-text-primary">piktogramma</b>: u boshqa kanjilardan tuzilmagan, balki narsaning soddalashtirilgan rasmidan kelib chiqqan.
              </p>
            )}
            {kanji.note && (
              <div className="rounded-xl bg-surface-2/40 px-3.5 py-3 text-[13px] leading-relaxed text-text-secondary">
                <b className="text-text-primary">Kelib chiqishi:</b> {kanji.note}
              </div>
            )}
          </div>

          {/* Examples */}
          {kanji.examples.length > 0 && (
            <div className="card-glass p-5 sm:p-6 flex flex-col gap-3.5">
              <h2 className="text-xs font-extrabold uppercase tracking-widest text-text-muted">Misollar</h2>
              <div className="rounded-xl border border-border/70 overflow-hidden divide-y divide-border/60">
                {kanji.examples.map((ex, i) => (
                  <Link
                    key={i}
                    href={`/dictionary/words?search=${encodeURIComponent(ex.word)}`}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-surface-2/40 transition-colors group"
                  >
                    <span className="min-w-[96px] text-lg font-bold text-text-primary">
                      {Array.from(ex.word).map((ch, j) => (
                        <span key={j} className={ch === kanji.char ? 'text-primary' : undefined}>{ch}</span>
                      ))}
                    </span>
                    <span className="min-w-[150px] text-[13px] text-primary">({ex.kana}) {ex.romaji}</span>
                    <span className="flex-1 text-sm text-text-secondary">{ex.meaning}</span>
                    <ChevronRight size={15} className="text-text-muted group-hover:text-primary shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Prev / next */}
          <div className="flex justify-between gap-3">
            {kanji.prev ? (
              <Link href={kanjiHref(kanji.prev)} className="card-glass !shadow-none min-h-12 px-4 flex items-center gap-2.5 hover:border-primary transition-colors">
                <span className="text-[13px] font-bold text-text-secondary">← oldingi</span>
                <span className="font-kanji text-2xl font-semibold text-text-primary">{kanji.prev}</span>
              </Link>
            ) : <span />}
            {kanji.next ? (
              <Link href={kanjiHref(kanji.next)} className="card-glass !shadow-none min-h-12 px-4 flex items-center gap-2.5 hover:border-primary transition-colors">
                <span className="font-kanji text-2xl font-semibold text-text-primary">{kanji.next}</span>
                <span className="text-[13px] font-bold text-text-secondary">keyingi →</span>
              </Link>
            ) : (
              <Link href={categoryHref} className="card-glass !shadow-none min-h-12 px-4 flex items-center gap-2 hover:border-primary transition-colors text-[13px] font-bold text-text-secondary">
                Bo‘limga qaytish <ChevronRight size={15} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SrsCard({ progress, isAuthenticated }: { progress: KanjiProgress | null; isAuthenticated: boolean }) {
  if (!isAuthenticated) {
    return (
      <div className="card-glass !shadow-none p-4 flex flex-col gap-1.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">Takrorlash (SRS)</p>
        <p className="text-xs text-text-secondary">Progressni saqlash uchun tizimga kiring.</p>
        <Link href="/auth/login" className="text-xs font-extrabold text-primary hover:underline">Kirish →</Link>
      </div>
    );
  }
  if (progress?.learnedAt) {
    return (
      <div className="rounded-xl border-[1.5px] border-primary bg-primary/[0.08] p-4 flex flex-col gap-2">
        <p className="text-xs font-extrabold text-primary">Takrorlash · {progress.level}-daraja</p>
        <SrsBars level={progress.level} />
        <p className="text-xs text-text-secondary">Keyingisi: {relativeReview(progress.nextReviewDate)}</p>
      </div>
    );
  }
  return (
    <div className="card-glass !shadow-none p-4 flex flex-col gap-1.5">
      <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
        {progress ? 'O‘rganilmoqda' : 'Yangi kanji'}
      </p>
      <ul className="text-xs text-text-secondary space-y-0.5">
        <li className={progress?.guidedDone ? 'text-success font-semibold' : undefined}>{progress?.guidedDone ? '✓' : '○'} Andoza bilan yozish</li>
        <li className={progress?.recallDone ? 'text-success font-semibold' : undefined}>{progress?.recallDone ? '✓' : '○'} Xotiradan yozish</li>
      </ul>
      <p className="text-[11px] text-text-muted">Ikkalasi bajarilsa — SRS takrorlashga qo‘shiladi.</p>
    </div>
  );
}
