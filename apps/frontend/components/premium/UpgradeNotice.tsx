'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, Crown, Gamepad2, MessageCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { usePremiumSheet, type PremiumReason } from '@/components/premium/PremiumSheet';

/**
 * What the learner sees when a tier allowance runs out.
 *
 * The backend answers a spent quota with 402 and a message written for the
 * learner, so that text is shown verbatim and this only adds the way forward.
 * Deliberately reassuring rather than pushy: the limits it hits are on games
 * and AI, never on SRS review, and saying so keeps the free tier trustworthy.
 *
 * For free accounts it also opens the Premium sheet once per message, so every
 * 402 in the site shows the same paywall; the card stays as a reminder.
 */
export function UpgradeNotice({
  message,
  className,
  reason = 'library',
}: {
  message: string;
  className?: string;
  /** Which paywall picture and title to show. */
  reason?: PremiumReason;
}) {
  const { isPremium } = useAuth();
  const { openPremium } = usePremiumSheet();

  useEffect(() => {
    if (!isPremium) openPremium(reason, { detail: message });
  }, [isPremium, message, reason, openPremium]);

  // Premium plans must never receive another purchase prompt. Some premium
  // features still have their own high fair-use limits, so keep the server's
  // explanation visible without presenting it as an upgrade opportunity.
  if (isPremium) {
    return (
      <div
        role="alert"
        className={cn(
          'card-glass flex items-start gap-3 border-border/70 bg-surface/70 p-4',
          className,
        )}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2 text-text-muted">
          <AlertCircle size={18} />
        </span>
        <div className="min-w-0">
          <p className="font-bold text-text-primary">Limitga yetildi</p>
          <p className="mt-1 text-sm leading-relaxed text-text-secondary">{message}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'card-glass p-5 border-accent/40 bg-gradient-to-r from-accent/[0.07] to-transparent',
        className,
      )}
    >
      <div className="flex items-start gap-3.5">
        <span className="w-10 h-10 rounded-xl bg-accent/15 border border-accent/30 flex items-center
                         justify-center text-accent shrink-0">
          <Crown size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-text-primary mb-1">Premium imkoniyati</p>
          <p className="text-sm text-text-secondary leading-relaxed">{message}</p>

          <div className="flex flex-wrap items-center gap-3 mt-4">
            <Link
              href="/premium"
              className="btn-primary inline-flex items-center gap-2 text-sm max-sm:w-full max-sm:justify-center"
            >
              <Crown size={15} />
              <span className="sm:hidden">Premium sotib olish</span>
              <span className="hidden sm:inline">Tariflarni ko&rsquo;rish</span>
              <ArrowRight size={14} />
            </Link>
            <Link href="/" className="btn-ghost text-sm max-sm:w-full max-sm:text-center">
              Takrorlashga o&rsquo;tish
            </Link>
          </div>

          <p className="text-[11px] text-text-muted mt-3">
            {"Eslatma: o'rganish o'yinlari va takrorlash (SRS) hech qachon cheklanmaydi."}
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Today's remaining allowance, for free accounts only.
 *
 * Premium users and unlimited quotas render nothing — a progress bar that can
 * never fill is just noise.
 */
export function QuotaBar({ kind, className }: { kind: 'games' | 'ai'; className?: string }) {
  const { entitlements } = useAuth();
  if (!entitlements || entitlements.isPremium) return null;

  const limit =
    kind === 'games' ? entitlements.limits.dailyGames : entitlements.limits.dailyAiMessages;
  if (limit === null) return null;

  const used =
    kind === 'games' ? entitlements.usage.gamesToday : entitlements.usage.aiMessagesToday;
  const left = Math.max(0, limit - used);
  const pct = Math.min(100, (used / limit) * 100);
  const Icon = kind === 'games' ? Gamepad2 : MessageCircle;

  return (
    <div className={cn('card-glass px-4 py-3 flex items-center gap-3', className)}>
      <Icon size={15} className="text-text-muted shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-2 mb-1.5">
          <span className="text-xs font-semibold text-text-secondary">
            {kind === 'games' ? "Bugungi o'yinlar" : 'Bugungi AI xabarlar'}
          </span>
          <span className="text-xs text-text-muted tabular-nums">
            {used}/{limit}
          </span>
        </div>
        <div className="h-1.5 bg-surface-2 rounded-full overflow-hidden">
          <div
            className={cn(
              'h-full rounded-full transition-all',
              left === 0 ? 'bg-danger' : left <= 1 ? 'bg-accent' : 'bg-primary',
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
      <Link
        href="/premium"
        className="text-[11px] font-bold text-accent hover:underline shrink-0 whitespace-nowrap"
      >
        Cheksiz →
      </Link>
    </div>
  );
}
