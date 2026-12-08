'use client';

import { useEffect, useState, type MouseEvent } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Lock, Swords, Sparkles, Shuffle, ListChecks, Link2, PenLine, Layers3,
  Rocket, Blocks, Timer, Users, Gamepad2, Star, Flame, Lightbulb, User, Crown,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { QuotaBar } from '@/components/premium/UpgradeNotice';
import { cn } from '@/lib/utils';
import { isGameLocked, isPremiumGame } from '@/lib/gameAccess';
import { usePremiumSheet } from '@/components/premium/PremiumSheet';
import { SectionTour } from '@/components/layout/SectionTour';
import type { SpotlightStep } from '@/components/layout/SpotlightTour';
import { KanjiGamesSection, type KanjiSetKey } from '@/components/kanji/KanjiGamesSection';
import {
  DesktopGameCard, GameIcon, MobileGameCard, PRACTICE_TAG, SRS_TAG,
  type GameCardData, type GameTag,
} from '@/components/games/GameCards';

const KANJI_SET_KEYS: KanjiSetKey[] = ['saved', 'due', 'N5', 'N4', 'N3', 'N2', 'N1', 'category'];

/** So‘zlar | 漢 Kanji — which material the games below use. */
function SourceSwitch({ source, onChange }: { source: 'words' | 'kanji'; onChange: (s: 'words' | 'kanji') => void }) {
  return (
    <div role="tablist" aria-label="O‘yin manbasi" className="inline-flex gap-1 rounded-xl border border-border/40 bg-surface-2/60 p-1">
      {(['words', 'kanji'] as const).map((id) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={source === id}
          onClick={() => onChange(id)}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg px-5 py-2 text-sm font-bold transition-colors',
            source === id ? 'bg-primary text-on-primary shadow-glow-sm' : 'text-text-secondary hover:text-text-primary',
          )}
        >
          {id === 'kanji' && <span aria-hidden="true" className="font-kanji text-base leading-none">漢</span>}
          {id === 'words' ? 'So‘zlar' : 'Kanji'}
        </button>
      ))}
    </div>
  );
}

const PREMIUM_TAG: GameTag = { label: 'Premium', Icon: Crown, className: 'bg-accent/20 text-accent' };

const SOLO_GAMES: GameCardData[] = [
  {
    id:    'cards',
    href:  '/games/cards',
    Icon:  Layers3,
    title: 'Flashcard',
    desc:  '30 tagacha kartani suring: o‘ngga — bilaman, chapga — bilmayman. Eng past SRS darajadagi so‘zlar birinchi chiqadi.',
    mobileDesc: 'Suring: bilaman yoki bilmayman',
    gradient: 'from-sky-500 to-indigo-700',
    border:   'hover:border-sky-500/60',
    glow:     'hover:shadow-[0_0_20px_rgba(59,130,246,0.35)]',
    tag: PRACTICE_TAG,
  },
  {
    id:    'mixed',
    href:  '/games/mixed',
    Icon:  Shuffle,
    title: 'Aralash mashq',
    desc:  '20 ta raund — har raundda variantli test, mos juftliklar yoki yozish tasodifiy tushadi. Sozlash yo‘q, shunchaki boshlang.',
    mobileDesc: 'Test, juftlik va yozish',
    gradient: 'from-indigo-500 to-violet-700',
    border:   'hover:border-indigo-500/60',
    glow:     'hover:shadow-[0_0_20px_rgba(99,102,241,0.4)]',
    tag: { label: 'Asosiy mashq', Icon: Star, className: 'bg-indigo-500/20 text-indigo-300' },
  },
  {
    id:    'test',
    href:  '/games/test',
    Icon:  ListChecks,
    title: 'Variantli test',
    desc:  'Savoldagi yaponcha so‘zga to‘rtta variantdan to‘g‘ri ma’noni tanlang. Tezkor va qulay takrorlash usuli.',
    mobileDesc: 'To‘g‘ri javobni tanlang',
    gradient: 'from-emerald-500 to-emerald-800',
    border:   'hover:border-emerald-500/60',
    glow:     'hover:shadow-[0_0_20px_rgba(45,122,71,0.35)]',
    tag: SRS_TAG,
  },
  {
    id:    'match',
    href:  '/games/match',
    Icon:  Link2,
    title: 'Mos juftliklar',
    desc:  'Yaponcha so‘zlar va ularning o‘zbekcha tarjimalarini bir-biriga moslab doskani tozalang.',
    mobileDesc: 'So‘z va ma’noni ulang',
    gradient: 'from-stone-500 to-stone-800',
    border:   'hover:border-stone-500/60',
    glow:     'hover:shadow-[0_0_20px_rgba(115,108,100,0.3)]',
    tag: PRACTICE_TAG,
  },
  {
    id:    'write',
    href:  '/games/write',
    Icon:  PenLine,
    title: 'Yozish amaliyoti',
    desc:  'O‘zbekcha ma’nosini ko‘rib, yaponchasini yozing — kanji, hiragana yoki katakana. Xotirani eng chuqur sinaydi.',
    mobileDesc: 'So‘zni eslab yozing',
    gradient: 'from-red-500 to-red-900',
    border:   'hover:border-red-500/60',
    glow:     'hover:shadow-[0_0_20px_rgba(166,186,87,0.35)]',
    tag: { label: 'SRS uchun eng yaxshisi', className: 'bg-red-500/20 text-red-300' },
  },
  {
    id:    'shooter',
    href:  '/games/shooter',
    Icon:  Rocket,
    title: 'Kosmik otishma',
    desc:  'Sayyora bo‘lib suzib yurgan to‘g‘ri javoblarni vaqt tugashidan oldin otib portlating!',
    mobileDesc: 'Tezkor javob bering',
    gradient: 'from-amber-400 to-yellow-700',
    border:   'hover:border-amber-500/60',
    glow:     'hover:shadow-[0_0_20px_rgba(151,172,70,0.35)]',
    tag: { label: 'XP beriladi', Icon: Flame, className: 'bg-amber-500/20 text-amber-300' },
  },
  {
    id:    'blocks',
    href:  '/games/blocks',
    Icon:  Blocks,
    title: 'Blok jumboq',
    desc:  'Shakllarni tarmoqqa joylab qatorlarni tozalang. Har yangi to‘plam uchun so‘z savoliga javob berasiz.',
    mobileDesc: 'Qatorlarni tozalang',
    gradient: 'from-emerald-500 to-teal-800',
    border:   'hover:border-emerald-500/60',
    glow:     'hover:shadow-[0_0_20px_rgba(45,122,71,0.35)]',
    tag: { label: 'XP beriladi', Icon: Sparkles, className: 'bg-emerald-500/20 text-emerald-300' },
  },
];

