'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  BookPlus,
  ChevronRight,
  FolderPlus,
  Library,
  Loader2,
  Pencil,
  Tag,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import api, { errorMessage, isQuotaError } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { VisibilityBadge, VisibilityToggle } from '@/components/library/Visibility';
import { UpgradeNotice } from '@/components/premium/UpgradeNotice';
import type {
  Book,
  LibraryBook,
  LibrarySummary,
  LibraryTopic,
  PaginatedResponse,
  Topic,
  Word,
} from '@/lib/types';
import { SectionTour } from '@/components/layout/SectionTour';
import { kanjiApi, type KanjiBrief, type KanjiSavedFilter } from '@/lib/kanjiApi';
import { KanjiTile } from '@/components/kanji/KanjiBits';
import type { SpotlightStep } from '@/components/layout/SpotlightTour';

const LIBRARY_TOUR_STEPS: SpotlightStep[] = [
  {
    selector: '[data-tour="library-summary"]',
    title: 'Shaxsiy lug‘atingiz natijalari',
    description: 'Kitob, mavzu va saqlangan so‘zlaringiz sonini shu yerda kuzatasiz.',
  },
  {
    selector: '[data-tour="library-tabs"]',
    title: 'Barcha material bir joyda',
    description: 'Mavzular, shaxsiy kitoblar, bazadan saqlangan kitoblar va so‘zlar orasida shu yerdan o‘tasiz.',
  },
  {
    selector: '[data-tour="library-add-topic"]',
    title: 'Yangi mavzu yarating',
    description: 'Masalan, Sayohat yoki Kundalik suhbat mavzusini yarating va unga so‘zlar qo‘shing.',
  },
];

type LibraryTab = 'topics' | 'books' | 'baseBooks' | 'words' | 'kanji';
type SavedBook = Book & { savedAt: string };
type SavedTopic = Topic & { savedAt: string };
type SavedWord = Word & { savedAt?: string };

