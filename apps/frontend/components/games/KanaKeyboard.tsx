'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, CornerDownLeft, Delete, Eraser, Keyboard, KeyboardOff, Send } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FLICK_DIRS, inScript, KANA_KEYS, type FlickDir } from '@/lib/kanaInput';
import { TAP_CYCLE_MS, type KanaComposer } from '@/hooks/useKanaComposer';

/**
 * A 12-key Japanese keyboard (the phone "flick" layout), so the writing games
 * work for people who have no Japanese keyboard installed:
 *
 *   →      あ  か  さ   ⌫
 *   あ/ア  た  な  は   空白
 *   ⌫all   ま  や  ら   ↵
 *   ⌨      小  わ  、。  ↵
 *
 * Tap a key repeatedly to cycle (あ → い → う…), or press and slide
 * ← ↑ → ↓ for い う え お in one move. 小゛゜ turns the last kana into its
 * small / voiced form (か → が, は → ば → ぱ, つ → っ → づ). On a computer the
 * physical keyboard types romaji (taberu → たべる) while this is shown.
 */

const SPRING = { type: 'spring', stiffness: 700, damping: 32, mass: 0.6 } as const;
const FLICK_THRESHOLD = 18;
const GUIDE_DELAY_MS = 320;

const buzz = (pointerType: string) => {
  if (pointerType !== 'mouse') navigator.vibrate?.(6);
};

/** Keeps focus where it is (a key press must not blur the answer). */
const keepFocus = (e: React.PointerEvent | React.MouseEvent) => e.preventDefault();

/** Keeps a slide (flick) on the key it started on. */
const capture = (e: React.PointerEvent) => {
  try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
};

// ─── Keys ────────────────────────────────────────────────────────────────────

function KeyShell({
  pressed, tone = 'kana', className, children, ...rest
}: {
  pressed: boolean;
  tone?: 'kana' | 'fn' | 'primary' | 'active';
  className?: string;
  children: ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <motion.button
      type="button"
      data-kana-key="1"
      animate={{ scale: pressed ? 0.92 : 1, y: pressed ? 1 : 0 }}
      transition={SPRING}
      className={cn(
        'relative flex select-none items-center justify-center rounded-[14px] sm:rounded-2xl text-text-primary outline-none',
        'transition-[background-color,box-shadow,color] duration-150',
        'focus-visible:ring-2 focus-visible:ring-primary/60',
        'h-12 sm:h-[54px] [-webkit-tap-highlight-color:transparent] touch-none',
        tone === 'kana' && (pressed
          ? 'bg-surface-2 shadow-none'
          : 'bg-surface shadow-[0_1px_0_rgb(0_0_0/0.10),0_1px_3px_rgb(0_0_0/0.06)]'),
        tone === 'fn' && (pressed ? 'bg-border/80' : 'bg-surface-2/80'),
        tone === 'active' && (pressed ? 'bg-primary/30 text-primary' : 'bg-primary/15 text-primary'),
        tone === 'primary' && (pressed ? 'bg-primary-hover text-on-primary' : 'bg-primary text-on-primary shadow-[0_2px_8px_var(--c-primary-glow)]'),
        className,
      )}
      {...(rest as object)}
    >
      {children}
    </motion.button>
  );
}

/** A function key: acts on pointer-down feel, fires once on release (or Enter/Space via keyboard). */
function FnKey({
  label, onPress, tone = 'fn', className, children, repeat = false,
}: {
  label: string;
  onPress: () => void;
  tone?: 'fn' | 'primary' | 'active';
  className?: string;
  children: ReactNode;
  /** Hold to repeat (⌫). */
  repeat?: boolean;
}) {
  const [pressed, setPressed] = useState(false);
  const timer = useRef<number | null>(null);
  const press = useRef(onPress);
  press.current = onPress;

  const stop = () => {
    setPressed(false);
    if (timer.current !== null) { window.clearTimeout(timer.current); timer.current = null; }
  };
  useEffect(() => stop, []);

  return (
    <KeyShell
      aria-label={label}
      title={label}
      pressed={pressed}
      tone={tone}
      className={className}
      onPointerDown={(e) => {
        keepFocus(e);
        if (e.button !== 0) return;
        capture(e);
        setPressed(true);
        buzz(e.pointerType);
        if (repeat) {
          press.current();
          const loop = (ms: number) => { timer.current = window.setTimeout(() => { press.current(); loop(60); }, ms); };
          loop(420);
        }
      }}
      onPointerUp={() => { if (pressed && !repeat) press.current(); stop(); }}
      onPointerCancel={stop}
      onClick={(e) => { if (e.detail === 0) press.current(); }}
    >
      {children}
    </KeyShell>
  );
}

