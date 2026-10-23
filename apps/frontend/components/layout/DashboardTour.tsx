'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, Loader2 } from 'lucide-react';
import api from '@/lib/api';

interface TourStep {
  selector: string;
  title: string;
  description: string;
  desktopOnly?: boolean;
}

interface FocusRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const TOUR_STEPS: TourStep[] = [
  {
    selector: '[data-tour="dashboard-plan"]',
    title: 'Bugungi vazifangiz',
    description: 'Yangi so‘zlar va takrorlashni har kuni shu yerdan boshlaysiz.',
  },
  {
    selector: '[data-tour="nav-dictionary"]',
    title: 'Lug‘at',
    description: 'Yaponcha yoki o‘zbekcha so‘zni qidiring va lug‘atingizga saqlang.',
  },
  {
    selector: '[data-tour="nav-jlpt"]',
    title: 'JLPT tayyorgarlik',
    description: 'N5 dan N1 gacha darajani tanlab, sinov testlari bilan tayyorlaning.',
    desktopOnly: true,
  },
  {
    selector: '[data-tour="nav-library"]',
    title: 'Shaxsiy lug‘atim',
    description: 'Saqlagan so‘zlaringiz va shaxsiy to‘plamlaringiz shu yerda turadi.',
    desktopOnly: true,
  },
  {
    selector: '[data-tour="nav-games"]',
    title: 'Mashqlar va o‘yinlar',
    description: 'O‘rgangan so‘zlarni qisqa mashqlar va o‘yinlarda mustahkamlang.',
  },
  {
    selector: '[data-tour="nav-chat"]',
    title: 'AI suhbat',
    description: 'Darajangizga mos yaponcha suhbatni shu yerdan boshlang.',
  },
  {
    selector: '[data-tour="nav-leaderboard"]',
    title: 'Haftalik reyting',
    description: 'XP to‘plang, boshqa o‘quvchilar bilan bellashing va yuqori ligaga chiqing.',
    desktopOnly: true,
  },
  {
    selector: '[data-tour="nav-tools"]',
    title: 'Uskunalar',
    description: 'Pomodoro taymeri va yapon alifbosi kabi yordamchi vositalar shu yerda.',
    desktopOnly: true,
  },
  {
    selector: '[data-tour="nav-profile"]',
    title: 'Profilim',
    description: 'Maqsadlaringiz, hisob sozlamalari va o‘rganish natijalarini shu yerdan boshqaring.',
  },
];

function findVisibleTarget(selector: string) {
  const matches = Array.from(document.querySelectorAll<HTMLElement>(selector));
  return matches.find((element) => {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
  });
}

