'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { isAxiosError } from 'axios';
import {
  BookOpen, Trophy, TrendingUp,
  Bookmark, BookmarkCheck, Library, Volume2, ChevronDown, ChevronUp,
  AlertCircle, CheckCircle2, KeyRound, Loader2,
  NotebookPen,
  Award,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import api, { API_BASE_URL } from '@/lib/api';
import { cn } from '@/lib/utils';
import { SubscriptionCard } from '@/components/premium/SubscriptionCard';
import type { EarnedBadge, Word, Book, PaginatedResponse } from '@/lib/types';
import { BadgeIcon } from '@/components/ui/BadgeIcon';
import { DeleteAccountSection } from '@/components/auth/DeleteAccountSection';
import { ProfileHero } from '@/components/profile/ProfileHero';
import { useSupportTelegram } from '@/lib/siteConfig';

// ─── Types ────────────────────────────────────────────────────────────────────

interface UserBadgeEntry {
  earnedAt: string;
  badge: EarnedBadge;
}

interface ProgressData {
  totalSaved: number;
  dueTodayCount: number;
  levelBreakdown: { level: number; count: number }[];
}

type SavedTab = 'words' | 'books';

const SRS_LEVELS: Record<number, { label: string; color: string; bg: string }> = {
  1: { label: 'Boshlovchi',  color: 'text-red-400',    bg: 'bg-red-500'     },
  2: { label: 'Tanish',      color: 'text-orange-400', bg: 'bg-orange-500'  },
  3: { label: 'Mashq qilingan', color: 'text-yellow-400', bg: 'bg-yellow-500'  },
  4: { label: 'Ilg\'or',      color: 'text-emerald-400',bg: 'bg-emerald-500' },
  5: { label: 'O\'zlashtirilgan', color: 'text-violet-400', bg: 'bg-violet-500'  },
};

export default function ProfilePage() {
  const {
    user,
    entitlements,
    isLoading: authLoading,
    setPassword,
    changePassword,
  } = useAuth();
  const telegram = useSupportTelegram();
  const [badges,   setBadges]   = useState<UserBadgeEntry[]>([]);
  const [progress, setProgress] = useState<ProgressData | null>(null);
  const [loading,  setLoading]  = useState(true);

  // Saved content
  const [savedTab, setSavedTab] = useState<SavedTab>('words');
  const [savedWords, setSavedWords] = useState<Word[]>([]);
  const [savedWordsTotal, setSavedWordsTotal] = useState(0);
  const [savedBooks, setSavedBooks] = useState<(Book & { savedAt: string })[]>([]);
  const [savedBooksTotal, setSavedBooksTotal] = useState(0);
  const [savedWordsLoading, setSavedWordsLoading] = useState(false);
  const [savedBooksLoading, setSavedBooksLoading] = useState(false);
  const [expandedWordIds, setExpandedWordIds] = useState<Set<string>>(new Set());

  // Account security
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  const toggleWordExpansion = (wordId: string) => {
    setExpandedWordIds((prev) => {
      const next = new Set(prev);
      if (next.has(wordId)) {
        next.delete(wordId);
      } else {
        next.add(wordId);
      }
      return next;
    });
  };

  const handleSpeak = async (e: React.MouseEvent, text: string) => {
    e.stopPropagation();
    try {
      const url = `${API_BASE_URL}/tts?text=${encodeURIComponent(text)}&voice=ja-JP-NanamiNeural`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('TTS failed');
      const blob = await res.blob();
      const audioUrl = URL.createObjectURL(blob);
      const audio = new Audio(audioUrl);
      audio.onended = () => { URL.revokeObjectURL(audioUrl); };
      await audio.play();
    } catch (err) {
      console.error('TTS playback failed', err);
    }
  };

  const handlePasswordSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (newPassword.length < 8) {
      setPasswordError('Yangi parol kamida 8 ta belgidan iborat bo‘lishi kerak.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Yangi parollar bir-biriga mos kelmadi.');
      return;
    }
    if (user?.hasPassword && !currentPassword) {
      setPasswordError('Joriy parolni kiriting.');
      return;
    }

    setPasswordLoading(true);
    try {
      if (user?.hasPassword) {
        await changePassword(currentPassword, newPassword);
      } else {
        await setPassword(newPassword);
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess(
        user?.hasPassword
          ? 'Parol yangilandi. Boshqa qurilmalardagi sessiyalar yopildi.'
          : 'Parol muvaffaqiyatli yaratildi.',
      );
    } catch (error: unknown) {
      setPasswordError(
        isAxiosError<{ error?: string }>(error)
          ? error.response?.data?.error ?? 'Parolni yangilab bo‘lmadi.'
          : 'Parolni yangilab bo‘lmadi.',
      );
    } finally {
      setPasswordLoading(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    Promise.all([
      api.get<UserBadgeEntry[]>('/users/me/badges'),
      api.get<ProgressData>('/users/me/progress'),
    ]).then(([b, p]) => {
      setBadges(b.data);
      setProgress(p.data);
    }).catch(() => {}).finally(() => setLoading(false));
  }, [user]);

  // Fetch saved words
  const fetchSavedWords = useCallback(async () => {
    setSavedWordsLoading(true);
    try {
      const { data } = await api.get<PaginatedResponse<Word>>('/users/me/saved-words', {
        params: { limit: 10 },
      });
      setSavedWords(data.data);
      setSavedWordsTotal(data.meta.total);
    } catch {}
    setSavedWordsLoading(false);
  }, []);

  // Fetch saved books
  const fetchSavedBooks = useCallback(async () => {
    setSavedBooksLoading(true);
    try {
      const { data } = await api.get<PaginatedResponse<Book & { savedAt: string }>>('/users/me/saved-books', {
        params: { limit: 10 },
      });
      setSavedBooks(data.data);
      setSavedBooksTotal(data.meta.total);
    } catch {}
    setSavedBooksLoading(false);
  }, []);

  // Load data when tab changes
  useEffect(() => {
    if (!user) return;
    if (savedTab === 'words' && savedWords.length === 0) fetchSavedWords();
    if (savedTab === 'books' && savedBooks.length === 0) fetchSavedBooks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedTab, user]);

  if (authLoading || loading) {
    return (
      <div className="page-container py-10">
        <div className="space-y-4">
          <div className="h-10 w-48 skeleton rounded" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => <div key={i} className="h-28 skeleton rounded-xl" />)}
          </div>
          <div className="h-48 skeleton rounded-xl" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-container py-24 text-center">
        <p className="text-text-muted">{"Iltimos, profilingizni ko'rish uchun tizimga kiring."}</p>
      </div>
    );
  }

  const totalWords = progress?.levelBreakdown.reduce((s, l) => s + l.count, 0) ?? 0;
  const masteredCount = progress?.levelBreakdown.find((l) => l.level === 5)?.count ?? 0;

  return (
    <div className="page-container py-10 animate-fade-in space-y-8">
      {/* Subscription state — tier, renewal date and what today's usage looks
          like against the tier's limits. */}
      <SubscriptionCard className="mb-6" />

      {/* ── Profile Header: cover, photo, name, headline numbers ─────── */}
      <ProfileHero user={user} badgeCount={badges.length} />

      {/* ── Account Security ──────────────────────────────────────── */}
      <section className="card-glass p-6">
        <div className="mb-5 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
            <KeyRound size={19} />
          </div>
          <div>
            <h2 className="font-bold text-text-primary">
              {user.hasPassword ? 'Parolni almashtirish' : 'Parol yaratish'}
            </h2>
            <p className="mt-0.5 text-sm text-text-muted">
              {user.hasPassword
                ? 'Xavfsizlik uchun avval joriy parolingizni tasdiqlang.'
                : 'Google orqali kirishdan tashqari parol bilan kirishni ham yoqing.'}
            </p>
          </div>
        </div>

        <form onSubmit={handlePasswordSubmit} className="grid gap-4 sm:grid-cols-3">
          {user.hasPassword && (
            <label className="space-y-1.5">
              <span className="text-sm font-medium text-text-secondary">Joriy parol</span>
              <input
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
                className="input-field"
                disabled={passwordLoading}
              />
            </label>
          )}
          <label className="space-y-1.5">
            <span className="text-sm font-medium text-text-secondary">Yangi parol</span>
            <input
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
              placeholder="Kamida 8 ta belgi"
              className="input-field"
              disabled={passwordLoading}
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-sm font-medium text-text-secondary">Yangi parolni tasdiqlang</span>
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              className="input-field"
              disabled={passwordLoading}
            />
          </label>

          <div className="flex flex-col justify-end gap-2 sm:col-span-3 sm:flex-row sm:items-center sm:justify-between">
            <div aria-live="polite">
              {passwordError && (
                <p className="flex items-center gap-1.5 text-sm text-danger">
                  <AlertCircle size={15} /> {passwordError}
                </p>
              )}
              {passwordSuccess && (
                <p className="flex items-center gap-1.5 text-sm text-success">
                  <CheckCircle2 size={15} /> {passwordSuccess}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={passwordLoading}
              className="btn-primary flex items-center justify-center gap-2 px-5 py-2.5 text-sm disabled:opacity-50"
            >
              {passwordLoading && <Loader2 size={15} className="animate-spin" />}
              {user.hasPassword ? 'Parolni yangilash' : 'Parol yaratish'}
            </button>
          </div>
        </form>
      </section>

      {/* ── Saved Words / Saved Books Tabs ──────────────────────────── */}
      <section>
        <div className="flex items-center gap-4 mb-5">
          <button
            onClick={() => setSavedTab('words')}
            className={cn(
              'flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all',
              savedTab === 'words'
                ? 'bg-primary/15 text-primary border border-primary/30'
                : 'bg-surface-2 text-text-muted border border-border hover:border-primary/30 hover:text-text-secondary',
            )}
          >
            <Bookmark size={15} />
            {"Saqlangan so'zlar"}
            {savedWordsTotal > 0 && (
              <span className="bg-primary/20 text-primary text-xs px-2 py-0.5 rounded-full font-bold">
                {savedWordsTotal}
              </span>
            )}
          </button>
          <button
            onClick={() => setSavedTab('books')}
            className={cn(
              'flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all',
              savedTab === 'books'
                ? 'bg-accent/15 text-accent border border-accent/30'
                : 'bg-surface-2 text-text-muted border border-border hover:border-accent/30 hover:text-text-secondary',
            )}
          >
            <Library size={15} />
            {"Saqlangan kitoblar"}
            {savedBooksTotal > 0 && (
              <span className="bg-accent/20 text-accent text-xs px-2 py-0.5 rounded-full font-bold">
                {savedBooksTotal}
              </span>
            )}
          </button>
        </div>

        {/* Saved Words */}
        {savedTab === 'words' && (
          <div className="card-glass p-5 space-y-3">
            {savedWordsLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="h-6 w-20 skeleton rounded" />
                    <div className="h-4 w-32 skeleton rounded" />
                  </div>
                ))}
              </div>
            ) : savedWords.length === 0 ? (
              <div className="py-12 text-center">
                <NotebookPen size={32} className="mx-auto mb-3 text-text-muted" />
                <p className="text-text-muted">
                  {"Hozircha saqlangan so'zlar yo'q. Lug'atni ko'rib chiqing va so'zlarni saqlash uchun xatcho'p belgisini bosing!"}
                </p>
              </div>
            ) : (
              <>
                <div className="divide-y divide-border/50 max-h-[340px] overflow-y-auto
                                scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent pr-1">
                  {savedWords.map((w) => {
                    const isExpanded = expandedWordIds.has(w.id);
                    const canExpand = !!(w.exampleSentence || w.exampleTranslation);
                    return (
                      <div
                        key={w.id}
                        onClick={() => canExpand && toggleWordExpansion(w.id)}
                        className={cn(
                          "py-3 flex flex-col gap-2 transition-colors cursor-pointer select-none",
                          canExpand && "hover:bg-surface-2/30 px-2 -mx-2 rounded-lg"
                        )}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            {/* TTS Button */}
                            <button
                              onClick={(e) => handleSpeak(e, w.hiragana || w.japaneseWord)}
                              className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 hover:bg-primary/20
                                         flex items-center justify-center shrink-0 text-primary transition-colors"
                              title="Talaffuzni eshitish"
                            >
                              <Volume2 size={15} />
                            </button>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-baseline gap-2">
                                <span className="text-lg font-bold text-text-primary">{w.japaneseWord}</span>
                                {w.hiragana && w.hiragana !== w.japaneseWord && (
                                  <span className="text-sm text-primary/80">({w.hiragana})</span>
                                )}
                              </div>
                              <p className="text-sm text-text-secondary truncate">{w.meaning}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <BookmarkCheck size={14} className="text-accent fill-accent" />
                            {canExpand && (
                              <span className="text-text-muted">
                                {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Collapsible example sentence */}
                        {isExpanded && canExpand && (
                          <div className="ml-11 p-3 bg-surface-2/50 border-l-2 border-primary rounded-r-lg animate-slide-in">
                            {w.exampleSentence && (
                              <p className="text-sm font-medium text-text-primary leading-relaxed">
                                {w.exampleSentence}
                              </p>
                            )}
                            {w.exampleTranslation && (
                              <p className="text-xs text-text-secondary mt-1 font-medium italic">
                                {w.exampleTranslation}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {savedWordsTotal > 10 && (
                  <p className="text-xs text-text-muted text-center mt-2">
                    {"Barcha "}{savedWordsTotal}{" ta saqlangan so'zni ko'rish uchun quyidagi tugmani bosing"}
                  </p>
                )}
                <div className="mt-4 pt-2 border-t border-border/50">
                  <Link
                    href="/profile/saved?type=words"
                    className="flex items-center justify-center w-full py-3 bg-primary/10 border border-primary/25 hover:bg-primary/15
                               text-primary-hover font-bold text-sm rounded-xl transition-all active:scale-95 text-center"
                  >
                    Barcha saqlangan so‘zlar
                  </Link>
                </div>
              </>
            )}
          </div>
        )}

        {/* Saved Books */}
        {savedTab === 'books' && (
          <div className="card-glass p-5">
            {savedBooksLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-16 skeleton rounded-xl" />
                ))}
              </div>
            ) : savedBooks.length === 0 ? (
              <div className="py-12 text-center">
                <Library size={32} className="mx-auto mb-3 text-text-muted" />
                <p className="text-text-muted">
                  {"Hozircha saqlangan kitoblar yo'q. Lug'atga o'ting va sevimli kitoblaringizni xatcho'plarga qo'shing!"}
                </p>
              </div>
            ) : (
              <>
                <div className="divide-y divide-border/50 max-h-[340px] overflow-y-auto
                                scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent pr-1">
                  {savedBooks.map((b) => (
                    <a
                      key={b.id}
                      href={`/dictionary/${b.id}`}
                      className="py-3 flex items-center justify-between gap-3 hover:bg-surface-2/50
                                 rounded-lg px-2 -mx-2 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20
                                        flex items-center justify-center shrink-0">
                          <BookOpen size={18} className="text-primary" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-text-primary truncate">{b.title}</p>
                          {b.description && (
                            <p className="text-xs text-text-muted truncate">{b.description}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-text-muted shrink-0">
                        <span>{b._count.topics} {"ta mavzu"}</span>
                        <BookmarkCheck size={14} className="text-accent fill-accent" />
                      </div>
                    </a>
                  ))}
                </div>
                {savedBooksTotal > 10 && (
                  <p className="text-xs text-text-muted text-center mt-2">
                    {"Barcha "}{savedBooksTotal}{" ta saqlangan kitobni ko'rish uchun quyidagi tugmani bosing"}
                  </p>
                )}
                <div className="mt-4 pt-2 border-t border-border/50">
                  <Link
                    href="/profile/saved?type=books"
                    className="flex items-center justify-center w-full py-3 bg-accent/10 border border-accent/25 hover:bg-accent/15
                               text-accent-hover font-bold text-sm rounded-xl transition-all active:scale-95 text-center"
                  >
                    Barcha saqlangan kitoblar
                  </Link>
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* ── SRS Progress ───────────────────────────────────────────── */}
      <section>
        <h2 className="text-lg font-bold text-text-primary mb-4 flex items-center gap-2">
          <TrendingUp size={18} className="text-primary" /> {"SRS taraqqiyoti"}
        </h2>
        <div className="card-glass p-6 space-y-4">
          {/* Overview */}
          <div className="flex flex-wrap gap-4 text-sm mb-2">
            <span className="text-text-muted">
              {"Jami kuzatilmoqda: "} <span className="text-text-primary font-semibold">{totalWords}</span>
            </span>
            <span className="text-text-muted">
              {"O'zlashtirilgan: "} <span className="text-violet-400 font-semibold">{masteredCount}</span>
            </span>
            <span className="text-text-muted">
              {"Bugun takrorlanadi: "} <span className="text-accent font-semibold">{progress?.dueTodayCount ?? 0}</span>
            </span>
          </div>

          {/* Level bars */}
          {totalWords > 0 && [1, 2, 3, 4, 5].map((lvl) => {
            const entry = progress?.levelBreakdown.find((l) => l.level === lvl);
            const count = entry?.count ?? 0;
            const pct   = totalWords > 0 ? (count / totalWords) * 100 : 0;
            const meta  = SRS_LEVELS[lvl]!;

            return (
              <div key={lvl} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className={cn('font-medium', meta.color)}>
                    Lv {lvl} — {meta.label}
                  </span>
                  <span className="text-text-muted">{count} {"ta so'z"}</span>
                </div>
                <div className="h-2.5 bg-surface-2 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${pct}%`, transition: `width 0.8s ease-out ${lvl * 0.08}s` }}
                    className={cn('h-full rounded-full', meta.bg)}
                  />
                </div>
              </div>
            );
          })}

          {totalWords === 0 && (
            <p className="text-center text-text-muted py-6">
              {"Hozircha taraqqiyot yo'q. SRS darajalarini kuzatishni boshlash uchun o'yin o'ynang!"}
            </p>
          )}
        </div>
      </section>

      {/* ── Badge Showcase ──────────────────────────────────────────── */}
      <section>
        <h2 className="text-lg font-bold text-text-primary mb-4 flex items-center gap-2">
          <Trophy size={18} className="text-accent" /> {"Nishonlar ko'rgazmasi"}
          <span className="text-sm font-normal text-text-muted ml-1">({badges.length} {"ta qo'lga kiritilgan"})</span>
        </h2>

        {badges.length === 0 ? (
          <div className="card-glass p-10 text-center">
            <Award size={40} className="mx-auto mb-3 text-text-muted" />
            <p className="text-text-muted">{"Hozircha nishonlar yo'q. Ularni ochish uchun o'yin o'ynashda davom eting!"}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {badges.map(({ badge, earnedAt }, i) => (
              <div
                key={badge.id}
                className="card-glass p-5 flex flex-col items-center text-center gap-3
                           hover:border-accent/50 hover:shadow-glow-accent transition-all animate-fade-in"
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 text-accent"><BadgeIcon icon={badge.icon} size={28} /></span>
                <div>
                  <p className="font-bold text-sm text-text-primary">{badge.name}</p>
                  <p className="text-xs text-text-muted mt-0.5 leading-relaxed">{badge.description}</p>
                </div>
                <p className="text-xs text-text-muted/60 border-t border-border/50 pt-2 w-full">
                  {new Date(earnedAt).toLocaleDateString('uz-UZ')}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── Danger zone ─────────────────────────────────────────────── */}
      {/* ── Help ─────────────────────────────────────────────────────── */}
      <section className="card-glass flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-bold text-text-primary">Yordam kerakmi?</h2>
          <p className="mt-0.5 text-sm text-text-muted">Savol, taklif yoki muammo bo‘lsa, Telegram’da yozing.</p>
        </div>
        <a href={telegram.url} target="_blank" rel="noopener noreferrer" className="btn-primary shrink-0 px-5 py-2.5 text-center text-sm">
          Telegram: @{telegram.handle}
        </a>
      </section>

      <DeleteAccountSection />
    </div>
  );
}
