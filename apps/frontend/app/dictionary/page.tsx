'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Book,
  BookOpen,
  ChevronDown,
  ChevronRight,
  CornerDownLeft,
  Layers,
  Library,
  Search,
  Tag,
  TrendingUp,
  User,
  X,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { BookCard, BookCardSkeleton } from '@/components/dictionary/BookCard';
import { TopicCard } from '@/components/dictionary/TopicCard';
import { WordResultRow, WordResultRowSkeleton } from '@/components/dictionary/WordResultRow';
import { Pagination } from '@/components/ui/Pagination';
import { useBooks } from '@/hooks/useBooks';
import { useWords } from '@/hooks/useWords';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import { PremiumMark } from '@/components/premium/PremiumBadge';
import type { CommunityAuthor, Topic } from '@/lib/types';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { SectionTour } from '@/components/layout/SectionTour';
import type { SpotlightStep } from '@/components/layout/SpotlightTour';
import { kanjiApi, type KanjiBrief } from '@/lib/kanjiApi';
import { KanjiResultCard } from '@/components/kanji/KanjiBits';

type Tab = 'words' | 'kanji' | 'topics' | 'books' | 'users';

/** `icon: null` draws the 漢 glyph — there is no lucide icon for kanji. */
const TABS: { id: Tab; label: string; icon: LucideIcon | null }[] = [
  { id: 'words', label: "So'zlar", icon: Search },
  { id: 'kanji', label: 'Kanji', icon: null },
  { id: 'topics', label: 'Mavzular', icon: Tag },
  { id: 'books', label: 'Kitoblar', icon: Book },
  { id: 'users', label: 'Foydalanuvchi', icon: User },
];

const PLACEHOLDER: Record<Tab, string> = {
  words: "So'z, romaji (taberu) yoki ma'nosini yozing...",
  kanji: 'Kanji, o‘qilishi (yasu, やす) yoki ma’nosini (tog‘) yozing...',
  topics: "Mavzu nomi yoki so'z qidiring...",
  books: "Kitob nomi yoki so'z qidiring...",
  users: "Foydalanuvchi nomini yozing...",
};

const DICTIONARY_TOUR_STEPS: SpotlightStep[] = [
  {
    selector: '[data-tour="dictionary-tabs"]',
    title: 'Kerakli bo‘limni tanlang',
    description: 'So‘zlar, mavzular, kitoblar yoki boshqa foydalanuvchilar lug‘atini shu yerdan ochasiz.',
  },
  {
    selector: '[data-tour="dictionary-search"]',
    title: 'So‘zni qidiring',
    description: 'Yaponcha yozuv, hiragana yoki o‘zbekcha ma’noni kiriting va Enter bosing.',
  },
  {
    selector: '[data-tour="dictionary-actions"]',
    title: 'Tezkor amal',
    description: 'Bu joyda tanlangan bo‘limga qarab kengaytirilgan qidiruv yoki barcha materiallarni ochish amali chiqadi.',
  },
];