export default function LibraryPage() {
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();

  const [summary, setSummary] = useState<LibrarySummary | null>(null);
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [topics, setTopics] = useState<LibraryTopic[]>([]);
  const [savedBooks, setSavedBooks] = useState<SavedBook[]>([]);
  const [savedTopics, setSavedTopics] = useState<SavedTopic[]>([]);
  const [savedWords, setSavedWords] = useState<SavedWord[]>([]);
  const [savedWordCount, setSavedWordCount] = useState(0);
  const [activeTab, setActiveTab] = useState<LibraryTab>('topics');
  const [savedKanjiCount, setSavedKanjiCount] = useState(0);

  // /library?tab=kanji (from the kanji hub's "saqlangan" pill) opens that tab.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('tab') === 'kanji') setActiveTab('kanji');
  }, []);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showBookForm, setShowBookForm] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [s, b, t, allSavedBooks, allSavedTopics, words] = await Promise.all([
        api.get<LibrarySummary>('/library/summary'),
        api.get<{ data: LibraryBook[] }>('/library/books'),
        api.get<{ data: LibraryTopic[] }>('/library/topics'),
        api.get<PaginatedResponse<SavedBook>>('/users/me/saved-books', {
          params: { page: 1, limit: 500 },
        }),
        api.get<PaginatedResponse<SavedTopic>>('/users/me/saved-topics', {
          params: { page: 1, limit: 500 },
        }),
        api.get<PaginatedResponse<SavedWord>>('/users/me/saved-words', {
          params: { page: 1, limit: 24 },
        }),
      ]);
      setSummary(s.data);
      setBooks(b.data.data);
      setTopics(t.data.data);
      setSavedBooks(allSavedBooks.data.data);
      setSavedTopics(allSavedTopics.data.data);
      setSavedWords(words.data.data);
      setSavedWordCount(words.data.meta.total);
      // Kanji are a separate catalog; a failure there must not hide the rest.
      kanjiApi.saved('all').then((k) => setSavedKanjiCount(k.counts.all)).catch(() => {});
    } catch {
      setError("Lug'atingizni yuklashda xatolik yuz berdi.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) load();
    else if (!authLoading) setIsLoading(false);
  }, [isAuthenticated, authLoading, load]);

  if (authLoading || isLoading) {
    return (
      <div className="page-container py-16 flex justify-center">
        <Loader2 size={28} className="animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="page-container py-24 text-center">
        <Library size={44} className="mx-auto mb-4 text-text-muted" />
        <h1 className="text-2xl font-bold text-text-primary mb-2">Mening lug‘atim</h1>
        <p className="text-text-muted mb-6">
          {"O'z mavzu va kitoblaringizni yaratish uchun tizimga kiring."}
        </p>
        <Link href="/auth/login" className="btn-primary inline-block">Kirish</Link>
      </div>
    );
  }

  const externalSavedTopics = savedTopics.filter((topic) => topic.authorId !== user?.id);
  const communitySavedBooks = savedBooks.filter((book) => Boolean(book.authorId) && book.authorId !== user?.id);
  const baseSavedBooks = savedBooks.filter((book) => !book.authorId);

  return (
    <div className="page-container max-sm:px-0 py-5 sm:py-10 pb-24 sm:pb-10 animate-fade-in">
      <SectionTour tourKey="library" steps={LIBRARY_TOUR_STEPS} />
      {/* ── Header ──────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 text-text-primary text-base sm:text-primary sm:text-sm font-extrabold sm:font-semibold mb-3">
        <Library size={17} className="text-primary" />
        <span className="sm:hidden">Lug‘atlarim</span>
        <span className="hidden sm:inline">Shaxsiy lug‘atim</span>
      </div>
      <h1 className="text-[27px] sm:text-3xl leading-[1.03] sm:leading-tight font-extrabold text-text-primary tracking-tight">
        <span className="sm:hidden">Saqlanganlaringiz<br />bir joyda.</span>
        <span className="hidden sm:inline">Mening lug‘atim</span>
      </h1>
      <p className="text-[13px] sm:text-base text-text-secondary mt-2 max-w-2xl font-medium">
        <span className="sm:hidden">Shaxsiy mavzu, kitob va so‘zlarni boshqaring.</span>
        <span className="hidden sm:inline">Shaxsiy to‘plamlaringiz va ilovadan saqlagan materiallaringizni bir joyda boshqaring.</span>
      </p>

      {/* ── Summary ─────────────────────────────────────────────────── */}
      {summary && (
        <div data-tour="library-summary" className="hidden sm:grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mt-6">
          <StatTile label="Mavzular" value={summary.topicCount + externalSavedTopics.length} />
          <StatTile label="Kitoblar" value={summary.bookCount + communitySavedBooks.length} />
          <StatTile label="Baza kitoblari" value={baseSavedBooks.length} />
          <StatTile label="Saqlangan so‘zlar" value={savedWordCount} accent />
          <button type="button" onClick={() => setActiveTab('kanji')} className="text-left">
            <StatTile label="Saqlangan kanji" value={savedKanjiCount} accent highlight />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-danger/10 border border-danger/30
                        text-danger text-sm mt-6">
          <AlertCircle size={16} className="shrink-0" />
          {error}
        </div>
      )}

      <div
        data-tour="library-tabs"
        role="tablist"
        aria-label="Lug‘at bo‘limlari"
        className="mt-5 sm:mt-8 grid grid-cols-2 sm:flex gap-2 overflow-x-auto snap-x snap-mandatory rounded-2xl max-sm:rounded-none border border-border max-sm:border-0 bg-surface-2/60 max-sm:bg-transparent p-2 max-sm:p-0"
      >
        <LibraryTabButton
          active={activeTab === 'topics'}
          icon={<Tag size={17} />}
          label="Mavzular"
          count={topics.length + externalSavedTopics.length}
          onClick={() => setActiveTab('topics')}
        />
        <LibraryTabButton
          active={activeTab === 'books'}
          icon={<BookOpen size={17} />}
          label="Kitoblar"
          count={books.length + communitySavedBooks.length}
          onClick={() => setActiveTab('books')}
        />
        <LibraryTabButton
          active={activeTab === 'baseBooks'}
          icon={<Library size={17} />}
          label="Baza kitoblari"
          count={baseSavedBooks.length}
          onClick={() => setActiveTab('baseBooks')}
        />
        <LibraryTabButton
          active={activeTab === 'words'}
          icon={<Bookmark size={17} />}
          label="So‘zlar"
          count={savedWordCount}
          onClick={() => setActiveTab('words')}
        />
        <LibraryTabButton
          active={activeTab === 'kanji'}
          icon={<span aria-hidden="true" className="font-kanji text-[17px] leading-none">漢</span>}
          label="Kanjilar"
          count={savedKanjiCount}
          onClick={() => setActiveTab('kanji')}
        />
      </div>

      {/* ── Personal topics ─────────────────────────────────────────── */}
      {activeTab === 'topics' && (
      <section className="mt-5 sm:mt-6" role="tabpanel">
        <div className="flex items-center justify-between gap-4 sm:border-b sm:border-border/60 sm:pb-3 mb-3 sm:mb-5">
          <div>
            <h2 className="text-lg font-bold text-text-primary">Mavzularim</h2>
            <p className="hidden sm:block text-xs text-text-muted mt-0.5">So‘zlarni dars yoki maqsad bo‘yicha guruhlang.</p>
          </div>
          <Link
            data-tour="library-add-topic"
            href="/library/topics/new"
            className="flex items-center gap-2 text-sm py-2 font-bold text-primary sm:btn-ghost"
          >
            <FolderPlus size={14} className="hidden sm:block" /> Mavzu qo‘shish
          </Link>
        </div>

        {topics.length === 0 ? (
          <EmptyHint text="Hali mavzu yaratmagansiz. Mavzu ichiga o‘zingiz o‘rganmoqchi bo‘lgan so‘zlarni qo‘shasiz." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
            {topics.map((topic) => (
              <TopicRow key={topic.id} topic={topic} books={books} onChanged={load} />
            ))}
          </div>
        )}

        {externalSavedTopics.length > 0 && (
          <div className="mt-7 sm:mt-9">
            <div className="mb-3 flex items-center gap-2 sm:mb-4">
              <BookmarkCheck size={17} className="text-primary" />
              <h3 className="text-base font-extrabold text-text-primary">Saqlangan mavzular</h3>
              <span className="ml-auto text-xs font-bold text-text-muted">{externalSavedTopics.length} ta</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
              {externalSavedTopics.map((topic) => <SavedTopicRow key={topic.id} topic={topic} />)}
            </div>
          </div>
        )}
      </section>
      )}

      {/* ── Personal books ──────────────────────────────────────────── */}
      {activeTab === 'books' && (
      <section className="mt-5 sm:mt-6" role="tabpanel">
        <div className="flex items-center justify-between gap-4 border-b border-border/60 pb-3 mb-5">
          <div>
            <h2 className="text-lg font-bold text-text-primary">Kitoblarim</h2>
            <p className="text-xs text-text-muted mt-0.5">Bir nechta mavzuni bitta kitob ichida tartiblang.</p>
          </div>
          <button
            data-tour="library-add-book"
            onClick={() => setShowBookForm((v) => !v)}
            className="btn-ghost flex items-center gap-2 text-sm py-2"
          >
            {showBookForm ? <X size={14} /> : <BookPlus size={14} />}
            {showBookForm ? 'Bekor qilish' : 'Kitob qo‘shish'}
          </button>
        </div>

        {showBookForm && (
          <BookForm
            onCancel={() => setShowBookForm(false)}
            onCreated={() => { setShowBookForm(false); load(); }}
          />
        )}

        {books.length === 0 ? (
          <EmptyHint text="Hali kitob yaratmagansiz. Kitob — mavzularni guruhlash uchun qulay papka." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {books.map((book) => (
              <BookRow key={book.id} book={book} onChanged={load} />
            ))}
          </div>
        )}

        {communitySavedBooks.length > 0 && (
          <div className="mt-7 sm:mt-9">
            <div className="mb-3 flex items-center gap-2 sm:mb-4">
              <BookmarkCheck size={17} className="text-primary" />
              <h3 className="text-base font-extrabold text-text-primary">Saqlangan kitoblar</h3>
              <span className="ml-auto text-xs font-bold text-text-muted">{communitySavedBooks.length} ta</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
              {communitySavedBooks.map((book) => <SavedBookRow key={book.id} book={book} />)}
            </div>
          </div>
        )}
      </section>
      )}

      {/* ── Saved official books ────────────────────────────────────── */}
      {activeTab === 'baseBooks' && (
        <section className="mt-5 sm:mt-6" role="tabpanel">
          <SectionHeading
            title="Bazadan saqlangan kitoblar"
            description="Lug‘at bo‘limidan saqlagan tayyor kitoblaringiz."
          />
          {baseSavedBooks.length === 0 ? (
            <LibraryEmptyState
              icon={<Library size={24} />}
              title="Hali baza kitobi saqlanmagan"
              description="Lug‘atdagi kerakli kitobni ochib, saqlash tugmasini bosing."
              href="/dictionary"
              action="Kitoblarni ko‘rish"
            />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {baseSavedBooks.map((book) => (
                  <Link
                    key={book.id}
                    href={`/dictionary/${book.id}`}
                    className="card-glass group p-5 flex items-start gap-4 hover:border-primary/45 hover:-translate-y-0.5 transition-all"
                  >
                    <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <BookOpen size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-text-primary truncate group-hover:text-primary transition-colors">
                        {book.title}
                      </h3>
                      <p className="text-xs text-text-muted mt-1 line-clamp-2">
                        {book.description || 'Tayyor o‘quv kitobi'}
                      </p>
                      <p className="text-xs font-semibold text-primary mt-3">{book._count.topics} ta mavzu</p>
                    </div>
                    <ChevronRight size={17} className="text-text-muted group-hover:text-primary shrink-0" />
                  </Link>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {/* ── Saved words ─────────────────────────────────────────────── */}
      {activeTab === 'words' && (
        <section className="mt-5 sm:mt-6" role="tabpanel">
          <SectionHeading
            title="Saqlangan so‘zlar"
            description="Ilovaning barcha bo‘limlarida saqlagan so‘zlaringiz shu yerda ko‘rinadi."
          />
          {savedWords.length === 0 ? (
            <LibraryEmptyState
              icon={<Bookmark size={24} />}
              title="Hali so‘z saqlanmagan"
              description="Lug‘atdan kerakli so‘zni topib, xatcho‘p belgisini bosing."
              href="/dictionary/words"
              action="So‘zlarni ko‘rish"
            />
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {savedWords.map((word) => (
                  <Link
                    key={word.id}
                    href={`/dictionary/words/${word.id}`}
                    className="card-glass group p-4 flex items-center gap-4 hover:border-primary/45 transition-colors"
                  >
                    <div className="w-11 h-11 rounded-xl bg-accent/10 text-accent flex items-center justify-center shrink-0">
                      <Bookmark size={18} className="fill-current" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2 min-w-0">
                        <h3 className="font-extrabold text-lg text-text-primary truncate group-hover:text-primary transition-colors">
                          {word.japaneseWord}
                        </h3>
                        {word.hiragana && word.hiragana !== word.japaneseWord && (
                          <span className="text-xs text-text-muted truncate">{word.hiragana}</span>
                        )}
                      </div>
                      <p className="text-sm text-text-secondary truncate">{word.meaning}</p>
                    </div>
                    <ChevronRight size={17} className="text-text-muted group-hover:text-primary shrink-0" />
                  </Link>
                ))}
              </div>
              {savedWordCount > savedWords.length && (
                <Link href="/profile/saved?type=words&page=1" className="btn-ghost inline-flex mt-5 text-sm">
                  Barcha {savedWordCount} ta so‘zni ko‘rish
                </Link>
              )}
            </>
          )}
        </section>
      )}

      {activeTab === 'kanji' && <SavedKanjiPanel onCount={setSavedKanjiCount} />}

      {user && summary && summary.publicTopics > 0 && (
        <p className="text-sm text-text-muted mt-10 text-center">
          {"Ochiq mavzularingiz "}
          <Link
            href={`/dictionary/users/${user.username}`}
            className="text-primary hover:underline font-medium"
          >
            {"sizning profilingizda"}
          </Link>
          {" ko'rinadi."}
        </p>
      )}
    </div>
  );
}

// ─── Pieces ───────────────────────────────────────────────────────────────────

const KANJI_FILTERS: { id: KanjiSavedFilter; label: string }[] = [
  { id: 'all', label: 'Hammasi' },
  { id: 'due', label: 'Takrorlash vaqti' },
  { id: 'new', label: 'Yangi' },
];

/** "Kanjilarim": kanji saved with the card's bookmark, each with its SRS level. */
function SavedKanjiPanel({ onCount }: { onCount: (n: number) => void }) {
  const [filter, setFilter] = useState<KanjiSavedFilter>('all');
  const [items, setItems] = useState<KanjiBrief[] | null>(null);
  const [counts, setCounts] = useState<Record<KanjiSavedFilter, number> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setItems(null);
    setError(null);
    kanjiApi.saved(filter)
      .then((r) => {
        if (cancelled) return;
        setItems(r.results);
        setCounts(r.counts);
        onCount(r.counts.all);
      })
      .catch((err) => { if (!cancelled) setError(errorMessage(err, 'Kanjilarni yuklab bo‘lmadi.')); });
    return () => { cancelled = true; };
  }, [filter, onCount]);

  const practiceHref = `/games?source=kanji&set=${filter === 'due' ? 'due' : 'saved'}`;

  return (
    <section className="mt-5 sm:mt-6" role="tabpanel">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border/60 pb-3 mb-5">
        <div>
          <h2 className="text-lg font-bold text-text-primary">Kanjilarim</h2>
          <p className="text-xs text-text-muted mt-0.5">Kanji kartasidagi xatcho‘p bilan saqlanganlar. Har birida SRS darajasi.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {KANJI_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                'rounded-lg border px-3.5 py-2 text-[13px] font-semibold transition-colors',
                filter === f.id ? 'border-primary bg-primary/15 text-primary' : 'border-border bg-surface text-text-secondary hover:text-text-primary',
              )}
            >
              {f.label}{counts ? ` · ${counts[f.id]}` : ''}
            </button>
          ))}
          {(counts?.all ?? 0) > 0 && (
            <Link href={practiceHref} className="btn-primary !px-4 !py-2 text-[13px] inline-flex items-center gap-1">
              Mashq qilish <ChevronRight size={14} />
            </Link>
          )}
        </div>
      </div>

      {error ? (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-danger/10 border border-danger/30 text-danger text-sm">
          <AlertCircle size={16} className="shrink-0" /> {error}
        </div>
      ) : items === null ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-3">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-[128px] skeleton rounded-2xl" />)}
        </div>
      ) : items.length === 0 ? (
        filter === 'all' ? (
          <LibraryEmptyState
            icon={<span className="font-kanji text-2xl leading-none">漢</span>}
            title="Hali kanji saqlanmagan"
            description="Kanji kartasini ochib, xatcho‘p tugmasini bosing — u shu yerda SRS darajasi bilan ko‘rinadi."
            href="/kanji"
            action="Kanjilarni ko‘rish"
          />
        ) : (
          <EmptyHint text={filter === 'due' ? 'Hozircha takrorlash vaqti kelgan kanji yo‘q.' : 'Saqlangan kanjilarning hammasi o‘rganilgan.'} />
        )
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-3">
          {items.map((k) => (
            <KanjiTile
              key={k.char}
              kanji={k}
              size="lg"
              showSrs
              className={cn(
                k.srsLevel === 5 ? 'bg-primary/20 border-primary/60' : k.due ? 'bg-surface border-primary border-[1.5px]' : 'bg-surface border-border',
              )}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function SavedTopicRow({ topic }: { topic: SavedTopic }) {
  return (
    <div className="rounded-2xl border border-border bg-surface px-4 py-3 transition-colors hover:border-primary/35">
      <Link href={`/dictionary/topics/${topic.id}`} className="group flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <BookmarkCheck size={19} />
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block truncate text-sm font-extrabold text-text-primary group-hover:text-primary">
            {topic.name}
          </strong>
          <small className="mt-1 block text-[11px] font-medium text-text-muted">
            {topic._count.wordTopics} ta so‘z
          </small>
        </span>
        <ChevronRight size={18} className="shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
      </Link>
      <SavedAuthor author={topic.author} />
    </div>
  );
}

function SavedBookRow({ book }: { book: SavedBook }) {
  return (
    <div className="rounded-2xl border border-border bg-surface px-4 py-3 transition-colors hover:border-primary/35">
      <Link href={`/dictionary/${book.id}`} className="group flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <BookOpen size={19} />
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block truncate text-sm font-extrabold text-text-primary group-hover:text-primary">
            {book.title}
          </strong>
          <small className="mt-1 block text-[11px] font-medium text-text-muted">
            {book._count.topics} ta mavzu
          </small>
        </span>
        <ChevronRight size={18} className="shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
      </Link>
      <SavedAuthor author={book.author} />
    </div>
  );
}

function SavedAuthor({ author }: { author?: { id: string; username: string } | null }) {
  if (!author) {
    return <p className="mt-2 pl-14 text-[10px] font-semibold text-text-muted">Baza materiali</p>;
  }

  return (
    <Link
      href={`/dictionary/users/${encodeURIComponent(author.username)}`}
      className="mt-2 inline-flex items-center gap-1.5 pl-14 text-[10px] font-semibold text-text-muted hover:text-primary"
    >
      <UserRound size={11} /> {author.username}
    </Link>
  );
}

function StatTile({ label, value, accent, highlight }: { label: string; value: number; accent?: boolean; highlight?: boolean }) {
  return (
    <div className={cn('card-glass p-4 text-center h-full', highlight && 'border-primary/60 bg-primary/[0.07] hover:border-primary transition-colors')}>
      <p className={cn('text-2xl font-extrabold', accent ? 'text-accent' : 'text-text-primary')}>
        {value}
      </p>
      <p className="text-xs text-text-muted mt-1 font-medium">{label}</p>
    </div>
  );
}

function LibraryTabButton({
  active,
  icon,
  label,
  count,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        'min-h-14 min-w-0 sm:min-h-12 sm:min-w-[155px] lg:min-w-0 lg:flex-1 shrink-0 snap-start rounded-xl px-3 py-2 flex items-center justify-start sm:justify-center gap-2 text-sm font-bold transition-all',
        active
          ? 'bg-surface text-primary shadow-sm border border-primary/25'
          : 'text-text-secondary hover:text-text-primary hover:bg-surface/70 border border-transparent max-sm:border-border max-sm:bg-surface',
      )}
    >
      <span className="shrink-0">{icon}</span>
      <span className="min-w-0 flex-1 text-left sm:hidden">
        <strong className={cn('block text-sm leading-none', active ? 'text-primary' : 'text-text-primary')}>
          {count}
        </strong>
        <small className="mt-1 block truncate text-[11px] font-medium text-text-muted">{label}</small>
      </span>
      <span className="hidden sm:inline">{label}</span>
      <span className={cn(
        'hidden sm:inline-flex',
        'min-w-6 h-6 px-1.5 rounded-full items-center justify-center text-[11px]',
        active ? 'bg-primary/10 text-primary' : 'bg-surface-3 text-text-muted',
      )}>
        {count}
      </span>
    </button>
  );
}

function SectionHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="border-b border-border/60 pb-3 mb-5">
      <h2 className="text-lg font-bold text-text-primary">{title}</h2>
      <p className="text-xs text-text-muted mt-0.5">{description}</p>
    </div>
  );
}

