'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Loader2 } from 'lucide-react';

export interface SpotlightStep {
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

interface SpotlightTourProps {
  open: boolean;
  steps: SpotlightStep[];
  onFinish: () => Promise<void>;
  completionLabel?: string;
  dialogLabel?: string;
}

function findVisibleTarget(selector: string) {
  const matches = Array.from(document.querySelectorAll<HTMLElement>(selector));
  return matches.find((element) => {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
  });
}

export function SpotlightTour({
  open,
  steps: allSteps,
  onFinish,
  completionLabel = 'Tushundim',
  dialogLabel = 'Bo‘lim bilan tanishish',
}: SpotlightTourProps) {
  const [index, setIndex] = useState(0);
  const [isDesktop, setIsDesktop] = useState(true);
  const [focusRect, setFocusRect] = useState<FocusRect | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const steps = useMemo(
    () => allSteps.filter((step) => isDesktop || !step.desktopOnly),
    [allSteps, isDesktop],
  );
  const step = steps[Math.min(index, steps.length - 1)];

  useEffect(() => {
    const updateMode = () => setIsDesktop(window.innerWidth >= 1024);
    updateMode();
    window.addEventListener('resize', updateMode);
    return () => window.removeEventListener('resize', updateMode);
  }, []);

  useEffect(() => {
    if (open) {
      setIndex(0);
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    if (index >= steps.length) setIndex(Math.max(0, steps.length - 1));
  }, [index, steps.length]);

  useEffect(() => {
    if (!open || !step) return;

    const target = findVisibleTarget(step.selector);
    if (target) {
      const initial = target.getBoundingClientRect();
      if (initial.top < 72 || initial.bottom > window.innerHeight - 72) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    const measure = () => {
      const currentTarget = findVisibleTarget(step.selector);
      if (!currentTarget) {
        setFocusRect(null);
        return;
      }
      const rect = currentTarget.getBoundingClientRect();
      setFocusRect({
        top: Math.max(8, rect.top - 7),
        left: Math.max(8, rect.left - 7),
        width: Math.min(window.innerWidth - 16, rect.width + 14),
        height: Math.min(window.innerHeight - 16, rect.height + 14),
      });
    };

    const frame = window.requestAnimationFrame(measure);
    const retry = window.setTimeout(measure, 420);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(retry);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [index, open, step]);

  const finish = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await onFinish();
    } catch {
      setError('Tanishtirishni saqlab bo‘lmadi. Qaytadan urinib ko‘ring.');
      setSaving(false);
    }
  };

  if (!open || !step) return null;

  const cardWidth = Math.min(360, window.innerWidth - 24);
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const estimatedCardHeight = 225;
  let cardLeft = Math.max(12, (viewportWidth - cardWidth) / 2);
  let cardTop = Math.max(76, (viewportHeight - estimatedCardHeight) / 2);

  if (focusRect) {
    const sideNavigation = focusRect.left < 260 && focusRect.width < 260 && viewportWidth >= 1024;
    const bottomNavigation = focusRect.top > viewportHeight * 0.65 && viewportWidth < 1024;
    if (sideNavigation) {
      cardLeft = Math.min(viewportWidth - cardWidth - 12, focusRect.left + focusRect.width + 20);
      cardTop = Math.min(viewportHeight - estimatedCardHeight - 12, Math.max(76, focusRect.top - 28));
    } else if (bottomNavigation) {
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
      <div className="fixed inset-0 pointer-events-auto" aria-hidden="true" />

      {focusRect ? (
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
      ) : (
        <div className="fixed inset-0 bg-black/65" />
      )}

      <section
        role="dialog"
        aria-label={dialogLabel}
        className="fixed pointer-events-auto rounded-2xl border border-primary/35 bg-surface p-5 shadow-2xl transition-all duration-300"
        style={{ top: cardTop, left: cardLeft, width: cardWidth }}
      >
        <div className="mb-3 flex items-center justify-between gap-4">
          <span className="text-xs font-extrabold uppercase tracking-widest text-primary">
            {index + 1}/{steps.length}
          </span>
          <button
            type="button"
            onClick={finish}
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
              onClick={finish}
              disabled={saving}
              className="btn-primary h-11 px-4 flex items-center gap-2 disabled:opacity-60"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              {completionLabel}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
