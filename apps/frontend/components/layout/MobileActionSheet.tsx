'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'framer-motion';
import { ChevronRight, Clapperboard, FolderPlus, Gamepad2 } from 'lucide-react';

interface MobileActionSheetProps {
  open: boolean;
  onClose: () => void;
}

export function MobileActionSheet({ open, onClose }: MobileActionSheetProps) {
  const dragControls = useDragControls();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="lg:hidden fixed inset-0 z-[70] flex items-end bg-stone-950/45"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.22 }}
          onClick={onClose}
          role="presentation"
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-actions-title"
            className="w-full rounded-t-[26px] bg-background px-5 pb-[calc(27px+env(safe-area-inset-bottom))] shadow-[0_-16px_42px_rgba(25,28,15,0.24)]"
            initial={{ y: reduceMotion ? 0 : '100%' }}
            animate={{ y: 0 }}
            exit={{ y: reduceMotion ? 0 : '100%' }}
            transition={reduceMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 420, damping: 38, mass: 0.9 }}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.12, bottom: 0.72 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 90 || info.velocity.y > 620) onClose();
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <div
              className="grid h-8 touch-none select-none place-items-center"
              onPointerDown={(event) => dragControls.start(event)}
              aria-label="Oynani surish"
            >
              <span className="h-1 w-11 rounded-full bg-border" aria-hidden="true" />
            </div>

            <h2 id="mobile-actions-title" className="mb-4 text-lg font-extrabold text-text-primary">
              Tezkor amal
            </h2>

            <div className="grid gap-2.5">
              <Link
                href="/library/topics/new"
                onClick={onClose}
                className="grid min-h-[88px] grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-primary-gradient px-4 py-3 text-white shadow-glow-sm active:scale-[0.99] transition-transform"
              >
                <span className="grid h-11 w-11 place-items-center rounded-[14px] border border-white/30 bg-white/15">
                  <FolderPlus size={22} />
                </span>
                <span className="min-w-0">
                  <strong className="block text-sm font-extrabold">Mavzu qo‘shish</strong>
                  <small className="mt-1 block text-[11px] text-white/80">Yangi mavzu yarating</small>
                </span>
                <ChevronRight size={18} className="text-white/80" />
              </Link>

              <Link
                href="/games/cards"
                onClick={onClose}
                className="grid min-h-16 grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-text-primary active:scale-[0.99] transition-transform"
              >
                <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-primary/10 text-primary">
                  <Gamepad2 size={21} />
                </span>
                <span className="min-w-0">
                  <strong className="block text-sm font-extrabold">Card game</strong>
                  <small className="mt-1 block text-[11px] text-text-muted">Kartalar bilan mashq qiling</small>
                </span>
                <ChevronRight size={18} className="text-text-muted" />
              </Link>

              <Link
                href="/video"
                onClick={onClose}
                className="grid min-h-16 grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-text-primary active:scale-[0.99] transition-transform"
              >
                <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-primary/10 text-primary">
                  <Clapperboard size={21} />
                </span>
                <span className="min-w-0">
                  <strong className="block text-sm font-extrabold">Video</strong>
                  <small className="mt-1 block text-[11px] text-text-muted">Yaponcha video: so‘zni bosing, gapni ayting</small>
                </span>
                <ChevronRight size={18} className="text-text-muted" />
              </Link>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
