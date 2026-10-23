'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, Repeat, X } from 'lucide-react';
import { isAxiosError } from 'axios';
import { useAuth } from '@/context/AuthContext';

/**
 * The one Premium paywall of the site, the same as the mobile app's: a picture
 * on top and a sheet that slides up from below (a centred card on wide
 * screens). Pages open it with `usePremiumSheet().openPremium(reason)`; the
 * purchase itself happens on /premium through the Telegram bot.
 */
export type PremiumReason = 'games' | 'ai' | 'jlpt' | 'images' | 'profile' | 'library' | 'share' | 'premium';

// The picture for each reason is public/premium/<reason>.webp
// (docs/PREMIUM_OYNA_TAKLIF.md §4); replacing a file updates the art.
const COPY: Record<PremiumReason, { title: string; detail: string }> = {
  games: { title: 'Cheksiz o‘ynang', detail: 'Blok jumboq Premium bilan ochiladi. O‘rganish o‘yinlari esa doim bepul.' },
  ai: { title: 'Sensei bilan ko‘proq gaplashing', detail: 'Bugungi bepul AI javoblari tugadi. Premium bilan kuniga ko‘proq suhbatlashing.' },
  jlpt: { title: 'JLPT’ga tayyorlaning', detail: 'JLPT sinov imtihonlari Premium bilan ochiladi.' },
  images: { title: 'So‘zlarni rasm bilan yodlang', detail: 'Kartochkaga rasm qo‘yish Premium imkoniyati.' },
  profile: { title: 'Profilingizni bezang', detail: 'Profil rasmi va muqovasi Premium bilan.' },
  library: { title: 'Lug‘atingizni kengaytiring', detail: 'Bepul tarif chegarasiga yetdingiz. Premium bilan ko‘proq mavzu va so‘z saqlaysiz.' },
  share: { title: 'Lug‘atingizni ulashing', detail: 'Mavzu va kitoblarni boshqalarga ochish Premium bilan.' },
  premium: { title: 'KitsuGO Premium', detail: 'Blok jumboq, ko‘proq AI, rasmli kartochkalar va kengroq lug‘at.' },
};

interface Request {
  reason: PremiumReason;
  /** Overrides the default explanation, e.g. with the server's limit message. */
  detail?: string;
  /** Runs when the learner leaves without going to /premium (a gated page goes back). */
  onDismiss?: () => void;
}
interface PremiumSheetValue {
  openPremium: (reason: PremiumReason, options?: Omit<Request, 'reason'>) => void;
  /** Opens the paywall for a 402 answer and reports whether it did. */
  handlePremiumError: (error: unknown, reason: PremiumReason, onDismiss?: () => void) => boolean;
}

const PremiumSheetContext = createContext<PremiumSheetValue | null>(null);

export function usePremiumSheet(): PremiumSheetValue {
  const value = useContext(PremiumSheetContext);
  if (!value) throw new Error('usePremiumSheet must be used inside PremiumSheetProvider');
  return value;
}

/**
 * Closes a Premium-only page to free learners: the sheet opens on arrival and
 * declining it goes back. Admins always pass. Returns whether it is locked.
 */
export function usePremiumGate(reason: PremiumReason, enabled = true): boolean {
  const router = useRouter();
  const { user, isLoading, isPremium } = useAuth();
  const { openPremium } = usePremiumSheet();
  const locked = enabled && !isLoading && !!user && !isPremium && user.role !== 'ADMIN';
  useEffect(() => {
    if (!locked) return;
    openPremium(reason, { onDismiss: () => (window.history.length > 1 ? router.back() : router.push('/')) });
  }, [locked, openPremium, reason, router]);
  return locked;
}