/** Shown first on mobile, above the full list. */
const RECOMMENDED_HREFS = ['/games/cards', '/games/blocks'];
const RECOMMENDED_GAMES = RECOMMENDED_HREFS
  .map((href) => SOLO_GAMES.find((game) => game.href === href))
  .filter((game): game is GameCardData => Boolean(game));
const OTHER_GAMES = SOLO_GAMES.filter((game) => !RECOMMENDED_HREFS.includes(game.href));

// The tour only visits games every learner can open.
const TOUR_GAMES = SOLO_GAMES.filter((game) => !isGameLocked(game.href));
const GAME_TOUR_STEPS: SpotlightStep[] = TOUR_GAMES.map((game, index) => ({
  selector: `[data-tour="game-${game.id}"]`,
  title: game.title,
  description: index === TOUR_GAMES.length - 1
    ? `${game.desc} Qo‘llanma tugagach, o‘ynash uchun istalgan o‘yin kartasini bosing.`
    : game.desc,
}));

const LOCKED_GAMES: { Icon: LucideIcon; title: string; desc: string; gradient: string }[] = [
  {
    Icon:  Swords,
    title: 'Dual jangi (Online)',
    desc:  "Do‘stlaringiz yoki tasodifiy raqiblar bilan real vaqtda so‘z boyligi bo‘yicha kurashing.",
    gradient: 'from-purple-500 to-indigo-800',
  },
  {
    Icon:  Timer,
    title: 'Kanji poygasi',
    desc:  "Tezkor vaqt ichida kanjilarning to‘g‘ri o‘qilishi va yozilishini aniqlash poygasi.",
    gradient: 'from-fuchsia-500 to-pink-800',
  },
  {
    Icon:  Users,
    title: 'Guruhli viktorina',
    desc:  "Bir vaqtning o‘zida ko‘plab o‘yinchilar ishtirokidagi jonli, qiziqarli so‘z turnirlari.",
    gradient: 'from-cyan-500 to-blue-800',
  },
];

const container = {
  hidden: {},
  show:   { transition: { staggerChildren: 0.08 } },
};

