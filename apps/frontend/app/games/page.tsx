'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight, ChevronRight, Lock, Swords, Sparkles, Shuffle, ListChecks, Link2, PenLine, Layers3,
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

interface GameTag {
  label: string;
  Icon?: LucideIcon;
  className: string;
}

interface GameCard {
  href: string;
  Icon: LucideIcon;
  title: string;
  desc: string;
  mobileDesc: string;
  /** Tailwind gradient stops for the icon tile. */
  gradient: string;
  border: string;
  glow: string;
  tag?: GameTag;
}

const PREMIUM_TAG: GameTag = { label: 'Premium', Icon: Crown, className: 'bg-accent/20 text-accent' };

const SOLO_GAMES: GameCard[] = [
  {
    href:  '/games/cards',
    Icon:  Layers3,
    title: 'Flashcard',
    desc:  "30 tagacha kartani suring: o'ngga — bilaman, chapga — bilmayman. Eng past SRS darajadagi so'zlar birinchi chiqadi.",
    mobileDesc: "Suring: bilaman yoki bilmayman",
    gradient: 'from-sky-500 to-indigo-700',
    border:   'hover:border-sky-500/60',
    glow:     'hover:shadow-[0_0_20px_rgba(59,130,246,0.35)]',
    tag: { label: 'Yangi', Icon: Sparkles, className: 'bg-sky-500/20 text-sky-300' },
  },
  {
    href:  '/games/mixed',
    Icon:  Shuffle,
    title: 'Aralash mashq',
    desc:  "20 ta raund — har raundda test, juftlik moslash yoki yozish tasodifiy tushadi. Sozlash yo'q, shunchaki boshlang.",
    mobileDesc: 'Test, juftlik va yozish',
    gradient: 'from-indigo-500 to-violet-700',
    border:   'hover:border-indigo-500/60',
    glow:     'hover:shadow-[0_0_20px_rgba(99,102,241,0.4)]',
    tag: { label: 'Asosiy mashq', Icon: Star, className: 'bg-indigo-500/20 text-indigo-300' },
  },
  {
    href:  '/games/test',
    Icon:  ListChecks,
    title: 'Variantli test',
    desc:  "Savoldagi yaponcha so'zga to'rtta variantdan to'g'ri ma'noni tanlang. Tezkor va qulay takrorlash usuli.",
    mobileDesc: "To'g'ri javobni tanlang",
    gradient: 'from-emerald-500 to-emerald-800',
    border:   'hover:border-emerald-500/60',
    glow:     'hover:shadow-[0_0_20px_rgba(45,122,71,0.35)]',
    tag: { label: 'Eng mashhur', className: 'bg-emerald-500/20 text-emerald-300' },
  },
  {
    href:  '/games/match',
    Icon:  Link2,
    title: 'Mos juftliklar',
    desc:  "Yaponcha so'zlar va ularning o'zbekcha tarjimalarini bir-biriga moslab doskani tozalang.",
    mobileDesc: "So'z va ma'noni ulang",
    gradient: 'from-stone-500 to-stone-800',
    border:   'hover:border-stone-500/60',
    glow:     'hover:shadow-[0_0_20px_rgba(115,108,100,0.3)]',
    tag: {
      label: "SRS'ga ta'sir qilmaydi",
      className: 'bg-amber-500/10 text-amber-400 border border-amber-500/30',
    },
  },
  {
    href:  '/games/write',
    Icon:  PenLine,
    title: 'Yozish amaliyoti',
    desc:  "O'zbekcha ma'nosini ko'rib, yaponchasini yozing — kanji, hiragana yoki katakana. Xotirani eng chuqur sinaydi.",
    mobileDesc: "So'zni eslab yozing",
    gradient: 'from-red-500 to-red-900',
    border:   'hover:border-red-500/60',
    glow:     'hover:shadow-[0_0_20px_rgba(166,186,87,0.35)]',
    tag: { label: 'SRS uchun eng yaxshisi', className: 'bg-red-500/20 text-red-300' },
  },
  {
    href:  '/games/shooter',
    Icon:  Rocket,
    title: 'Kosmik otishma',
    desc:  "Asteroid bo'lib suzib yurgan to'g'ri javoblarni vaqt tugashidan oldin otib portlating!",
    mobileDesc: 'Tezkor javob bering',
    gradient: 'from-amber-400 to-yellow-700',
    border:   'hover:border-amber-500/60',
    glow:     'hover:shadow-[0_0_20px_rgba(151,172,70,0.35)]',
    tag: { label: "XP beriladi", Icon: Flame, className: 'bg-amber-500/20 text-amber-300' },
  },
  {
    href:  '/games/blocks',
    Icon:  Blocks,
    title: 'Blok jumboq',
    desc:  "Shakllarni tarmoqqa joylab qatorlarni tozalang. Har yangi to'plam uchun so'z savoliga javob berasiz.",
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
  .filter((game): game is GameCard => Boolean(game));
const OTHER_GAMES = SOLO_GAMES.filter((game) => !RECOMMENDED_HREFS.includes(game.href));

// The tour only visits games every learner can open.
const TOUR_GAMES = SOLO_GAMES.filter((game) => !isGameLocked(game.href));
const GAME_TOUR_STEPS: SpotlightStep[] = TOUR_GAMES.map((game, index) => ({
  selector: `[data-tour="game-${game.href.split('/').pop()}"]`,
  title: game.title,
  description: index === TOUR_GAMES.length - 1
    ? `${game.desc} Qo‘llanma tugagach, o‘ynash uchun istalgan o‘yin kartasini bosing.`
    : game.desc,
}));

const LOCKED_GAMES: { Icon: LucideIcon; title: string; desc: string; gradient: string }[] = [
  {
    Icon:  Swords,
    title: 'Dual jangi (Online)',
    desc:  "Do'stlaringiz yoki tasodifiy raqiblar bilan real vaqtda so'z boyligi bo'yicha kurashing.",
    gradient: 'from-purple-500 to-indigo-800',
  },
  {
    Icon:  Timer,
    title: 'Kanji poygasi',
    desc:  "Tezkor vaqt ichida kanjilarning to'g'ri o'qilishi va yozilishini aniqlash poygasi.",
    gradient: 'from-fuchsia-500 to-pink-800',
  },
  {
    Icon:  Users,
    title: 'Guruhli viktorina',
    desc:  "Bir vaqtning o'zida ko'plab o'yinchilar ishtirokidagi jonli, qiziqarli so'z turnirlari.",
    gradient: 'from-cyan-500 to-blue-800',
  },
];

const container = {
  hidden: {},
  show:   { transition: { staggerChildren: 0.08 } },
};
const item = {
  hidden: { opacity: 0, y: 16 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } },
};

/**
 * The gradient tile every card leads with.
 *
 * `muted` is for cards that cannot be opened (admin-only, or not built yet) —
 * same shape and colour, just drained, so the grid still reads as one set.
 */
function GameIcon({
  Icon, gradient, muted = false,
}: {
  Icon: LucideIcon;
  gradient: string;
  muted?: boolean;
}) {
  return (
    <div
      className={cn(
        'relative w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center',
        'bg-gradient-to-br ring-1 ring-inset ring-white/20',
        gradient,
        'max-sm:h-11 max-sm:w-11 max-sm:rounded-[13px] max-sm:bg-none max-sm:bg-white/15 max-sm:ring-white/30 max-sm:shadow-none',
        muted
          ? 'grayscale opacity-40'
          : 'shadow-lg group-hover:scale-105 group-hover:-rotate-3 transition-transform duration-200',
      )}
    >
      <Icon size={22} strokeWidth={2} className="text-white drop-shadow-sm" />
    </div>
  );
}

function TagChip({ tag }: { tag: GameTag }) {
  return (
    <span
      className={cn(
        'absolute top-4 right-4 badge-chip text-[10px] font-bold px-2 py-0.5 max-sm:hidden',
        'inline-flex items-center gap-1',
        tag.className,
      )}
    >
      {tag.Icon && <tag.Icon size={11} strokeWidth={2.5} />}
      {tag.label}
    </span>
  );
}

function SoonChip({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-border/40 bg-surface-2 px-2.5 py-0.5',
        'text-[10px] font-bold text-text-muted',
        className,
      )}
    >
      <Lock size={10} />
      Tez orada
    </span>
  );
}

