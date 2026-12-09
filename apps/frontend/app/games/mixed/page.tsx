'use client';

import { Suspense, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Play, AlertCircle, Loader2, Shuffle, ListChecks, Link2, PenLine,
  type LucideIcon,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { MixedGame } from '@/components/games/MixedGame';
import { GameRunner } from '@/components/games/GameRunner';
import { UpgradeNotice, QuotaBar } from '@/components/premium/UpgradeNotice';
import { useAuth } from '@/context/AuthContext';

/**
 * The combined review mode.
 *
 * Deliberately has no setup screen: no topic picker, no length picker, no
 * SRS-only toggle. One button, then 20 server-dealt rounds. Everything that
 * would otherwise be a setting is decided by the backend. ?review=1 is the
 * dashboard's unlimited review run.
 */
export default function MixedGamePage() {
  return (
    <Suspense fallback={null}>
      <GameRunner
        gameType="MIXED"
        wordsLimit={20}
        autoStart={false}
        chip={{ kind: 'star', label: 'To‘g‘ri raundlar' }}
        renderSetup={(s) => (
          <Intro
            isLoading={s.isLoading}
            error={s.error}
            quotaExceeded={s.quotaExceeded}
            reviewOnly={s.dueOnly}
            onStart={() => s.onStart({ gameType: 'MIXED', dueOnly: s.dueOnly })}
          />
        )}
        renderGame={(session, onComplete, onProgress) => (
          <MixedGame session={session} onComplete={onComplete} onProgress={onProgress} />
        )}
        resultNote={(result) => (result.answerStats ? 'Juftlik moslash natijaga va SRSga ta’sir qilmaydi.' : undefined)}
      />
    </Suspense>
  );
}

function Intro({
  isLoading, error, quotaExceeded, reviewOnly, onStart,
}: {
  isLoading: boolean;
  error: string | null;
  quotaExceeded: boolean;
  reviewOnly: boolean;
  onStart: () => void;
}) {
  const router = useRouter();
  const { isPremium } = useAuth();

  // Free learners on a phone go back to the hub, where the Premium sheet explains the limit.
  useEffect(() => {
    if (isPremium || !quotaExceeded || !window.matchMedia('(max-width: 639px)').matches) return;
    sessionStorage.setItem('show-game-premium-prompt', '1');
    router.replace('/games');
  }, [isPremium, quotaExceeded, router]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-md mx-auto text-center"
    >
      <div className="w-20 h-20 mx-auto mb-5 rounded-3xl bg-gradient-to-br from-indigo-500 to-violet-700
                      ring-1 ring-inset ring-white/20 shadow-lg flex items-center justify-center">
        <Shuffle size={36} strokeWidth={2} className="text-white drop-shadow-sm" />
      </div>
      <h1 className="text-3xl font-extrabold text-text-primary mb-2">
        {reviewOnly ? 'Bugungi takrorlash' : 'Aralash mashq'}
      </h1>
      <p className="text-text-secondary mb-8 leading-relaxed">
        {reviewOnly
          ? "Navbatdagi har bir so‘z bir marta mashq qilinadi. Bu SRS sessiyasi cheksiz."
          : "20 ta raund. Har raundda uchta o‘yindan biri tasodifiy tushadi — variantli test, mos juftliklar yoki yozish amaliyoti."}
      </p>

      <div className="card-glass p-5 mb-6 space-y-4 text-left">
        <Rule
          Icon={ListChecks}
          tint="bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
          title="Variantli test"
          desc="To‘rtta variantdan to‘g‘ri ma’noni tanlang."
        />
        <Rule
          Icon={Link2}
          tint="bg-stone-500/15 text-stone-300 border-stone-500/30"
          title="Mos juftliklar"
          desc="3 ta jon beriladi. Jonlar tugasa, o‘sha raund topilgan juftliklar bilan birga hisobga olinmaydi."
        />
        <Rule
          Icon={PenLine}
          tint="bg-red-500/15 text-red-400 border-red-500/30"
          title="Yozish amaliyoti"
          desc="O‘zbekcha ma’nosidan yaponchasini yozing."
        />
      </div>

      {!reviewOnly && <QuotaBar kind="games" className="mb-5 text-left" />}

      {error && (
        quotaExceeded ? (
          <div className="mb-5 text-left">
            <UpgradeNotice message={error} reason="games" />
          </div>
        ) : (
          <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-danger/10
                          border border-danger/30 text-danger text-sm text-left">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )
      )}

      <button
        onClick={onStart}
        disabled={isLoading || (!reviewOnly && quotaExceeded)}
        className="btn-primary w-full flex items-center justify-center gap-2 py-4 text-base
                   shadow-glow disabled:opacity-60"
      >
        {isLoading ? (
          <>
            <Loader2 size={18} className="animate-spin" /> Tayyorlanmoqda…
          </>
        ) : (
          <>
            <Play size={18} /> Boshlash
          </>
        )}
      </button>

      <p className="text-[11px] text-text-muted mt-4">
        {reviewOnly
          ? "Raundlar bugungi navbatga moslanadi; yangi va muddati kelgan so‘zlargina baholanadi."
          : "Raundlar soni va so‘zlar server tomonidan belgilanadi — sozlash talab qilinmaydi."}
      </p>
    </motion.div>
  );
}

function Rule({
  Icon, tint, title, desc,
}: {
  Icon: LucideIcon;
  /** Background / text / border classes matching the round's colour on the games grid. */
  tint: string;
  title: string;
  desc: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${tint}`}>
        <Icon size={16} strokeWidth={2.2} />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold text-text-primary">{title}</p>
        <p className="text-xs text-text-muted leading-relaxed mt-0.5">{desc}</p>
      </div>
    </div>
  );
}