export default function GamesPage() {
  // Hooks stay at the top level — this used to be called inside the .map()
  // callback below, which only worked because the list length never changes.
  const { user, isAuthenticated, entitlements, refreshUser } = useAuth();
  const locked = (game: GameCardData) => isGameLocked(game.href, user?.role);
  const { openPremium } = usePremiumSheet();
  const needsPremium = (game: GameCardData) =>
    isAuthenticated && isPremiumGame(game.href) && !entitlements?.isPremium && user?.role !== 'ADMIN';
  const gameLimit = entitlements?.limits.dailyGames ?? null;
  const gameQuotaExhausted = Boolean(
    isAuthenticated &&
    entitlements &&
    !entitlements.isPremium &&
    gameLimit !== null &&
    entitlements.usage.gamesToday >= gameLimit,
  );

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  // ?source=kanji&set=N5 (or set=category&category=<id>) keeps the choice shareable.
  const [source, setSource] = useState<'words' | 'kanji'>('words');
  const [kanjiSet, setKanjiSet] = useState<KanjiSetKey>('saved');
  const [kanjiCategory, setKanjiCategory] = useState<string | null>(null);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get('source') === 'kanji') setSource('kanji');
    const set = p.get('set') as KanjiSetKey | null;
    const cat = p.get('category');
    if (cat) setKanjiCategory(cat);
    if (set && KANJI_SET_KEYS.includes(set) && (set !== 'category' || cat)) setKanjiSet(set);
  }, []);
  const syncUrl = (next: { source: 'words' | 'kanji'; set: KanjiSetKey }) => {
    const p = new URLSearchParams();
    if (next.source === 'kanji') {
      p.set('source', 'kanji');
      p.set('set', next.set);
      if (next.set === 'category' && kanjiCategory) p.set('category', kanjiCategory);
    }
    window.history.replaceState(null, '', p.toString() ? `/games?${p}` : '/games');
  };
  const changeSource = (next: 'words' | 'kanji') => { setSource(next); syncUrl({ source: next, set: kanjiSet }); };
  const changeKanjiSet = (next: KanjiSetKey) => { setKanjiSet(next); syncUrl({ source: 'kanji', set: next }); };
  const isKanji = source === 'kanji';

  /** A spent daily allowance or a Premium game opens the Premium sheet instead. */
  const openGame = (event: MouseEvent<HTMLAnchorElement>, game: GameCardData) => {
    if (!gameQuotaExhausted && !needsPremium(game)) return;
    event.preventDefault();
    openPremium('games');
  };

  useEffect(() => {
    if (!entitlements || sessionStorage.getItem('show-game-premium-prompt') !== '1') return;
    sessionStorage.removeItem('show-game-premium-prompt');
    if (!entitlements.isPremium) openPremium('games');
  }, [entitlements, openPremium]);

  return (
    <div className="page-container max-sm:px-0 py-5 sm:py-10 pb-24 sm:pb-10 animate-fade-in">
      <SectionTour tourKey="games" steps={GAME_TOUR_STEPS} completionLabel="O‘yinni tanlash" />
      {/* Header */}
      <div className="hidden text-center mb-12 sm:block">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10
                        border border-primary/20 text-primary text-sm font-medium mb-3 sm:mb-5">
          <Gamepad2 size={15} />
          {"O‘yinlar markazi"}
          <Sparkles size={13} className="animate-pulse" />
        </div>
        <h1 className="text-4xl font-extrabold text-text-primary mb-3">
          {"O‘yiningizni tanlang"}
        </h1>
        <p className="text-base text-text-secondary max-w-md mx-auto font-medium">
          O‘yin tanlang va darhol boshlang.
        </p>
        <div className="mt-6">
          <SourceSwitch source={source} onChange={changeSource} />
        </div>
        {!isAuthenticated && (
          <p className="mt-4 text-sm text-text-muted">
            <Link href="/auth/login" className="text-primary hover:underline">{"Tizimga kiring"}</Link>
            {' '}{"taraqqiyotni saqlash va reytingda ko‘tarilish uchun."}
          </p>
        )}
      </div>

      <div className="mb-6 sm:hidden">
        <div className="mb-6 flex items-center gap-2 text-text-primary">
          <Gamepad2 size={18} className="text-primary" />
          <h2 className="text-[15px] font-extrabold">O‘yinlar</h2>
        </div>
        <h1 className="max-w-[250px] text-[27px] font-extrabold leading-[1.08] tracking-tight text-text-primary">
          Qisqa mashq,
          <br />
          katta natija.
        </h1>
        <p className="mt-2 text-[13px] font-medium text-text-secondary">
          O‘yin tanlang va darhol boshlang.
        </p>
        <div className="mt-4">
          <SourceSwitch source={source} onChange={changeSource} />
        </div>
      </div>

      {/* Free accounts see what is left of today before picking a game. */}
      {isAuthenticated && <QuotaBar kind="games" className="max-w-md mx-auto mb-7 sm:mb-10" />}

      {isKanji && (
        <div className="mb-14">
          <div className="hidden sm:flex items-center gap-2.5 mb-6 border-b border-border/40 pb-2">
            <User size={18} className="text-primary" />
            <h2 className="text-2xl font-bold text-text-primary">Yakka o&lsquo;yinchi rejimi</h2>
          </div>
          <KanjiGamesSection
            isAuthenticated={isAuthenticated}
            setKey={kanjiSet}
            categoryId={kanjiCategory}
            onSetChange={changeKanjiSet}
            quotaExhausted={gameQuotaExhausted}
            onQuotaExceeded={() => openPremium('games')}
          />
        </div>
      )}

      {/* Mobile layout: one recommendation followed by the complete compact list. */}
      <div className={cn('sm:hidden', isKanji && 'hidden')}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[16px] font-extrabold text-text-primary">Tavsiya etiladi</h2>
        </div>

        <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-1 gap-2.5">
          {RECOMMENDED_GAMES.map((game) => (
            <MobileGameCard
              key={game.id}
              game={game}
              isAuthenticated={isAuthenticated}
              locked={locked(game)}
              onSelect={(event) => openGame(event, game)}
            />
          ))}
        </motion.div>

        <h2 className="mb-3 mt-7 text-[16px] font-extrabold text-text-primary">Barcha mashqlar</h2>
        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 gap-2.5"
        >
          {OTHER_GAMES.map((game) => (
            <MobileGameCard
              key={game.id}
              game={game}
              isAuthenticated={isAuthenticated}
              locked={locked(game)}
              onSelect={(event) => openGame(event, game)}
            />
          ))}
        </motion.div>
      </div>

      {/* SECTION 1: YAKKA O'YINCHI (SOLO MODE) */}
      <div className={cn('hidden mb-14', !isKanji && 'sm:block')}>
        <div className="flex items-center gap-2.5 mb-4 sm:mb-6 border-b border-border/40 pb-2">
          <User size={18} className="text-primary" />
          <h2 className="text-[17px] sm:text-2xl font-bold text-text-primary">Yakka o&lsquo;yinchi rejimi</h2>
        </div>

        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-5"
        >
          {/* Every finished mode is open to every signed-in learner. The free
              tier caps how MANY sessions a day, not which games — see /premium. */}
          {SOLO_GAMES.map((game) => (
            <DesktopGameCard
              key={game.id}
              game={game}
              isAuthenticated={isAuthenticated}
              locked={locked(game)}
              premiumTag={needsPremium(game) ? PREMIUM_TAG : null}
              onSelect={(event) => openGame(event, game)}
            />
          ))}
        </motion.div>
      </div>

      {/* SECTION 2: KO'P O'YINCHILI VA ONLINE (MULTIPLAYER & ONLINE) */}
      <div className="hidden sm:block">
        <div className="flex items-center gap-2.5 mb-6 border-b border-border/40 pb-2">
          <Swords size={20} className="text-text-muted" />
          <h2 className="text-2xl font-bold text-text-primary">Do&lsquo;stlar bilan o&lsquo;ynash</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {LOCKED_GAMES.map((game) => (
            <div
              key={game.title}
              className="relative card-glass p-6 flex flex-col gap-4 border-dashed border-border bg-surface/20 opacity-60 select-none h-full overflow-hidden"
            >
              <span className="absolute top-4 right-4 bg-surface-2 border border-border/40 text-text-muted text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <Lock size={10} />
                Tez orada
              </span>

              <GameIcon Icon={game.Icon} gradient={game.gradient} muted />

              <div className="flex-1">
                <h3 className="text-lg font-bold text-text-muted mb-1.5">{game.title}</h3>
                <p className="text-xs text-text-muted leading-relaxed font-medium">{game.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom tip */}
      <div className="hidden sm:flex mt-14 card-glass p-5 items-start gap-3.5 max-w-2xl mx-auto">
        <span className="w-9 h-9 rounded-xl bg-accent/15 border border-accent/30 flex items-center
                         justify-center text-accent shrink-0">
          <Lightbulb size={18} />
        </span>
        <div>
          <p className="text-sm font-semibold text-text-primary mb-1">{"O‘yinlarda SRS qanday ishlaydi?"}</p>
          <p className="text-sm text-text-muted">
            {"Har bir to‘g‘ri javob so‘zni 1-darajadan (1 daqiqa) 5-darajagacha (14 kun) ko‘taradi. Noto‘g‘ri javoblar esa so‘zlarni darhol takrorlash ro‘yxatiga qaytaradi. Bu tizim sizga so‘zlarni aynan esdan chiqarish arafasida eslatib turadi."}
          </p>
        </div>
      </div>

    </div>
  );
}