export function DashboardTour() {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(0);
  const [isDesktop, setIsDesktop] = useState(true);
  const [focusRect, setFocusRect] = useState<FocusRect | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const steps = useMemo(
    () => TOUR_STEPS.filter((step) => isDesktop || !step.desktopOnly),
    [isDesktop],
  );
  const step = steps[Math.min(index, steps.length - 1)];

  useEffect(() => {
    const updateMode = () => setIsDesktop(window.innerWidth >= 1024);
    updateMode();
    window.addEventListener('resize', updateMode);

    setVisible(new URLSearchParams(window.location.search).get('tour') === '1');

    return () => window.removeEventListener('resize', updateMode);
  }, []);

  useEffect(() => {
    if (index >= steps.length) setIndex(Math.max(0, steps.length - 1));
  }, [index, steps.length]);

  useEffect(() => {
    if (!visible || !step) return;

    const measure = () => {
      const target = findVisibleTarget(step.selector);
      if (!target) {
        setFocusRect(null);
        return;
      }
      const rect = target.getBoundingClientRect();
      setFocusRect({
        top: Math.max(8, rect.top - 7),
        left: Math.max(8, rect.left - 7),
        width: Math.min(window.innerWidth - 16, rect.width + 14),
        height: rect.height + 14,
      });
    };

    const frame = window.requestAnimationFrame(measure);
    const retry = window.setTimeout(measure, 180);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(retry);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [visible, step]);

  const complete = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await api.post('/auth/onboarding/tour/complete');
      setVisible(false);
      router.replace('/');
    } catch {
      setError('Tanishtirishni saqlab bo‘lmadi. Qaytadan urinib ko‘ring.');
      setSaving(false);
    }
  };

  if (!visible || !step) return null;

  const cardWidth = typeof window === 'undefined' ? 340 : Math.min(360, window.innerWidth - 24);
  const viewportWidth = typeof window === 'undefined' ? 1200 : window.innerWidth;
  const viewportHeight = typeof window === 'undefined' ? 800 : window.innerHeight;
  const estimatedCardHeight = 225;

  let cardLeft = Math.max(12, (viewportWidth - cardWidth) / 2);
  let cardTop = Math.max(80, (viewportHeight - estimatedCardHeight) / 2);

  if (focusRect) {
    const isSideNavigation = focusRect.left < 260 && focusRect.width < 260 && viewportWidth >= 1024;
    const isBottomNavigation = focusRect.top > viewportHeight * 0.65 && viewportWidth < 1024;

    if (isSideNavigation) {
      cardLeft = Math.min(viewportWidth - cardWidth - 12, focusRect.left + focusRect.width + 20);
      cardTop = Math.min(viewportHeight - estimatedCardHeight - 12, Math.max(76, focusRect.top - 28));
    } else if (isBottomNavigation) {
      cardLeft = Math.min(
        viewportWidth - cardWidth - 12,
        Math.max(12, focusRect.left + focusRect.width / 2 - cardWidth / 2),
      );
      cardTop = Math.max(12, focusRect.top - estimatedCardHeight - 18);
    } else {
      cardLeft = Math.min(
        viewportWidth - cardWidth - 12,
        Math.max(12, focusRect.left + focusRect.width / 2 - cardWidth / 2),
      );
      const fitsBelow = focusRect.top + focusRect.height + estimatedCardHeight + 24 < viewportHeight;
      cardTop = fitsBelow
        ? focusRect.top + focusRect.height + 16
        : Math.max(76, focusRect.top - estimatedCardHeight - 16);
    }
  }

  return (
    <div className="fixed inset-0 z-[90] pointer-events-none" aria-live="polite">
      {/* Keep the learner in this short guide while the real interface remains visible. */}
      <div className="fixed inset-0 pointer-events-auto" aria-hidden="true" />

      {focusRect && (
        <div
          className="fixed rounded-2xl border-2 border-primary pointer-events-none transition-all duration-300"
          style={{
            top: focusRect.top,
            left: focusRect.left,
            width: focusRect.width,
            height: focusRect.height,
            boxShadow: '0 0 0 9999px rgba(8, 7, 12, 0.64), 0 0 0 5px rgba(158,179,73, 0.18)',
          }}
        />
      )}

      {!focusRect && <div className="fixed inset-0 bg-black/65" />}

      <section
        role="dialog"
        aria-label="Ilova bilan tanishish"
        className="fixed pointer-events-auto rounded-2xl border border-primary/35 bg-surface p-5 shadow-2xl transition-all duration-300"
        style={{ top: cardTop, left: cardLeft, width: cardWidth }}
      >
        <div className="flex items-center justify-between gap-4 mb-3">
          <span className="text-xs font-extrabold uppercase tracking-widest text-primary">
            {index + 1}/{steps.length}
          </span>
          <button
            type="button"
            onClick={complete}
            disabled={saving}
            className="text-xs font-semibold text-text-muted hover:text-text-primary disabled:opacity-50"
          >
            O‘tkazib yuborish
          </button>
        </div>

        <h2 className="text-xl font-black text-text-primary">{step.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-text-secondary">{step.description}</p>
        {error && <p className="mt-3 text-xs font-semibold text-danger">{error}</p>}

        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIndex((value) => Math.max(0, value - 1))}
            disabled={index === 0 || saving}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-border text-text-secondary disabled:opacity-30"
            aria-label="Oldingi tushuntirish"
          >
            <ArrowLeft size={17} />
          </button>

          <div className="flex flex-1 justify-center gap-1.5">
            {steps.map((item, dotIndex) => (
              <span
                key={item.selector}
                className={dotIndex === index ? 'h-2 w-6 rounded-full bg-primary' : 'h-2 w-2 rounded-full bg-border'}
              />
            ))}
          </div>

          {index + 1 < steps.length ? (
            <button
              type="button"
              onClick={() => setIndex((value) => value + 1)}
              className="btn-primary h-11 px-4 flex items-center gap-2"
            >
              Keyingi <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={complete}
              disabled={saving}
              className="btn-primary h-11 px-4 flex items-center gap-2 disabled:opacity-60"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              Tushundim
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