function LibraryEmptyState({
  icon,
  title,
  description,
  href,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  href: string;
  action: string;
}) {
  return (
    <div className="card-glass px-6 py-10 text-center flex flex-col items-center">
      <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="font-bold text-text-primary">{title}</h3>
      <p className="text-sm text-text-muted mt-1 max-w-md">{description}</p>
      <Link href={href} className="btn-primary mt-5 text-sm inline-flex items-center gap-2">
        {action} <ChevronRight size={15} />
      </Link>
    </div>
  );
}

function EmptyHint({ text }: { text: string }) {
  return (
    <div className="card-glass p-8 text-center text-text-muted text-sm">{text}</div>
  );
}

function BookForm({ onCancel, onCreated }: { onCancel: () => void; onCreated: () => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [quota, setQuota] = useState(false);

  const submit = async () => {
    if (!title.trim() || saving) return;
    setSaving(true);
    setErr(null);
    try {
      await api.post('/library/books', { title: title.trim(), description: description.trim() || null, isPublic });
      onCreated();
    } catch (e: unknown) {
      setQuota(isQuotaError(e));
      setErr(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card-glass p-5 mb-5 space-y-3">
      <input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
        placeholder="Kitob nomi"
        className="input-field"
      />
      <input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
        placeholder="Qisqacha tavsif (ixtiyoriy)"
        className="input-field"
      />
      <VisibilityToggle isPublic={isPublic} onChange={setIsPublic} />
      {err && (quota ? <UpgradeNotice message={err} /> : <p className="text-danger text-sm">{err}</p>)}
      <div className="flex gap-2">
        <button onClick={submit} disabled={!title.trim() || saving} className="btn-primary text-sm disabled:opacity-50">
          {saving ? <Loader2 size={14} className="animate-spin" /> : 'Yaratish'}
        </button>
        <button onClick={onCancel} className="btn-ghost text-sm">Bekor qilish</button>
      </div>
    </div>
  );
}

function BookRow({ book, onChanged }: { book: LibraryBook; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const toggleVisibility = async () => {
    setBusy(true);
    try {
      await api.patch(`/library/books/${book.id}`, { isPublic: !book.isPublic });
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/library/books/${book.id}`);
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card-glass p-4 flex flex-col">
      {/* The whole heading is the way in — a book with no way to open it was
          the main thing missing from this screen. */}
      <div className="flex items-start gap-3">
        <Link href={`/library/books/${book.id}`} className="group flex items-start gap-2 flex-1 min-w-0">
          <BookOpen size={15} className="text-primary shrink-0 mt-1" />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-text-primary truncate group-hover:text-primary transition-colors">
              {book.title}
            </p>
            {book.description && (
              <p className="text-sm text-text-muted mt-0.5 line-clamp-2">{book.description}</p>
            )}
            <p className="text-xs text-text-muted mt-2">{book._count.topics} ta mavzu</p>
          </div>
          <ChevronRight
            size={16}
            className="text-text-muted group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5"
          />
        </Link>
        <VisibilityBadge isPublic={book.isPublic} busy={busy} onToggle={toggleVisibility} />
      </div>

      {book.isPublic && book._count.topics === 0 && (
        <p className="text-xs text-accent mt-2">
          {"Mavzu qo'shmaguningizcha kitob bo'sh ko'rinadi"}
        </p>
      )}

      <div className="flex items-center gap-3 mt-3 pt-3 border-t border-border/40">
        <Link
          href={`/library/books/${book.id}`}
          className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
        >
          <FolderPlus size={13} /> Mavzularni boshqarish
        </Link>

        {confirmDelete ? (
          <>
            <button onClick={remove} disabled={busy} className="text-xs font-semibold text-danger hover:underline ml-auto">
              Tasdiqlash
            </button>
            <button onClick={() => setConfirmDelete(false)} className="text-xs text-text-muted hover:text-text-primary">
              Bekor
            </button>
          </>
        ) : (
          <button
            onClick={() => setConfirmDelete(true)}
            className="flex items-center gap-1.5 text-xs text-text-muted hover:text-danger transition-colors ml-auto"
          >
            <Trash2 size={13} /> O&rsquo;chirish
          </button>
        )}
      </div>
    </div>
  );
}

function TopicRow({
  topic, books, onChanged,
}: {
  topic: LibraryTopic;
  books: LibraryBook[];
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);

  const toggleVisibility = async () => {
    setBusy(true);
    try {
      await api.patch(`/library/topics/${topic.id}`, { isPublic: !topic.isPublic });
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/library/topics/${topic.id}`);
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    return (
      <TopicEditForm
        topic={topic}
        books={books}
        onCancel={() => setEditing(false)}
        onSaved={() => { setEditing(false); onChanged(); }}
      />
    );
  }

  return (
    <>
      <Link
        href={`/library/topics/${topic.id}`}
        className="sm:hidden flex min-h-[76px] items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 transition-colors active:bg-surface-2"
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <FolderPlus size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block truncate text-sm font-extrabold text-text-primary">{topic.name}</strong>
          <small className="mt-1 block text-[11px] font-medium text-text-muted">
            {topic._count.wordTopics} ta so‘z
          </small>
        </span>
        <ChevronRight size={19} className="shrink-0 text-primary" />
      </Link>

      <div className="hidden sm:flex card-glass p-4 flex-col">
      <div className="flex items-start gap-3">
        <Link href={`/library/topics/${topic.id}`} className="group flex items-start gap-2 flex-1 min-w-0">
          <Tag size={14} className="text-primary shrink-0 mt-1" />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-text-primary truncate group-hover:text-primary transition-colors">
              {topic.name}
            </p>
            {topic.book ? (
              <p className="text-xs text-text-muted mt-1 truncate flex items-center gap-1">
                <BookOpen size={11} /> {topic.book.title}
              </p>
            ) : (
              <p className="text-xs text-text-muted/70 mt-1">Kitobsiz</p>
            )}
            <p className="text-xs text-text-muted mt-2">{topic._count.wordTopics} ta so&rsquo;z</p>
          </div>
          <ChevronRight
            size={16}
            className="text-text-muted group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5"
          />
        </Link>
        <VisibilityBadge isPublic={topic.isPublic} busy={busy} onToggle={toggleVisibility} />
      </div>

      {/* An empty public topic is hidden from the profile until it has words,
          so say so rather than leaving the author wondering. */}
      {topic.isPublic && topic._count.wordTopics === 0 && (
        <p className="text-xs text-accent mt-2">
          {"So'z qo'shmaguningizcha profilingizda ko'rinmaydi"}
        </p>
      )}

      <div className="flex items-center gap-3 mt-3 pt-3 border-t border-border/40">
        <Link
          href={`/library/topics/${topic.id}`}
          className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
        >
          <BookOpen size={13} /> So&rsquo;zlar
        </Link>
        <button
          onClick={() => setEditing(true)}
          className="flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary transition-colors"
        >
          <Pencil size={12} /> Tahrirlash
        </button>

        {confirmDelete ? (
          <>
            <button onClick={remove} disabled={busy} className="text-xs font-semibold text-danger hover:underline ml-auto">
              Tasdiqlash
            </button>
            <button onClick={() => setConfirmDelete(false)} className="text-xs text-text-muted hover:text-text-primary">
              Bekor
            </button>
          </>
        ) : (
          <button
            onClick={() => setConfirmDelete(true)}
            className="flex items-center gap-1.5 text-xs text-text-muted hover:text-danger transition-colors ml-auto"
          >
            <Trash2 size={13} /> O&rsquo;chirish
          </button>
        )}
      </div>
      </div>
    </>
  );
}

/** Rename a topic and move it between books — the piece that was missing. */
function TopicEditForm({
  topic, books, onCancel, onSaved,
}: {
  topic: LibraryTopic;
  books: LibraryBook[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(topic.name);
  const [bookId, setBookId] = useState(topic.bookId ?? '');
  const [isPublic, setIsPublic] = useState(topic.isPublic);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [quota, setQuota] = useState(false);

  const submit = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    setErr(null);
    try {
      await api.patch(`/library/topics/${topic.id}`, {
        name: name.trim(),
        // An empty select means "no book" — null unparents it.
        bookId: bookId || null,
        isPublic,
      });
      onSaved();
    } catch (e: unknown) {
      setQuota(isQuotaError(e));
      setErr(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card-glass p-4 space-y-3 border-primary/40">
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
        placeholder="Mavzu nomi"
        className="input-field"
      />
      <select value={bookId} onChange={(e) => setBookId(e.target.value)} className="input-field">
        <option value="">Kitobsiz (alohida mavzu)</option>
        {books.map((b) => (
          <option key={b.id} value={b.id}>{b.title}</option>
        ))}
      </select>
      <VisibilityToggle isPublic={isPublic} onChange={setIsPublic} />
      {err && (quota ? <UpgradeNotice message={err} /> : <p className="text-danger text-sm">{err}</p>)}
      <div className="flex gap-2">
        <button onClick={submit} disabled={!name.trim() || saving} className="btn-primary text-sm disabled:opacity-50">
          {saving ? <Loader2 size={14} className="animate-spin" /> : 'Saqlash'}
        </button>
        <button onClick={onCancel} className="btn-ghost text-sm">Bekor qilish</button>
      </div>
    </div>
  );
}