/** Where a flick guide petal sits around the key (center, left, up, right, down). */
const PETAL_OFFSET: Record<FlickDir, string> = {
  center: 'translate(0,0)',
  left: 'translate(calc(-100% - 6px),0)',
  up: 'translate(0,calc(-100% - 6px))',
  right: 'translate(calc(100% + 6px),0)',
  down: 'translate(0,calc(100% + 6px))',
};

function FlickKey({
  keyId, composer, label, children, labelClassName,
}: {
  keyId: string;
  composer: KanaComposer;
  label: string;
  children?: ReactNode;
  labelClassName?: string;
}) {
  const key = KANA_KEYS[keyId];
  const [pressed, setPressed] = useState(false);
  const [dir, setDir] = useState<FlickDir | null>(null);
  const [guide, setGuide] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const guideTimer = useRef<number | null>(null);
  const reduceMotion = useReducedMotion();
  const cycling = composer.pending?.keyId === keyId;

  const end = () => {
    start.current = null;
    setPressed(false); setDir(null); setGuide(false);
    if (guideTimer.current !== null) { window.clearTimeout(guideTimer.current); guideTimer.current = null; }
  };
  useEffect(() => end, []);

  const charAt = (d: FlickDir) => {
    const ch = key.flick[FLICK_DIRS.indexOf(d)];
    return ch ? inScript(ch, composer.script) : null;
  };
  const main = inScript(key.flick[0], composer.script);

  return (
    <div className="relative">
      <KeyShell
        aria-label={label}
        pressed={pressed}
        tone="kana"
        className="w-full"
        onPointerDown={(e) => {
          keepFocus(e);
          if (e.button !== 0 || composer.disabled) return;
          capture(e);
          start.current = { x: e.clientX, y: e.clientY };
          setPressed(true);
          buzz(e.pointerType);
          guideTimer.current = window.setTimeout(() => setGuide(true), GUIDE_DELAY_MS);
        }}
        onPointerMove={(e) => {
          if (!start.current) return;
          const dx = e.clientX - start.current.x;
          const dy = e.clientY - start.current.y;
          if (Math.hypot(dx, dy) < FLICK_THRESHOLD) { if (dir) setDir(null); return; }
          const d: FlickDir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
          const usable = key.flick[FLICK_DIRS.indexOf(d)] ? d : null;
          if (usable !== dir) { setDir(usable); if (usable) buzz(e.pointerType); }
          if (!guide) setGuide(true);
        }}
        onPointerUp={() => {
          if (!start.current) return;
          if (dir && dir !== 'center') composer.flick(keyId, dir);
          else if (!dir && !guide) composer.tap(keyId);
          else if (!dir) composer.flick(keyId, 'center');
          end();
        }}
        onPointerCancel={end}
        onClick={(e) => { if (e.detail === 0) composer.tap(keyId); }}
      >
        {children ?? (
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={main}
              initial={reduceMotion ? false : { opacity: 0, y: 6, filter: 'blur(2px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -6, filter: 'blur(2px)' }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className={cn('text-[22px] sm:text-2xl font-bold leading-none', labelClassName)}
            >
              {main}
            </motion.span>
          </AnimatePresence>
        )}
        {/* The key being cycled: a quiet dot that fades with the pause timer. */}
        <AnimatePresence>
          {cycling && !pressed && (
            <motion.span
              key={composer.pending?.nonce}
              initial={{ opacity: 1, scale: 1 }}
              animate={{ opacity: 0, scale: 0.4 }}
              exit={{ opacity: 0 }}
              transition={{ duration: TAP_CYCLE_MS / 1000, ease: 'linear' }}
              className="absolute bottom-1.5 h-1 w-1 rounded-full bg-primary"
            />
          )}
        </AnimatePresence>
      </KeyShell>

      {/* Flick guide: the five characters of this key around it. */}
      <AnimatePresence>
        {guide && (
          <motion.div
            className="pointer-events-none absolute inset-0 z-30"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.1 } }}
            transition={SPRING}
          >
            {FLICK_DIRS.map((d) => {
              const ch = charAt(d);
              if (!ch) return null;
              const active = (dir ?? 'center') === d;
              return (
                <div
                  key={d}
                  style={{ transform: PETAL_OFFSET[d] }}
                  className="absolute inset-0"
                >
                  <motion.div
                    animate={{ scale: active ? 1.08 : 1 }}
                    transition={SPRING}
                    className={cn(
                      'flex h-full w-full items-center justify-center rounded-2xl text-2xl font-bold',
                      'shadow-[0_6px_20px_rgb(0_0_0/0.18)] transition-colors duration-100',
                      active ? 'bg-primary text-on-primary' : 'bg-surface text-text-primary border border-border/70',
                    )}
                  >
                    {ch}
                  </motion.div>
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Keyboard ────────────────────────────────────────────────────────────────

export function KanaKeyboard({
  composer, className, docked = false,
}: {
  composer: KanaComposer;
  className?: string;
  /**
   * Pin the keyboard to the bottom of the screen, where a phone keyboard
   * sits, instead of in the flow of the page. A spacer of the same height
   * stays in the page so nothing ends up hidden behind it.
   */
  docked?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const kata = composer.script === 'kata';
  const hasText = composer.value.trim().length > 0;
  const composing = !!composer.pending || !!composer.romaji;
  const show = composer.mode === 'kana';

  // Docked: rendered into <body> (a transformed parent would break `fixed`),
  // and its height mirrored by a spacer in the page.
  const [mounted, setMounted] = useState(false);
  const dockRef = useRef<HTMLDivElement>(null);
  const [dockHeight, setDockHeight] = useState(0);
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    const el = dockRef.current;
    if (!docked || !show || !el) return;
    const measure = () => setDockHeight(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [docked, show, mounted]);

  const keyboard = (
    <>
    <div
      role="group"
      aria-label="Yapon klaviaturasi"
      onContextMenu={(e) => e.preventDefault()}
      className={cn(
        docked ? 'p-0.5' : 'rounded-[22px] border border-border/60 bg-surface-2/45 p-1.5 sm:p-2',
        'transition-opacity duration-200',
        composer.disabled && 'pointer-events-none opacity-50',
      )}
    >
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {/* Row 1 */}
        <FnKey label="Keyingi harf (→)" onPress={composer.commit} tone={composing ? 'active' : 'fn'}>
          <ArrowRight size={20} strokeWidth={2.4} />
        </FnKey>
        <FlickKey keyId="a" composer={composer} label="あ — a i u e o" />
        <FlickKey keyId="ka" composer={composer} label="か — ka ki ku ke ko" />
        <FlickKey keyId="sa" composer={composer} label="さ — sa shi su se so" />
        <FnKey label="O‘chirish" onPress={composer.backspace} repeat>
          <Delete size={22} strokeWidth={2.2} />
        </FnKey>

        {/* Row 2 */}
        <FnKey label={kata ? 'Hiraganaga o‘tish' : 'Katakanaga o‘tish'} onPress={composer.toggleScript} tone={kata ? 'active' : 'fn'}>
          <span className="relative flex items-baseline gap-0.5 text-[15px] font-bold leading-none">
            <span className={cn('transition-all duration-200', kata ? 'opacity-40 text-[12px]' : 'opacity-100')}>あ</span>
            <span className="opacity-30 text-[11px]">/</span>
            <span className={cn('transition-all duration-200', kata ? 'opacity-100' : 'opacity-40 text-[12px]')}>ア</span>
          </span>
        </FnKey>
        <FlickKey keyId="ta" composer={composer} label="た — ta chi tsu te to" />
        <FlickKey keyId="na" composer={composer} label="な — na ni nu ne no" />
        <FlickKey keyId="ha" composer={composer} label="は — ha hi fu he ho" />
        <FnKey label="Bo‘sh joy" onPress={composer.space}>
          <span className="text-[17px] sm:text-lg font-bold">空白</span>
        </FnKey>

        {/* Row 3 */}
        <FnKey label="Hammasini o‘chirish" onPress={composer.clear}>
          <Eraser size={19} strokeWidth={2.2} />
        </FnKey>
        <FlickKey keyId="ma" composer={composer} label="ま — ma mi mu me mo" />
        <FlickKey keyId="ya" composer={composer} label="や — ya yu yo" />
        <FlickKey keyId="ra" composer={composer} label="ら — ra ri ru re ro" />
        <FnKey
          label="Javobni yuborish"
          onPress={composer.submit}
          tone={hasText ? 'primary' : 'fn'}
          className="row-span-2 !h-auto"
        >
          <CornerDownLeft size={24} strokeWidth={2.4} />
        </FnKey>

        {/* Row 4 */}
        <FnKey label="O‘z klaviaturamdan yozish" onPress={() => composer.setMode('native')}>
          <KeyboardOff size={19} strokeWidth={2.1} />
        </FnKey>
        <FnKey label="Kichik / ゛ / ゜ (か→が, は→ぱ, つ→っ)" onPress={composer.modify}>
          <span className="flex items-start gap-px leading-none">
            <span className="text-[22px] sm:text-2xl font-bold">小</span>
            <span className="text-[13px] font-bold text-text-muted">゛゜</span>
          </span>
        </FnKey>
        <FlickKey keyId="wa" composer={composer} label="わ — wa wo n ー" />
        <FlickKey
          keyId="punct"
          composer={composer}
          label="Tinish belgilari"
        >
          <span className="text-[15px] font-bold tracking-[0.18em] text-text-secondary">、。?!</span>
        </FlickKey>
      </div>
    </div>
    <p className="mt-1.5 px-2 text-center text-[11px] leading-relaxed text-text-muted">
      <span className="[@media(hover:hover)]:hidden">Bosib suring: ← い · ↑ う · → え · ↓ お</span>
      <span className="hidden [@media(hover:hover)]:inline">Klaviaturada romaji yozing: <b className="font-semibold text-text-secondary">taberu → たべる</b> · bosib suring: ← い ↑ う → え ↓ お</span>
    </p>
    </>
  );

  if (docked) {
    return (
      <>
        <div
          aria-hidden
          style={{ height: show ? dockHeight + 16 : 0 }}
          className="transition-[height] duration-300 ease-out"
        />
        {mounted && createPortal(
          <AnimatePresence>
            {show && (
              <motion.div
                ref={dockRef}
                key="kana-keyboard-dock"
                initial={reduceMotion ? { opacity: 0 } : { y: '100%' }}
                animate={reduceMotion ? { opacity: 1 } : { y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { y: '100%' }}
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  'fixed inset-x-0 bottom-0 z-50 lg:left-56',
                  'rounded-t-[24px] border-t border-border/60 bg-surface/95 backdrop-blur-xl',
                  'shadow-[0_-8px_30px_rgb(0_0_0/0.10)]',
                  'px-1.5 pt-2 pb-[max(env(safe-area-inset-bottom),8px)] sm:px-3',
                  className,
                )}
              >
                <div className="mx-auto w-full max-w-xl">{keyboard}</div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
      </>
    );
  }

  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          key="kana-keyboard"
          // Height animates with the content clipped, then the clip is lifted so
          // the flick guide of the top row can rise above the keyboard.
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24, height: 0, overflow: 'hidden' }}
          animate={{ opacity: 1, y: 0, height: 'auto', transitionEnd: { overflow: 'visible' } }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24, height: 0, overflow: 'hidden' }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          className={className}
        >
          {keyboard}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ─── Answer field ────────────────────────────────────────────────────────────

/**
 * The line the answer is written on. With the kana keyboard it is a display
 * (no system keyboard pops up on phones); in 'native' mode it is a normal
 * input for people who have a Japanese IME.
 */
export function KanaAnswerField({
  composer, verdict, placeholder = 'Yaponchasini yozing…', className,
}: {
  composer: KanaComposer;
  verdict: 'idle' | 'correct' | 'wrong';
  placeholder?: string;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const native = composer.mode === 'native';
  const text = Array.from(composer.text);
  const romaji = Array.from(composer.romaji);
  const pendingIndex = composer.pending ? text.length - 1 : -1;
  const empty = !text.length && !romaji.length;

  useEffect(() => {
    if (native && !composer.disabled) inputRef.current?.focus();
  }, [native, composer.disabled]);

  const charMotion = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 8, scale: 0.6 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: -4, scale: 0.6, transition: { duration: 0.12 } },
      };

  return (
    <motion.div
      animate={verdict === 'wrong' && !reduceMotion ? { x: [0, -7, 7, -5, 5, 0] } : { x: 0 }}
      transition={{ duration: 0.38, ease: 'easeOut' }}
      className={cn(
        'flex min-h-[60px] w-full items-center gap-2 rounded-2xl border-2 px-4 py-2',
        'transition-[border-color,background-color,box-shadow] duration-300',
        verdict === 'correct' && 'border-success bg-success/5 shadow-[0_0_0_4px_rgb(var(--c-success)/0.12)]',
        verdict === 'wrong' && 'border-danger bg-danger/5 shadow-[0_0_0_4px_rgb(var(--c-danger)/0.12)]',
        verdict === 'idle' && 'border-border bg-surface focus-within:border-primary/70',
        verdict === 'idle' && !native && 'border-primary/40 shadow-[0_0_0_4px_rgb(var(--c-primary)/0.08)]',
        className,
      )}
    >
      {native ? (
        <input
          ref={inputRef}
          type="text"
          value={composer.text}
          onChange={(e) => composer.setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) composer.submit(); }}
          placeholder="日本語 — kanji, hiragana yoki katakana…"
          lang="ja"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          disabled={composer.disabled}
          className="min-w-0 flex-1 bg-transparent text-lg text-text-primary outline-none placeholder:text-base placeholder:text-text-muted"
        />
      ) : (
        <div
          role="textbox"
          aria-label="Javob"
          aria-readonly="true"
          lang="ja"
          className="relative flex min-w-0 flex-1 flex-wrap items-center text-[26px] font-semibold leading-tight text-text-primary"
        >
          <AnimatePresence initial={false} mode="popLayout">
            {text.map((ch, i) => (
              <motion.span
                key={`${i}:${ch}`}
                {...charMotion}
                transition={{ type: 'spring', stiffness: 650, damping: 28, mass: 0.5 }}
                className="relative inline-block whitespace-pre"
              >
                {ch}
                {i === pendingIndex && (
                  <motion.span
                    key={composer.pending?.nonce}
                    aria-hidden
                    initial={{ scaleX: 1 }}
                    animate={{ scaleX: 0 }}
                    transition={{ duration: TAP_CYCLE_MS / 1000, ease: 'linear' }}
                    className="absolute -bottom-0.5 left-0.5 right-0.5 h-[3px] origin-left rounded-full bg-primary"
                  />
                )}
              </motion.span>
            ))}
            {romaji.map((ch, i) => (
              <motion.span
                key={`r${text.length + i}:${ch}`}
                {...charMotion}
                transition={{ type: 'spring', stiffness: 650, damping: 28, mass: 0.5 }}
                className="relative inline-block font-medium text-primary"
              >
                {ch}
                <span aria-hidden className="absolute -bottom-0.5 left-0 right-0 border-b-2 border-dotted border-primary/70" />
              </motion.span>
            ))}
          </AnimatePresence>
          {verdict === 'idle' && (
            <span aria-hidden className="ml-0.5 inline-block h-7 w-[2px] kana-caret rounded-full bg-primary" />
          )}
          <AnimatePresence>
            {empty && (
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
                className="pointer-events-none absolute left-3 truncate text-base font-normal text-text-muted"
              >
                {placeholder}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      )}

      {native && (
        <button
          type="button"
          onClick={() => composer.setMode('kana')}
          title="Ekrandagi yapon klaviaturasi"
          aria-label="Ekrandagi yapon klaviaturasi"
          className="rounded-lg p-2 text-text-muted transition-colors hover:bg-surface-2 hover:text-primary"
        >
          <Keyboard size={18} />
        </button>
      )}
      <motion.button
        type="button"
        onPointerDown={keepFocus}
        onClick={composer.submit}
        disabled={!composer.value.trim() || composer.disabled}
        aria-label="Javobni yuborish"
        whileTap={{ scale: 0.88 }}
        className="rounded-lg p-2 text-primary transition-[opacity,color] duration-200 hover:text-primary-hover disabled:opacity-30"
      >
        <Send size={18} />
      </motion.button>
    </motion.div>
  );
}