export default function DictionaryPage() {
  const [activeTab, setActiveTab] = useState<Tab>('words');
  const { books, meta, isLoading, error, page, setPage } = useBooks(15);
  const { isAuthenticated } = useAuth();

  const [topics, setTopics] = useState<Topic[]>([]);
  const [topicsLoading, setTopicsLoading] = useState(false);
  const [topicsError, setTopicsError] = useState<string | null>(null);

  /** One shared search box drives all four tabs — see PLACEHOLDER above. */
  const [searchQuery, setSearchQuery] = useState('');

  /**
   * On phones, typing only edits the input. The committed query changes after
   * the learner presses the keyboard's Search/Enter key.
   */
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [isPhone, setIsPhone] = useState(false);

  /** Total word count, shown as a hint under the search box. */
  const [wordCount, setWordCount] = useState<number | null>(null);

  /** Set when the user asks to see the full topics/books list without searching. */
  const [browseAll, setBrowseAll] = useState(false);

  /**
   * Word search only runs on explicit submit (Enter / the arrow button), not on
   * every keystroke — hitting the real /api/words endpoint on each keypress
   * would be wasteful and laggy. `wordsQuery` is the committed term; typing
   * into the box updates `searchQuery` but not this, until submitted.
   */
  const [wordsQuery, setWordsQuery] = useState('');
  const [wordsPage, setWordsPage] = useState(1);

  /** Learners who share public material — loaded when the users tab is opened. */
  const [authors, setAuthors] = useState<CommunityAuthor[]>([]);
  const [authorsLoading, setAuthorsLoading] = useState(false);
  const [authorsError, setAuthorsError] = useState<string | null>(null);

  /** Kanji tab results (searched as you type, like the users tab). */
  const [kanjiResults, setKanjiResults] = useState<KanjiBrief[]>([]);
  const [kanjiLoading, setKanjiLoading] = useState(false);
  /** The KANJI block above word results: kanji matching the term + kanji inside the found words. */
  const [wordKanji, setWordKanji] = useState<KanjiBrief[]>([]);
  const [kanjiTotal, setKanjiTotal] = useState<number | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const inputQuery = searchQuery.trim();
  const hasInput = inputQuery.length > 0;
  const query = (isPhone ? submittedQuery : inputQuery).trim();
  const isSearching = query.length > 0;

  // Pagination for topics
  const [topicPage, setTopicPage] = useState(1);
  const topicsPerPage = 15;

  useEffect(() => {
    const media = window.matchMedia('(max-width: 639px)');
    const syncPhoneState = () => setIsPhone(media.matches);

    syncPhoneState();
    media.addEventListener('change', syncPhoneState);
    return () => media.removeEventListener('change', syncPhoneState);
  }, []);

  useEffect(() => {
    if (activeTab === 'topics' && topics.length === 0) {
      setTopicsLoading(true);
      setTopicsError(null);
      api.get<Topic[]>('/topics')
        .then(({ data }) => setTopics(data))
        .catch(() => {
          setTopicsError("Mavzularni yuklashda xatolik yuz berdi.");
        })
        .finally(() => setTopicsLoading(false));
    }
  }, [activeTab, topics.length]);

  // One cheap request just for the "N ta so'z" hint in the hero.
  useEffect(() => {
    api.get<{ meta: { total: number } }>('/words', { params: { limit: 1 } })
      .then(({ data }) => setWordCount(data.meta.total))
      .catch(() => {});
  }, []);

  // "· 2 212 ta kanji" next to the word count.
  useEffect(() => {
    kanjiApi.summary()
      .then((s) => setKanjiTotal(s.levels.reduce((sum, l) => sum + l.total, 0)))
      .catch(() => {});
  }, []);

  // Reset topic page when search query or active tab changes
  useEffect(() => {
    setTopicPage(1);
  }, [query, activeTab]);

  /**
   * The user directory searches as you type on desktop, while phone searches
   * wait for an explicit keyboard submit. It is filtered server-side.
   *
   * It used to fire on entering the tab with an empty term, which listed every
   * author before anyone asked for one and shrank the hero on arrival. The
   * "most saved" strip below now fills that space instead.
   */
  useEffect(() => {
    if (activeTab !== 'users') return;

    const term = query;
    if (!term) {
      setAuthors([]);
      setAuthorsLoading(false);
      setAuthorsError(null);
      return;
    }

    const timer = setTimeout(() => {
      setAuthorsLoading(true);
      setAuthorsError(null);
      api
        .get<{ data: CommunityAuthor[] }>('/community/users', {
          params: { search: term, limit: 24 },
        })
        .then(({ data }) => setAuthors(data.data))
        .catch(() => setAuthorsError('Foydalanuvchilarni yuklashda xatolik.'))
        .finally(() => setAuthorsLoading(false));
    }, 300);

    return () => clearTimeout(timer);
  }, [activeTab, query]);

  // The Kanji tab searches as you type (submitted on phones), like the users tab.
  useEffect(() => {
    if (activeTab !== 'kanji') return;
    const term = query;
    if (!term) { setKanjiResults([]); setKanjiLoading(false); return; }
    setKanjiLoading(true);
    const timer = setTimeout(() => {
      kanjiApi.search(term, 60)
        .then(setKanjiResults)
        .catch(() => setKanjiResults([]))
        .finally(() => setKanjiLoading(false));
    }, 280);
    return () => clearTimeout(timer);
  }, [activeTab, query]);

  /**
   * The hero owns the whole first screen until there is actually something to
   * show — merely selecting a tab is not enough. "So'zlar" only shrinks it
   * once a search has been submitted (wordsQuery set); Mavzular/Kitoblar once
   * you search or ask to browse everything; "Foydalanuvchi" only once a name
   * has been typed — the "most saved" strip below renders outside this block
   * precisely so that loading it never moves the search box.
   */
  const showResults =
    (activeTab === 'words' && wordsQuery !== '') ||
    (activeTab === 'users' && isSearching) ||
    (activeTab === 'kanji' && isSearching) ||
    ((activeTab === 'topics' || activeTab === 'books') && (isSearching || browseAll));

  const filteredTopics = useMemo(
    () =>
      topics
        .filter((t) => t.bookId === null)
        .filter((t) => t.name.toLowerCase().includes(query.toLowerCase())),
    [topics, query],
  );

  const filteredBooks = useMemo(
    () =>
      books.filter(
        (b) =>
          b.title.toLowerCase().includes(query.toLowerCase()) ||
          (b.description || '').toLowerCase().includes(query.toLowerCase()),
      ),
    [books, query],
  );

  const totalTopics = filteredTopics.length;
  const totalTopicPages = Math.ceil(totalTopics / topicsPerPage);
  const displayedTopics = filteredTopics.slice(
    (topicPage - 1) * topicsPerPage,
    topicPage * topicsPerPage,
  );

  const topicCount = topics.filter((t) => t.bookId === null).length;
  const resultCount = activeTab === 'topics' ? totalTopics : filteredBooks.length;

  // ── Word search — only fetches once a term has actually been submitted ──
  const {
    words: wordResults,
    meta: wordsMeta,
    isLoading: wordsLoading,
    error: wordsError,
    toggleSave: toggleSaveWord,
  } = useWords(
    { search: wordsQuery, page: wordsPage, limit: 20, compact: true },
    { enabled: activeTab === 'words' && wordsQuery !== '' },
  );

  // Kanji for the word results: those matching the term itself ("yasu", "休")
  // plus the catalog kanji written in the words found ("yasumi" → 休み → 休).
  const resultWordsText = wordResults.map((w) => w.japaneseWord).join(' ');
  useEffect(() => {
    if (activeTab !== 'words' || !wordsQuery) { setWordKanji([]); return; }
    let cancelled = false;
    Promise.all([
      kanjiApi.search(wordsQuery, 6).catch(() => [] as KanjiBrief[]),
      resultWordsText ? kanjiApi.lookup(resultWordsText).catch(() => [] as KanjiBrief[]) : Promise.resolve([] as KanjiBrief[]),
    ]).then(([found, inWords]) => {
      if (cancelled) return;
      const seen = new Set<string>();
      const merged: KanjiBrief[] = [];
      // Kanji shared by most of the found words first: they are what the term is about.
      const share = (c: string) => wordResults.filter((w) => w.japaneseWord.includes(c)).length;
      // With several words found, only kanji most of them share (休 for "yasumi"), not every kanji on the page.
      const n = wordResults.length;
      const lookedUp = [...inWords]
        .filter((k) => n < 3 || share(k.char) >= Math.ceil(n / 2))
        .sort((a, b) => share(b.char) - share(a.char));
      for (const k of [...found.filter((k) => wordsQuery.includes(k.char)), ...lookedUp, ...found]) {
        if (seen.has(k.char)) continue;
        seen.add(k.char);
        merged.push(k);
      }
      setWordKanji(merged.slice(0, 4));
    });
    return () => { cancelled = true; };
    // wordResults is read through resultWordsText; the array itself changes identity on every fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, wordsQuery, resultWordsText]);

  const {
    words: sampleWords,
    isLoading: sampleWordsLoading,
    toggleSave: toggleSaveSampleWord,
  } = useWords(
    { page: 1, limit: 3, compact: true },
    { enabled: isPhone && activeTab === 'words' && wordsQuery === '' },
  );

  /**
   * Runs the word search itself, in place on this page, against the same
   * /api/words endpoint the dedicated /dictionary/words page uses — used by
   * Enter, the arrow button and the inline quick action. Does nothing on an
   * empty box (the arrow button is only shown while there is a query anyway).
   */
  const submitWordSearch = () => {
    if (!inputQuery) return;
    // On the users tab the directory already filters as you type, so Enter
    // must not yank the learner over to a word search.
    if (activeTab === 'users' || activeTab === 'kanji') return;

    setActiveTab('words');
    setWordsQuery(inputQuery);
    setWordsPage(1);
    requestAnimationFrame(() =>
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  };

  const submitMobileSearch = () => {
    if (!inputQuery) return;

    setSubmittedQuery(inputQuery);
    setBrowseAll(false);

    if (activeTab === 'words') {
      setWordsQuery(inputQuery);
      setWordsPage(1);
    }

    requestAnimationFrame(() =>
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  };

  const submitSearch = () => {
    if (isPhone) {
      submitMobileSearch();
      return;
    }

    submitWordSearch();
  };

  const revealAll = () => {
    setBrowseAll(true);
    requestAnimationFrame(() =>
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  };

  const clearAll = () => {
    setSearchQuery('');
    setSubmittedQuery('');
    setBrowseAll(false);
    setWordsQuery('');
    setWordsPage(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /**
   * The search box is shared across all four tabs on purpose (one search,
   * many views), so switching tabs does not clear what's typed — only what
   * each tab *does* with it differs (live filter vs. explicit word search).
   */
  const switchTab = (tab: Tab) => {
    setActiveTab(tab);
    inputRef.current?.focus();
  };

  return (
    <div className="page-container max-sm:px-0 pb-20 sm:pb-16 animate-fade-in">
      <SectionTour tourKey="dictionary" steps={DICTIONARY_TOUR_STEPS} />
      {/* ── Hero: fills the first screen until there is something to show ── */}
      {/*
        Deliberately plain CSS rather than framer-motion `layout`: the layout
        animation measures the element before and after and compensates with a
        transform, which fought the font-size change and left the heading stuck
        at scale(1, 0.86).
      */}
      {/*
        min-height is an inline style, not a conditional utility class: swapping
        `min-h-[68vh]` for `min-h-0` depends on which rule Tailwind emits last,
        which is not guaranteed and left the hero stuck at full height.

        It is also deliberately not transitioned — animating min-height between
        a `vh` value and zero stalls at the start value, so the hero never
        actually shrank. The results block fades in instead, which reads better
        anyway.
      */}
      <section
        style={{ minHeight: showResults ? undefined : '68vh' }}
        className="mobile-dictionary-hero flex flex-col items-start sm:items-center justify-center text-left sm:text-center pt-5 sm:pt-10 pb-6 sm:pb-8"
      >
        {/* Eyebrow */}
        <div className="flex items-center gap-2 text-text-primary mb-3">
          <BookOpen size={15} className="text-primary" />
          <h2 className="text-[15px] font-extrabold">{"Lug'at"}</h2>
        </div>

        {/* Heading + description */}
        <h1
          className={cn(
            'font-extrabold text-text-primary tracking-tight max-sm:text-[26px] max-sm:leading-[1.15]',
            showResults ? 'sm:text-3xl' : 'sm:text-5xl',
          )}
        >
          <span className="sm:hidden">
            Qaysi so‘zni
            <br />
            o‘rganamiz?
          </span>
          <span className="hidden sm:inline">Lug‘at va mavzular</span>
        </h1>
        <p className="hidden sm:block text-base text-text-secondary mt-3 max-w-xl font-medium">
          {"Lug'atdagi so'zlarni kitoblar yoki alohida mavzular kesimida o'rganing."}
        </p>

        {/* ── Tab row: one pill, four equal segments ───────────────────
            So'zlar and Foydalanuvchi share the exact same button markup as
            Mavzular/Kitoblar (including the shared layoutId glow), so all
            four look and behave identically — no separate outline styling. */}
        <div data-tour="dictionary-tabs" className="hidden sm:flex items-center justify-center gap-1 bg-surface-2/60 p-1.5 rounded-xl border border-border/40 w-fit relative mt-8">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => switchTab(id)}
              className={cn(
                'relative flex shrink-0 items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-colors duration-200',
                activeTab === id ? 'text-white' : 'text-text-muted hover:text-text-secondary',
              )}
            >
              {activeTab === id && (
                <motion.span
                  layoutId="activeTabGlow"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  className="absolute inset-0 bg-primary rounded-lg shadow-glow-sm"
                />
              )}
              {Icon
                ? <Icon size={14} className="relative z-10" />
                : <span aria-hidden="true" className="relative z-10 font-kanji text-[15px] leading-none">漢</span>}
              <span className="relative z-10">{label}</span>
            </button>
          ))}
        </div>

        {/* ── The single search box ──────────────────────────────────── */}
        <div className="w-full max-w-2xl mt-4 sm:mt-6">
          <div
            data-tour="dictionary-search"
            className={cn(
              'group flex items-center gap-3 w-full rounded-2xl border transition-all duration-200',
              'bg-surface/80 backdrop-blur-md px-4 sm:px-5 py-3 sm:py-4',
              'border-border/70 hover:border-primary/40',
              'focus-within:border-primary focus-within:shadow-glow-sm',
              'max-sm:min-h-11 max-sm:gap-2.5 max-sm:rounded-[14px] max-sm:px-3.5',
              'max-sm:focus-within:border-primary/50 max-sm:focus-within:shadow-none',
            )}
          >
            <Search size={18} className="shrink-0 text-text-muted group-focus-within:text-primary transition-colors sm:h-5 sm:w-5" />

            <input
              ref={inputRef}
              type="text"
              enterKeyHint="search"
              autoComplete="off"
              placeholder={isPhone ? 'So‘z, romaji yoki ma’no' : PLACEHOLDER[activeTab]}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submitSearch()}
              className="flex-1 min-w-0 bg-transparent text-[16px] text-text-primary
                         placeholder:text-text-muted outline-none text-left"
            />

            {hasInput ? (
              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => setSearchQuery('')}
                  aria-label="Tozalash"
                  className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-2 transition-colors"
                >
                  <X size={16} />
                </button>
                <button
                  onClick={submitSearch}
                  aria-label="So'zlar ichidan qidirish"
                  className="p-2 rounded-lg bg-primary text-white hover:bg-primary-hover
                             transition-colors active:scale-95"
                >
                  <ArrowRight size={16} />
                </button>
              </div>
            ) : (
              <kbd className="hidden sm:flex items-center gap-1 shrink-0 text-[11px] font-medium
                              text-text-muted border border-border/60 rounded-md px-1.5 py-1">
                <CornerDownLeft size={11} /> Enter
              </kbd>
            )}
          </div>

          {/* Mobile: compact section buttons live below the search field. */}
          <div
            data-tour="dictionary-tabs"
            className="mt-3 flex items-center gap-1.5 overflow-x-auto sm:hidden"
            role="tablist"
          >
            {TABS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                onClick={() => switchTab(id)}
                className={cn(
                  'min-h-8 shrink-0 rounded-[10px] border px-3 py-1.5 text-[11px] font-bold transition-colors',
                  activeTab === id
                    ? 'border-primary bg-primary text-white'
                    : 'border-border bg-surface text-text-secondary',
                )}
              >
                {id === 'users' ? 'Mualliflar' : id === 'words' ? 'So‘zlar' : label}
              </button>
            ))}
          </div>

          {/* ── Quick actions (ChatGPT-style rows) ───────────────────── */}
          <div data-tour="dictionary-actions" className="mt-5 hidden flex-col items-stretch gap-1 sm:flex">
            {isSearching && activeTab !== 'words' && (
              <button
                onClick={submitWordSearch}
                className="flex items-center gap-3 px-4 py-3 rounded-xl text-left
                           text-text-secondary hover:text-text-primary hover:bg-surface-2/60
                           transition-colors"
              >
                <Search size={17} className="shrink-0 text-primary" />
                <span className="truncate">
                  <span className="font-semibold text-text-primary">{`“${query}”`}</span>
                  {" — so'zlar ichidan qidirish"}
                </span>
              </button>
            )}

            {activeTab === 'users' ? (
              <Link
                href="/library"
                className="flex items-center gap-3 px-4 py-3 rounded-xl text-left
                           text-text-secondary hover:text-text-primary hover:bg-surface-2/60
                           transition-colors"
              >
                <Library size={17} className="shrink-0 text-accent" />
                <span>{"O'z mavzu va kitoblaringizni yarating"}</span>
              </Link>
            ) : activeTab === 'words' ? (
              /* Only on the word tab: /dictionary/words is a word-only screen,
                 so offering it while browsing topics or books sent people
                 somewhere that had nothing to do with what they were looking
                 at. */
              <Link
                href="/dictionary/words"
                className="flex items-center gap-3 px-4 py-3 rounded-xl text-left
                           text-text-secondary hover:text-text-primary hover:bg-surface-2/60
                           transition-colors"
              >
                <Layers size={17} className="shrink-0 text-accent" />
                <span>
                  {"Kengaytirilgan qidiruv (filtrlar bilan)"}
                  {wordCount !== null && (
                    <span className="text-text-muted"> · {wordCount.toLocaleString()} ta so‘z</span>
                  )}
                  {kanjiTotal !== null && (
                    <span className="text-text-muted"> · {kanjiTotal.toLocaleString()} ta kanji</span>
                  )}
                </span>
              </Link>
            ) : null}

            {(activeTab === 'topics' || activeTab === 'books') && !showResults && (
              <button
                onClick={revealAll}
                className="flex items-center gap-3 px-4 py-3 rounded-xl text-left
                           text-text-secondary hover:text-text-primary hover:bg-surface-2/60
                           transition-colors"
              >
                <ChevronDown size={17} className="shrink-0 text-text-muted" />
                <span>
                  {activeTab === 'topics' ? "Barcha mavzular" : "Barcha kitoblar"}
                  <span className="text-text-muted">
                    {' · '}
                    {activeTab === 'topics'
                      ? `${topicCount || '—'} ta`
                      : `${meta?.total ?? '—'} ta`}
                  </span>
                </span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* A few real database items keep the compact mobile screen useful
          before the learner submits a search. */}
      {!showResults && activeTab !== 'users' && activeTab !== 'kanji' && (
        <section className="mt-2 sm:hidden">
          <h2 className="mb-3 text-[15px] font-bold text-text-primary">
            {activeTab === 'words'
              ? 'Namuna so‘zlar'
              : activeTab === 'topics'
                ? 'Namuna mavzular'
                : 'Namuna kitoblar'}
          </h2>

          {activeTab === 'words' ? (
            sampleWordsLoading ? (
              <div className="grid grid-cols-1 gap-2.5">
                {Array.from({ length: 3 }).map((_, index) => (
                  <WordResultRowSkeleton key={index} />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5">
                {sampleWords.slice(0, 3).map((word) => (
                  <WordResultRow
                    key={word.id}
                    word={word}
                    isAuthenticated={isAuthenticated}
                    onToggleSave={toggleSaveSampleWord}
                  />
                ))}
              </div>
            )
          ) : activeTab === 'topics' ? (
            topicsLoading ? (
              <div className="grid grid-cols-1 gap-2.5">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="h-[74px] skeleton rounded-xl" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5">
                {topics
                  .filter((topic) => topic.bookId === null)
                  .slice(0, 3)
                  .map((topic) => (
                    <TopicCard
                      key={topic.id}
                      topic={topic}
                      bookId={topic.bookId || ''}
                      isAuthenticated={isAuthenticated}
                    />
                  ))}
              </div>
            )
          ) : isLoading ? (
            <div className="grid grid-cols-1 gap-2.5">
              {Array.from({ length: 3 }).map((_, index) => (
                <BookCardSkeleton key={index} />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5">
              {books.slice(0, 3).map((book, index) => (
                <BookCard
                  key={book.id}
                  book={book}
                  index={index}
                  isAuthenticated={isAuthenticated}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* ── Error Displays ───────────────────────────────────────────── */}
      {(error || topicsError || wordsError) && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-danger/10 border border-danger/30
                        text-danger text-sm mb-6">
          <AlertCircle size={16} className="shrink-0" />
          {error || topicsError || wordsError}
        </div>
      )}

      {/* ── Most-saved authors (user tab only) ───────────────────────
          Rendered OUTSIDE the results block on purpose. It is not a search
          result, so it must never feed `showResults` — otherwise loading it
          would collapse the hero and yank the search box upward. */}
      {activeTab === 'users' && !isSearching && <PopularAuthors />}

      {/* ── Results ──────────────────────────────────────────────────── */}
      {/*
        A plain conditional render with a CSS fade, not AnimatePresence: the
        exit animation did not always complete, leaving an invisible results
        block mounted and padding the page with dead scroll space.
      */}
      <div ref={resultsRef} className="scroll-mt-24">
        {showResults && (
          <div key={activeTab} className="animate-fade-in">
            <div className="flex items-center justify-between gap-4 border-b border-border/60 pb-3 mb-6">
              <p className="text-sm text-text-muted font-medium">
                {activeTab === 'words' ? (
                  <>
                    <span className="text-text-primary font-semibold">
                      {wordsMeta?.total ?? 0}
                    </span>
                    {wordKanji.length > 0 ? (
                      <>
                        {" ta so'z va "}
                        <span className="text-text-primary font-semibold">{wordKanji.length}</span>
                        {' ta kanji topildi'}
                      </>
                    ) : " ta so'z topildi"}
                  </>
                ) : activeTab === 'kanji' ? (
                  <>
                    <span className="text-text-primary font-semibold">{kanjiLoading ? '…' : kanjiResults.length}</span>
                    {' ta kanji topildi'}
                  </>
                ) : activeTab === 'users' ? (
                  <>
                    <span className="text-text-primary font-semibold">{authors.length}</span>
                    {' ta foydalanuvchi'}
                  </>
                ) : isSearching ? (
                  <>
                    <span className="text-text-primary font-semibold">{resultCount}</span>
                    {activeTab === 'topics' ? ' ta mavzu' : ' ta kitob'} topildi
                  </>
                ) : (
                  <>
                    {activeTab === 'topics' ? 'Barcha mavzular' : 'Barcha kitoblar'}
                    <span className="text-text-primary font-semibold"> · {resultCount}</span>
                  </>
                )}
              </p>

              <button
                onClick={clearAll}
                className="text-sm text-text-muted hover:text-primary transition-colors font-medium shrink-0"
              >
                Tozalash
              </button>
            </div>

            {/* This branch only renders once wordsQuery is set (see showResults
                above), so there is no separate "type to search" prompt case
                here — the big hero with its placeholder already covers that. */}
            {activeTab === 'words' ? (
              wordsLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <WordResultRowSkeleton key={i} />
                  ))}
                </div>
              ) : wordResults.length === 0 ? (
                <EmptyState
                  icon={Search}
                  message="So'zlar topilmadi"
                  description="Boshqa kalit so'z bilan qayta urinib ko'ring."
                />
              ) : (
                <>
                  {wordKanji.length > 0 && (
                    <section aria-label="Kanji" className="mb-7">
                      <h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-widest text-text-muted">Kanji</h3>
                      <div className={cn('grid grid-cols-1 gap-3', wordKanji.length > 1 && 'lg:grid-cols-2')}>
                        {wordKanji.map((k, i) => {
                          const inWords = wordResults.filter((w) => w.japaneseWord.includes(k.char)).length;
                          const note = inWords === 0 ? undefined
                            : inWords === wordResults.length && inWords > 1 ? `topilgan ${inWords} ta so‘zning hammasida bor`
                              : `topilgan so‘zlardan ${inWords} tasida bor`;
                          return <KanjiResultCard key={k.char} kanji={k} note={note} highlight={i === 0} showState={isAuthenticated} />;
                        })}
                      </div>
                      <h3 className="mt-7 text-xs font-extrabold uppercase tracking-widest text-text-muted">So‘zlar</h3>
                    </section>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {wordResults.map((word) => (
                      <WordResultRow
                        key={word.id}
                        word={word}
                        isAuthenticated={isAuthenticated}
                        onToggleSave={toggleSaveWord}
                      />
                    ))}
                  </div>

                  {wordsMeta && wordsMeta.totalPages > 1 && (
                    <Pagination
                      page={wordsPage}
                      totalPages={wordsMeta.totalPages}
                      total={wordsMeta.total}
                      limit={wordsMeta.limit}
                      onChange={(p) => {
                        setWordsPage(p);
                        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                    />
                  )}
                </>
              )
            ) : activeTab === 'kanji' ? (
              kanjiLoading && kanjiResults.length === 0 ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-[98px] skeleton rounded-xl" />
                  ))}
                </div>
              ) : kanjiResults.length === 0 ? (
                <EmptyState
                  icon={Search}
                  message="Kanji topilmadi"
                  description="Kanjining o‘zini, o‘qilishini (yasu, やす) yoki o‘zbekcha ma’nosini yozing."
                />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {kanjiResults.map((k, i) => (
                    <KanjiResultCard key={k.char} kanji={k} highlight={i === 0} showState={isAuthenticated} />
                  ))}
                </div>
              )
            ) : activeTab === 'users' ? (
              authorsError ? (
                <EmptyState icon={AlertCircle} message="Xatolik" description={authorsError} />
              ) : authorsLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-[92px] skeleton rounded-xl" />
                  ))}
                </div>
              ) : authors.length === 0 ? (
                <EmptyState
                  icon={User}
                  message="Foydalanuvchi topilmadi"
                  description="Boshqa nom bilan qidirib ko'ring."
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {authors.map((author) => (
                    <AuthorCard key={author.id} author={author} />
                  ))}
                </div>
              )
            ) : activeTab === 'books' ? (
              isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {Array.from({ length: 9 }).map((_, i) => (
                    <BookCardSkeleton key={i} />
                  ))}
                </div>
              ) : filteredBooks.length === 0 ? (
                <EmptyState icon={BookOpen} message="Kitoblar topilmadi" />
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredBooks.map((book, i) => (
                      <BookCard key={book.id} book={book} index={i} isAuthenticated={isAuthenticated} />
                    ))}
                  </div>

                  {meta && !isSearching && (
                    <Pagination
                      page={page}
                      totalPages={meta.totalPages}
                      total={meta.total}
                      limit={meta.limit}
                      onChange={setPage}
                    />
                  )}
                </>
              )
            ) : topicsLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {Array.from({ length: 9 }).map((_, i) => (
                  <div key={i} className="h-[74px] skeleton rounded-xl" />
                ))}
              </div>
            ) : filteredTopics.length === 0 ? (
              <EmptyState icon={Tag} message="Mavzular topilmadi" />
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {displayedTopics.map((topic) => (
                    <TopicCard
                      key={topic.id}
                      topic={topic}
                      bookId={topic.bookId || ''}
                      isAuthenticated={isAuthenticated}
                    />
                  ))}
                </div>

                {totalTopicPages > 1 && (
                  <Pagination
                    page={topicPage}
                    totalPages={totalTopicPages}
                    total={totalTopics}
                    limit={topicsPerPage}
                    onChange={setTopicPage}
                  />
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * The six learners whose shared topics other people have saved the most.
 *
 * Loads once, on its own, and lives below the search box rather than inside
 * the results area — the directory should have something worth looking at
 * before you have typed anything, without pretending to be a search result.
 */
function PopularAuthors() {
  const [authors, setAuthors] = useState<CommunityAuthor[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    api
      .get<{ data: CommunityAuthor[] }>('/community/users', {
        // The ten authors whose topics other learners saved most (same as the app).
        params: { sort: 'popular', limit: 10 },
      })
      .then(({ data }) => setAuthors(data.data))
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, []);

  // Nothing shared yet — say nothing rather than show an empty heading.
  if (!isLoading && authors.length === 0) return null;

  return (
    <section className="mt-2">
      <div className="flex items-center gap-2.5 border-b border-border/60 pb-3 mb-5">
        <TrendingUp size={17} className="text-accent shrink-0" />
        <h2 className="font-bold text-text-primary">Eng ko&rsquo;p saqlangan mualliflar</h2>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[92px] skeleton rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {authors.map((author) => (
            <AuthorCard key={author.id} author={author} />
          ))}
        </div>
      )}
    </section>
  );
}

function AuthorCard({ author }: { author: CommunityAuthor }) {
  return (
    <Link
      href={`/dictionary/users/${encodeURIComponent(author.username)}`}
      className="card-glass p-4 flex items-center gap-3 hover:border-primary/40 transition-colors group"
    >
      <div className="w-11 h-11 rounded-full bg-primary/20 border border-primary/40
                      flex items-center justify-center font-bold text-primary uppercase shrink-0">
        {author.username[0]}
      </div>

      <div className="flex-1 min-w-0">
        <p className="font-bold text-text-primary truncate group-hover:text-primary transition-colors
                      flex items-center gap-1.5">
          <span className="truncate">{author.username}</span>
          {author.isPremium && <PremiumMark size={12} />}
        </p>
        <p className="text-xs text-text-muted mt-0.5">
          {author.publicTopics} ta mavzu
          {author.publicBooks > 0 && ` · ${author.publicBooks} ta kitob`}
          {typeof author.saves === 'number' && author.saves > 0 && (
            <span className="text-accent font-semibold"> · {author.saves} marta saqlangan</span>
          )}
        </p>
      </div>

      <ChevronRight size={16} className="text-text-muted group-hover:text-primary transition-colors shrink-0" />
    </Link>
  );
}

function EmptyState({
  icon: Icon = BookOpen,
  message,
  description,
}: {
  icon?: LucideIcon;
  message: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
        <Icon size={27} strokeWidth={1.8} />
      </div>
      <h3 className="text-xl font-bold text-text-primary mb-2">{message}</h3>
      <p className="text-text-muted max-w-xs">
        {description ?? "Mavzular yoki so'zlar ro'yxati hozircha bo'sh yoki kalit so'zga mos kelmadi."}
      </p>
    </div>
  );
}
