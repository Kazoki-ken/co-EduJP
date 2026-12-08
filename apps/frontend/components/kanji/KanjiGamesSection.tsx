'use client';

import { useEffect, useState, type MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import {
  KANJI_LEVELS,
  kanjiApi,
  kanjiHref,
  type KanjiSetQuery,
  type KanjiSummary,
} from '@/lib/kanjiApi';
import { kanjiGameHref, type KanjiMode } from '@/lib/gameSource';
import {
  DesktopGameCard, MobileGameCard, PRACTICE_TAG, SRS_TAG, type GameCardData,
} from '@/components/games/GameCards';

export type KanjiSetKey = 'saved' | 'due' | 'N5' | 'N4' | 'N3' | 'N2' | 'N1' | 'category';

export function setQueryOf(key: KanjiSetKey, categoryId: string | null): KanjiSetQuery {
  if (key === 'saved' || key === 'due') return { source: key };
  if (key === 'category') return { source: 'category', value: categoryId ?? undefined };
  return { source: 'level', value: key };
}

/**
 * Kanji play the same game pages as words (docs/GAMES_UNIFIED.md); only
 * "Chiziq tartibi" opens a kanji card's writing practice instead.
 */
const KANJI_GAMES: (Omit<GameCardData, 'href'> & { path: string | null; kanjiMode?: KanjiMode })[] = [
  {
    id: 'kanji-cards', glyph: '漢', title: 'Flashcard', path: '/games/cards',
    desc: 'Kanjini ko‘ring — ma’nosi va o‘qilishini eslang. O‘ngga — bilaman, chapga — bilmayman.',
    mobileDesc: 'Suring: bilaman yoki bilmayman',
    gradient: 'from-sky-500 to-indigo-700', border: 'hover:border-sky-500/60', glow: 'hover:shadow-[0_0_20px_rgba(59,130,246,0.35)]',
    tag: PRACTICE_TAG,
  },
  {
    id: 'kanji-reading', glyph: 'あ', title: 'O‘qilishni top', path: '/games/test', kanjiMode: 'reading',
    desc: 'Kanjiga to‘rtta variantdan to‘g‘ri o‘qilishini tanlang.',
    mobileDesc: 'To‘g‘ri o‘qilishni tanlang',
    gradient: 'from-emerald-500 to-emerald-800', border: 'hover:border-emerald-500/60', glow: 'hover:shadow-[0_0_20px_rgba(45,122,71,0.35)]',
    tag: SRS_TAG,
  },
  {
    id: 'kanji-meaning', glyph: '意', title: 'Ma’noni top', path: '/games/test', kanjiMode: 'meaning',
    desc: 'Kanjiga to‘rtta variantdan to‘g‘ri o‘zbekcha ma’nosini tanlang.',
    mobileDesc: 'To‘g‘ri ma’noni tanlang',
    gradient: 'from-indigo-500 to-violet-700', border: 'hover:border-indigo-500/60', glow: 'hover:shadow-[0_0_20px_rgba(99,102,241,0.4)]',
    tag: SRS_TAG,
  },
  {
    id: 'kanji-match', glyph: '対', title: 'Mos juftliklar', path: '/games/match',
    desc: 'Kanjilar va ularning o‘zbekcha ma’nolarini bir-biriga moslab doskani tozalang.',
    mobileDesc: 'Kanji va ma’noni ulang',
    gradient: 'from-stone-500 to-stone-800', border: 'hover:border-stone-500/60', glow: 'hover:shadow-[0_0_20px_rgba(115,108,100,0.3)]',
    tag: PRACTICE_TAG,
  },
  {
    id: 'kanji-write', glyph: '書', title: 'Chiziq tartibi', path: null,
    desc: 'Kanjini sichqoncha yoki barmoq bilan to‘g‘ri tartibda yozing. Xato tartib darhol ko‘rsatiladi.',
    mobileDesc: 'Kanjini to‘g‘ri tartibda yozing',
    gradient: 'from-red-500 to-red-900', border: 'hover:border-red-500/60', glow: 'hover:shadow-[0_0_20px_rgba(166,186,87,0.35)]',
    tag: { label: 'Kanji kartasida', className: 'bg-red-500/20 text-red-300' },
  },
];

const container = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } };

/** Set chips + kanji game cards for the games hub's "Kanji" source. */
export function KanjiGamesSection({
  isAuthenticated,
  setKey,
  categoryId,
  onSetChange,
  quotaExhausted = false,
  onQuotaExceeded,
}: {
  isAuthenticated: boolean;
  setKey: KanjiSetKey;
  categoryId: string | null;
  onSetChange: (key: KanjiSetKey) => void;
  /** Kanji games count towards the daily game allowance like words. */
  quotaExhausted?: boolean;
  onQuotaExceeded?: () => void;
}) {
  const router = useRouter();
  const [summary, setSummary] = useState<KanjiSummary | null>(null);
  const [categoryName, setCategoryName] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    kanjiApi.summary().then(setSummary).catch(() => {});
  }, [isAuthenticated]);

  useEffect(() => {
    if (!categoryId) return;
    kanjiApi.category(categoryId).then((c) => setCategoryName(c.category.name)).catch(() => {});
  }, [categoryId]);

  const query = setQueryOf(setKey, categoryId);

  const chips: { key: KanjiSetKey; label: string }[] = [
    { key: 'saved', label: `Saqlanganlar${summary ? ` · ${summary.saved}` : ''}` },
    { key: 'due', label: `Takrorlash${summary ? ` · ${summary.due}` : ''}` },
    ...KANJI_LEVELS.map((lv) => {
      const t = summary?.levels.find((l) => l.level === lv)?.total;
      return { key: lv as KanjiSetKey, label: t ? `${lv} · ${t}` : lv };
    }),
    ...(categoryId ? [{ key: 'category' as KanjiSetKey, label: `Bo‘lim: ${categoryName ?? '…'}` }] : []),
  ];

  /** "Chiziq tartibi": the weakest kanji of the set, opened on its writing practice. */
  const openWriting = async () => {
    if (!isAuthenticated) { router.push('/auth/login'); return; }
    setOpening(true);
    setNotice(null);
    try {
      const set = await kanjiApi.set({ ...query, limit: 10 });
      const pick = set.find((k) => k.state !== 'learned') ?? set[0];
      if (!pick) { setNotice('Bu to‘plamda kanji yo‘q. Boshqa to‘plamni tanlang.'); return; }
      router.push(`${kanjiHref(pick.char)}?mashq=2`);
    } catch {
      setNotice('Kanjini ochib bo‘lmadi. Qayta urinib ko‘ring.');
    } finally {
      setOpening(false);
    }
  };

  const games: GameCardData[] = KANJI_GAMES.map(({ path, kanjiMode, ...card }) => ({
    ...card,
    href: path
      ? kanjiGameHref(path, {
        set: query.source,
        value: query.value,
        name: query.source === 'category' ? categoryName ?? undefined : undefined,
        kanjiMode,
      })
      : '#',
  }));

  const select = (event: MouseEvent<HTMLAnchorElement>, game: GameCardData) => {
    if (game.id === 'kanji-write') {
      event.preventDefault();
      void openWriting();
      return;
    }
    // Review runs (set "due") are unlimited, like word reviews.
    if (!quotaExhausted || query.source === 'due') return;
    event.preventDefault();
    onQuotaExceeded?.();
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="text-[13px] font-semibold text-text-muted">Kanji to‘plami:</span>
        {chips.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={setKey === c.key}
            onClick={() => onSetChange(c.key)}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors',
              setKey === c.key ? 'border-primary bg-primary/15 text-primary' : 'border-border bg-surface text-text-secondary hover:text-text-primary',
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      {notice && <p className="mx-auto max-w-md rounded-xl border border-border bg-surface-2/50 p-3 text-center text-sm text-text-secondary">{notice}</p>}

      <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-1 gap-2.5 sm:hidden">
        {games.map((game) => (
          <MobileGameCard
            key={game.id}
            game={game}
            isAuthenticated={isAuthenticated}
            locked={false}
            busy={game.id === 'kanji-write' && opening}
            onSelect={(event) => select(event, game)}
          />
        ))}
      </motion.div>

      <motion.div variants={container} initial="hidden" animate="show" className="hidden sm:grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {games.map((game) => (
          <DesktopGameCard
            key={game.id}
            game={game}
            isAuthenticated={isAuthenticated}
            locked={false}
            busy={game.id === 'kanji-write' && opening}
            onSelect={(event) => select(event, game)}
          />
        ))}
      </motion.div>
    </div>
  );
}