export function PremiumSheetProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null);

  const openPremium = useCallback((reason: PremiumReason, options: Omit<Request, 'reason'> = {}) => {
    setRequest({ reason, ...options });
  }, []);

  const handlePremiumError = useCallback((error: unknown, reason: PremiumReason, onDismiss?: () => void) => {
    if (!isAxiosError(error) || error.response?.status !== 402) return false;
    const detail = (error.response.data as { error?: string } | undefined)?.error;
    openPremium(reason, { detail, onDismiss });
    return true;
  }, [openPremium]);

  const dismiss = useCallback(() => {
    const onDismiss = request?.onDismiss;
    setRequest(null);
    onDismiss?.();
  }, [request]);

  const value = useMemo(() => ({ openPremium, handlePremiumError }), [openPremium, handlePremiumError]);

  return (
    <PremiumSheetContext.Provider value={value}>
      {children}
      <Paywall request={request} onClose={dismiss} onUpgrade={() => setRequest(null)} />
    </PremiumSheetContext.Provider>
  );
}

function Paywall({ request, onClose, onUpgrade }: { request: Request | null; onClose: () => void; onUpgrade: () => void }) {
  const reason = request?.reason ?? 'premium';
  const copy = COPY[reason];

  useEffect(() => {
    if (!request) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [request, onClose]);

  return (
    <AnimatePresence>
      {request && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-stone-950/50 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="premium-sheet-title"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 38, mass: 0.9 }}
            onClick={(event) => event.stopPropagation()}
            className="relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-b from-[#A9CC63] via-[#82A942] to-[#5E7F2A]
                       sm:h-auto sm:max-h-[92vh] sm:max-w-md sm:rounded-[28px] sm:shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Yopish"
              className="absolute left-3 top-[calc(10px+env(safe-area-inset-top))] z-10 grid h-11 w-11 place-items-center rounded-full text-white hover:bg-white/15"
            >
              <X size={28} />
            </button>

            <h2
              id="premium-sheet-title"
              className="mt-[calc(64px+env(safe-area-inset-top))] px-7 text-center text-[28px] font-black uppercase leading-[1.1] tracking-tight text-white sm:mt-14"
            >
              {copy.title}
            </h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/premium/${reason}.webp`}
              alt=""
              className="mx-auto -mb-6 mt-2 min-h-0 w-full max-w-[340px] flex-1 object-contain sm:h-56 sm:flex-none"
            />

            <div className="relative rounded-t-[32px] bg-surface px-5 pb-[calc(22px+env(safe-area-inset-bottom))] pt-6 sm:rounded-b-[28px]">
              <p className="text-[21px] font-extrabold leading-snug text-text-primary">{request.detail ?? copy.detail}</p>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="relative flex min-h-[128px] flex-col justify-between rounded-[20px] bg-[#C9C6C0] p-3.5 text-white">
                  <span className="absolute -top-2.5 left-2.5 rounded-full bg-primary-hover px-2.5 py-0.5 text-[11px] font-extrabold">
                    Hozirgi tarif
                  </span>
                  <span className="text-xl font-black">Bepul</span>
                  <Heart size={32} className="self-center" />
                  <span className="text-[13px] font-bold">Asosiy o‘rganish</span>
                </div>
                <div className="flex min-h-[128px] flex-col justify-between rounded-[20px] bg-gradient-to-br from-[#A9CC63] to-[#5E7F2A] p-3.5 text-white shadow-[0_6px_18px_rgba(94,127,42,0.35)]">
                  <span className="text-xl font-black">Premium</span>
                  <Heart size={32} className="self-center fill-white" />
                  <span className="text-[13px] font-bold">To‘liq imkoniyat</span>
                </div>
              </div>

              <Link
                href="/premium"
                onClick={onUpgrade}
                className="btn-primary mt-4 flex min-h-[56px] w-full items-center justify-center rounded-2xl border-b-4 border-primary-hover text-[18px] font-black"
              >
                Premiumga o‘tish
              </Link>
              <button type="button" onClick={onClose} className="mt-2 w-full py-2 text-[15px] font-bold text-text-secondary">
                Hozir emas
              </button>
              <p className="mt-1 flex items-center justify-center gap-1.5 text-xs text-text-muted">
                <Repeat size={13} /> O‘rganish o‘yinlari va takrorlash doim bepul.
              </p>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