function MobileGameCard({
  game,
  isAuthenticated,
  locked,
  quotaExhausted,
  onQuotaExceeded,
}: {
  game: GameCard;
  isAuthenticated: boolean;
  /** Still being built — shown, but not playable. */
  locked: boolean;
  quotaExhausted: boolean;
  onQuotaExceeded: () => void;
}) {
  if (locked) {
    return (
      <motion.div variants={item}>
        <div
          aria-disabled="true"
          className="relative flex min-h-[72px] select-none items-center gap-3 overflow-hidden rounded-[17px]
                     border border-dashed border-border bg-surface/40 p-3 opacity-70"
        >
          <GameIcon Icon={game.Icon} gradient={game.gradient} muted />
          <div className="min-w-0 flex-1">
            <h3 className="mb-0.5 text-sm font-extrabold text-text-muted">{game.title}</h3>
            <p className="text-xs font-medium leading-relaxed text-text-muted">{game.mobileDesc}</p>
          </div>
          <SoonChip className="shrink-0" />
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div variants={item}>
      <Link
        data-tour={`game-${game.href.split('/').pop()}`}
        href={isAuthenticated ? game.href : '/auth/login'}
        aria-haspopup={quotaExhausted ? 'dialog' : undefined}
        onClick={(event) => {
          if (!quotaExhausted) return;
          event.preventDefault();
          onQuotaExceeded();
        }}
        className={cn(
          'group relative flex min-h-[72px] items-center gap-3 overflow-hidden rounded-[17px] p-3 text-white shadow-sm',
          'bg-gradient-to-br transition-transform active:scale-[0.985]',
          game.gradient,
        )}
      >
        <game.Icon
          size={64}
          strokeWidth={1.5}
          aria-hidden="true"
          className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 rotate-[-8deg] text-white/10 blur-[0.6px]"
        />

        <GameIcon Icon={game.Icon} gradient={game.gradient} />

        <div className="relative z-[1] min-w-0 flex-1">
          <h3 className="mb-0.5 text-sm font-extrabold text-white">{game.title}</h3>
          <p className="text-xs font-medium leading-relaxed text-white/85">{game.mobileDesc}</p>
        </div>

        {isAuthenticated ? (
          <ChevronRight size={18} strokeWidth={2.3} className="relative z-[1] shrink-0 text-white/90" />
        ) : (
          <Lock size={15} className="relative z-[1] shrink-0 text-white/90" />
        )}
      </Link>
    </motion.div>
  );
}

export default function GamesPage() {
  // Hooks stay at the top level — this used to be called inside the .map()
  // callback below, which only worked because the list length never changes.
  const { user, isAuthenticated, entitlements, refreshUser } = useAuth();
  const locked = (game: GameCard) => isGameLocked(game.href, user?.role);
  const { openPremium } = usePremiumSheet();
  const needsPremium = (game: GameCard) =>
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
          {"O'yinlar markazi"}
          <Sparkles size={13} className="animate-pulse" />
        </div>
        <h1 className="text-4xl font-extrabold text-text-primary mb-3">
          {"O'yiningizni tanlang"}
        </h1>
        <p className="text-base text-text-secondary max-w-md mx-auto font-medium">
          {"Saqlangan barcha so'zlarni o'yinlarda mashq qiling. Blok jumboq XP beradi, tangalar esa JLPT testlarida olinadi."}
        </p>
        {!isAuthenticated && (
          <p className="mt-4 text-sm text-text-muted">
            <Link href="/auth/login" className="text-primary hover:underline">{"Tizimga kiring"}</Link>
            {' '}{"taraqqiyotni saqlash va reytingda ko'tarilish uchun."}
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
      </div>

      {/* Free accounts see what is left of today before picking a game. */}
      {isAuthenticated && <QuotaBar kind="games" className="max-w-md mx-auto mb-7 sm:mb-10" />}

      {/* Mobile layout: one recommendation followed by the complete compact list. */}
      <div className="sm:hidden">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[16px] font-extrabold text-text-primary">Tavsiya etiladi</h2>
        </div>

        <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-1 gap-2.5">
          {RECOMMENDED_GAMES.map((game) => (
            <MobileGameCard
              key={game.href}
              game={game}
              isAuthenticated={isAuthenticated}
              locked={locked(game)}
              quotaExhausted={gameQuotaExhausted || needsPremium(game)}
              onQuotaExceeded={() => openPremium('games')}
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
              key={game.href}
              game={game}
              isAuthenticated={isAuthenticated}
              locked={locked(game)}
              quotaExhausted={gameQuotaExhausted || needsPremium(game)}
              onQuotaExceeded={() => openPremium('games')}
            />
          ))}
        </motion.div>
      </div>

      {/* SECTION 1: YAKKA O'YINCHI (SOLO MODE) */}
      <div className="hidden mb-14 sm:block">
        <div className="flex items-center gap-2.5 mb-4 sm:mb-6 border-b border-border/40 pb-2">
          <User size={18} className="text-primary" />
          <h2 className="text-[17px] sm:text-2xl font-bold text-text-primary">Yakka o&rsquo;yinchi rejimi</h2>
        </div>

        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-5"
        >
          {/* Every finished mode is open to every signed-in learner. The free
              tier caps how MANY sessions a day, not which games — see /premium. */}
          {SOLO_GAMES.map((game) => locked(game) ? (
            <motion.div key={game.href} variants={item}>
              <div
                aria-disabled="true"
                className="relative card-glass p-6 flex flex-col gap-4 h-full select-none overflow-hidden
                           border-dashed border-border bg-surface/20 opacity-60"
              >
                <SoonChip className="absolute top-4 right-4" />
                <GameIcon Icon={game.Icon} gradient={game.gradient} muted />
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-bold text-text-muted mb-1.5">{game.title}</h3>
                  <p className="text-xs text-text-muted leading-relaxed font-medium">{game.desc}</p>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div key={game.href} variants={item}>
              <Link
                data-tour={`game-${game.href.split('/').pop()}`}
                href={isAuthenticated ? game.href : '/auth/login'}
                onClick={(event) => {
                  if (!needsPremium(game)) return;
                  event.preventDefault();
                  openPremium('games');
                }}
                className={cn(
                  'group relative card-glass p-6 flex flex-col gap-4 h-full',
                  'transition-all duration-200 hover:-translate-y-1',
                  'max-sm:min-h-[72px] max-sm:flex-row max-sm:items-center max-sm:gap-3 max-sm:overflow-hidden max-sm:rounded-[17px] max-sm:border-0 max-sm:p-3 max-sm:bg-gradient-to-br max-sm:shadow-sm',
                  game.gradient,
                  game.border, game.glow,
                )}
              >
                <game.Icon
                  size={68}
                  strokeWidth={1.5}
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-1 top-0 hidden rotate-[-9deg] text-white/10 blur-[0.8px] sm:hidden max-sm:block"
                />
                {isAuthenticated ? (
                  needsPremium(game) ? <TagChip tag={PREMIUM_TAG} /> : game.tag && <TagChip tag={game.tag} />
                ) : (
                  <span className="absolute top-4 right-4 text-text-muted">
                    <Lock size={13} />
                  </span>
                )}

                <GameIcon Icon={game.Icon} gradient={game.gradient} />

                <div className="relative z-[1] flex-1 min-w-0">
                  <h3 className="text-sm sm:text-lg font-bold text-white sm:text-text-primary sm:group-hover:text-primary
                                 transition-colors mb-0.5 sm:mb-1.5">
                    {game.title}
                  </h3>
                  <p className="text-xs text-white/85 sm:text-text-secondary leading-relaxed font-medium">
                    <span className="sm:hidden">{game.mobileDesc}</span>
                    <span className="hidden sm:inline">{game.desc}</span>
                  </p>
                </div>

                <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-primary
                                group-hover:gap-2.5 transition-all mt-2">
                  {!isAuthenticated ? "O'ynash uchun tizimga kiring" : needsPremium(game) ? 'Premium bilan ochiladi' : "Hozir o'ynash"}
                  <ArrowRight size={12} />
                </div>
                <ArrowRight size={17} className="relative z-[1] shrink-0 text-white/85 sm:hidden" />
              </Link>
            </motion.div>
          ))}
        </motion.div>
      </div>

      {/* SECTION 2: KO'P O'YINCHILI VA ONLINE (MULTIPLAYER & ONLINE) */}
      <div className="hidden sm:block">
        <div className="flex items-center gap-2.5 mb-6 border-b border-border/40 pb-2">
          <Swords size={20} className="text-text-muted" />
          <h2 className="text-2xl font-bold text-text-primary">Do&rsquo;stlar bilan o&rsquo;ynash</h2>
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
          <p className="text-sm font-semibold text-text-primary mb-1">{"O'yinlarda SRS qanday ishlaydi?"}</p>
          <p className="text-sm text-text-muted">
            {"Har bir to'g'ri javob so'zni 1-darajadan (1 daqiqa) 5-darajagacha (14 kun) ko'taradi. Noto'g'ri javoblar esa so'zlarni darhol takrorlash ro'yxatiga qaytaradi. Bu tizim sizga so'zlarni aynan esdan chiqarish arafasida eslatib turadi."}
          </p>
        </div>
      </div>

    </div>
  );
}
