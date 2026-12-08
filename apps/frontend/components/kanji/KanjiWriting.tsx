'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronRight, Lightbulb, Loader2, Play, RotateCcw, SkipForward } from 'lucide-react';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/api';
import { KANJI_CREDIT, kanjiApi, type KanjiProgress, type KanjiStrokes } from '@/lib/kanjiApi';
import { evaluateStroke, samplePath, verdictMessage, type Pt, type StrokeSample } from '@/lib/kanjiStrokes';

export type WritingTab = 'demo' | 'guided' | 'recall';
type Tone = 'info' | 'ok' | 'err';

const SVGNS = 'http://www.w3.org/2000/svg';
// Theme tokens, so both the light and the dark theme draw correctly.
const INK = 'rgb(var(--c-text-primary))';
const ACCENT = 'rgb(var(--c-primary))';
const DANGER = 'rgb(var(--c-danger))';
const NUM = 'rgb(var(--c-primary-text))';
const GUIDE = 'rgb(var(--c-primary) / 0.28)';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (parent) parent.appendChild(el);
  return el;
}

function strokeStyle(el: SVGElement, color: string, width: number) {
  el.setAttribute('fill', 'none');
  el.setAttribute('stroke-width', String(width));
  el.setAttribute('stroke-linecap', 'round');
  el.setAttribute('stroke-linejoin', 'round');
  el.style.stroke = color;
}

interface Hooks {
  say: (text: string, tone?: Tone) => void;
  count: (n: number) => void;
  flash: (tone: 'ok' | 'err' | null) => void;
}

/* ───────── Stroke order animation (port of the prototype's StrokeDemo) ───────── */
class StrokeDemo {
  private token = 0;
  private step = 0;
  constructor(private ink: SVGGElement, private nums: SVGGElement, private strokes: KanjiStrokes, private hooks: Hooks) {
    strokeStyle(ink, INK, 3.6);
  }
  reset() {
    this.ink.replaceChildren();
    this.nums.replaceChildren();
    this.step = 0;
    this.hooks.count(0);
  }
  private addNum(i: number) {
    const n = this.strokes.nums[i];
    if (!n) return;
    const t = svgEl('text', { x: n.x, y: n.y, 'font-size': 7, 'font-weight': 800 }, this.nums);
    t.style.fill = NUM;
    t.textContent = String(n.n);
  }
  private async drawStroke(i: number, token: number) {
    const p = svgEl('path', { d: this.strokes.paths[i] }, this.ink);
    const len = p.getTotalLength();
    p.style.stroke = ACCENT;
    p.style.strokeDasharray = String(len);
    p.style.strokeDashoffset = String(len);
    this.addNum(i);
    const anim = p.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], {
      duration: Math.max(320, len * 11), easing: 'ease-in-out', fill: 'forwards',
    });
    try { await anim.finished; } catch { return; }
    if (token !== this.token) return;
    p.style.stroke = '';
    this.hooks.count(i + 1);
    this.hooks.say(`${i + 1}-chiziq / ${this.strokes.paths.length}`);
  }
  async play() {
    const token = ++this.token;
    this.reset();
    for (let i = 0; i < this.strokes.paths.length; i++) {
      if (token !== this.token) return;
      await this.drawStroke(i, token);
      if (token !== this.token) return;
      this.step = i + 1;
      await sleep(180);
    }
    if (token === this.token) this.hooks.say(`Jami ${this.strokes.paths.length} ta chiziq. Endi o‘zingiz yozib ko‘ring →`);
  }
  async next() {
    const token = ++this.token;
    if (this.step >= this.strokes.paths.length) this.reset();
    const i = this.step;
    // Draw the earlier strokes in full, then animate the next one.
    this.ink.replaceChildren();
    this.nums.replaceChildren();
    for (let j = 0; j < i; j++) { svgEl('path', { d: this.strokes.paths[j] }, this.ink); this.addNum(j); }
    await this.drawStroke(i, token);
    if (token === this.token) {
      this.step = i + 1;
      if (this.step >= this.strokes.paths.length) this.hooks.say(`Jami ${this.strokes.paths.length} ta chiziq. Endi o‘zingiz yozib ko‘ring →`);
    }
  }
  stop() { this.token++; }
}

/* ───────── Practice grid with stroke checking (port of the prototype's Practice) ───────── */
class Practice {
  guide: boolean;
  guideUsed: boolean;
  private samples: StrokeSample[];
  private k = 0;
  private mist = 0;
  private totalMist = 0;
  private done = false;
  private pid: number | null = null;
  private pts: Pt[] | null = null;
  private line: SVGPolylineElement | null = null;
  private timers: number[] = [];

  constructor(
    private cell: HTMLDivElement,
    private svg: SVGSVGElement,
    private hintG: SVGGElement,
    private doneG: SVGGElement,
    private liveG: SVGGElement,
    private strokes: KanjiStrokes,
    guide: boolean,
    private hooks: Hooks,
    private onDone: (guideUsed: boolean) => void,
  ) {
    this.guide = guide;
    this.guideUsed = guide;
    this.samples = strokes.paths.map((d) => samplePath(d));
    strokeStyle(doneG, INK, 3.8);
    cell.addEventListener('pointerdown', this.down);
    cell.addEventListener('pointermove', this.move);
    cell.addEventListener('pointerup', this.end);
    cell.addEventListener('pointercancel', this.end);
    this.reset();
  }
  destroy() {
    this.cell.removeEventListener('pointerdown', this.down);
    this.cell.removeEventListener('pointermove', this.move);
    this.cell.removeEventListener('pointerup', this.end);
    this.cell.removeEventListener('pointercancel', this.end);
    this.timers.forEach((t) => window.clearTimeout(t));
  }
  setGuide(on: boolean) {
    this.guide = on;
    if (on) this.guideUsed = true;
  }
  reset() {
    this.k = 0; this.mist = 0; this.totalMist = 0; this.done = false;
    this.guideUsed = this.guide;
    this.doneG.replaceChildren(); this.liveG.replaceChildren(); this.hintG.replaceChildren();
    this.hooks.flash(null);
    this.hooks.count(0);
    this.hooks.say(`1-chiziqdan boshlang (jami ${this.strokes.paths.length} ta).`);
  }
  private toSvg(e: PointerEvent): Pt {
    const m = this.svg.getScreenCTM();
    if (!m) return [0, 0];
    const pt = this.svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const q = pt.matrixTransform(m.inverse());
    return [q.x, q.y];
  }
  private down = (e: PointerEvent) => {
    if (this.done || this.pid !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    this.pid = e.pointerId;
    try { this.cell.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    this.pts = [this.toSvg(e)];
    this.line = svgEl('polyline', { points: this.pts.map((p) => p.join(',')).join(' ') }, this.liveG);
    strokeStyle(this.line, INK, 3.8);
  };
  private move = (e: PointerEvent) => {
    if (e.pointerId !== this.pid || !this.pts || !this.line) return;
    const evs = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    for (const ev of evs.length ? evs : [e]) this.pts.push(this.toSvg(ev));
    this.line.setAttribute('points', this.pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' '));
  };
  private end = (e: PointerEvent) => {
    if (e.pointerId !== this.pid) return;
    this.pid = null;
    const p = this.pts, l = this.line;
    this.pts = null; this.line = null;
    if (p && l) this.evaluate(p, l);
  };
  private later(fn: () => void, ms: number) {
    this.timers.push(window.setTimeout(fn, ms));
  }
  private evaluate(raw: Pt[], line: SVGPolylineElement) {
    const total = this.strokes.paths.length;
    const v = evaluateStroke(raw, this.samples, this.k, this.guide);
    if (v.kind === 'tap') { line.remove(); return; }
    if (v.kind === 'ok') {
      line.remove();
      const p = svgEl('path', { d: this.strokes.paths[this.k] }, this.doneG);
      const len = p.getTotalLength();
      p.animate(
        [{ strokeDasharray: `${len}`, strokeDashoffset: len * 0.3, opacity: 0.6 }, { strokeDasharray: `${len}`, strokeDashoffset: 0, opacity: 1 }],
        { duration: 160, easing: 'ease-out' },
      );
      this.hintG.replaceChildren();
      this.k++; this.mist = 0;
      this.hooks.count(this.k);
      if (this.k >= total) {
        this.done = true;
        this.hooks.flash('ok');
        this.hooks.say(this.totalMist === 0 ? 'Barakalla! Xatosiz yozdingiz ✓' : `Barakalla! Kanji yozildi ✓ (xatolar: ${this.totalMist})`, 'ok');
        this.onDone(this.guideUsed);
      } else {
        this.hooks.say(`To‘g‘ri ✓ Endi ${this.k + 1}-chiziq (${this.k}/${total}).`, 'ok');
      }
      return;
    }
    this.mist++; this.totalMist++;
    line.style.stroke = DANGER;
    line.setAttribute('stroke-width', '4.4');
    this.hooks.flash('err');
    this.hooks.say(verdictMessage(v, this.k), 'err');
    const a = line.animate([{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], { duration: 900, fill: 'forwards' });
    a.finished.then(() => line.remove()).catch(() => line.remove());
    this.later(() => { if (!this.done) this.hooks.flash(null); }, 450);
    if (this.mist >= 2) this.hint();
  }
  /** Animates the stroke that is due, with a dot where it starts. */
  hint() {
    if (this.done) return;
    this.hintG.replaceChildren();
    const d = this.strokes.paths[this.k];
    const p = svgEl('path', { d, opacity: 0.75 }, this.hintG);
    strokeStyle(p, ACCENT, 3.6);
    const len = p.getTotalLength();
    const s = this.samples[this.k].pts[0];
    const dot = svgEl('circle', { cx: s[0], cy: s[1], r: 3.2 }, this.hintG);
    dot.style.fill = ACCENT;
    p.animate([{ strokeDasharray: len, strokeDashoffset: len }, { strokeDasharray: len, strokeDashoffset: 0 }], {
      duration: Math.max(350, len * 10), easing: 'ease-in-out',
    });
  }
}

const TABS: { id: WritingTab; label: string }[] = [
  { id: 'demo', label: '1 · Namuna' },
  { id: 'guided', label: '2 · Andoza bilan' },
  { id: 'recall', label: '3 · Xotiradan' },
];

const TONE_CLASS: Record<Tone, string> = {
  info: 'bg-primary/[0.08] border-primary/25 text-text-primary',
  ok: 'bg-success/10 border-success/30 text-success',
  err: 'bg-danger/10 border-danger/30 text-danger',
};

/**
 * The writing area of a kanji card: the animated stroke order, then writing
 * over the guide, then from memory. Every stroke is checked on the device —
 * wrong stroke, reversed direction and wrong order each get their own message,
 * and the due stroke is shown after two mistakes. Finishing a practice tells
 * the server (guided / recall); both done = the kanji is learned.
 */
export function KanjiWriting({
  char,
  strokes,
  progress,
  initialTab = 'demo',
  isAuthenticated,
  onPracticed,
}: {
  char: string;
  strokes: KanjiStrokes;
  progress: KanjiProgress | null;
  initialTab?: WritingTab;
  isAuthenticated: boolean;
  onPracticed: (r: { learnedNow: boolean; progress: KanjiProgress }) => void;
}) {
  const [tab, setTab] = useState<WritingTab>(initialTab);
  const [status, setStatus] = useState<{ text: string; tone: Tone }>({ text: '', tone: 'info' });
  const [count, setCount] = useState(0);
  const [flash, setFlash] = useState<'ok' | 'err' | null>(null);
  const [guide, setGuide] = useState(initialTab !== 'recall');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: Tone; signIn?: boolean } | null>(null);

  const cellRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const hintRef = useRef<SVGGElement>(null);
  const inkRef = useRef<SVGGElement>(null);
  const liveRef = useRef<SVGGElement>(null);
  const numsRef = useRef<SVGGElement>(null);
  const demoRef = useRef<StrokeDemo | null>(null);
  const practiceRef = useRef<Practice | null>(null);
  const tabRef = useRef(tab);
  tabRef.current = tab;

  const total = strokes.paths.length;

  const finishPractice = useCallback(async (guideUsed: boolean) => {
    const mode: 'guided' | 'recall' = tabRef.current === 'recall' && !guideUsed ? 'recall' : 'guided';
    if (!isAuthenticated) {
      setNotice({ text: 'Natijani saqlash va kanjini takrorlashga qo‘shish uchun tizimga kiring.', tone: 'info', signIn: true });
      return;
    }
    setSaving(true);
    try {
      const r = await kanjiApi.practice(char, mode);
      onPracticed(r);
      if (r.learnedNow) {
        setNotice({ text: 'O‘rganildi! Kanji so‘zlar bilan bitta SRS takrorlash navbatiga qo‘shildi.', tone: 'ok' });
      } else if (r.progress.learnedAt) {
        setNotice({ text: 'Mashq saqlandi. Bu kanji allaqachon o‘rganilgan.', tone: 'ok' });
      } else if (mode === 'guided') {
        setNotice({
          text: tabRef.current === 'recall'
            ? 'Andoza ko‘rsatilgani uchun bu urinish «andoza bilan» deb hisoblandi. Andozasiz yozib ko‘ring.'
            : 'Andoza bilan mashq bajarildi. Endi «3 · Xotiradan» yozing — shunda kanji o‘rganiladi.',
          tone: 'info',
        });
      } else {
        setNotice({ text: 'Xotiradan yozildi. Endi «2 · Andoza bilan» mashqini ham bajaring.', tone: 'info' });
      }
    } catch (err) {
      setNotice({ text: errorMessage(err, 'Natijani saqlab bo‘lmadi.'), tone: 'err' });
    } finally {
      setSaving(false);
    }
  }, [char, isAuthenticated, onPracticed]);

  const finishRef = useRef(finishPractice);
  finishRef.current = finishPractice;

  useEffect(() => {
    const ink = inkRef.current, nums = numsRef.current, hintG = hintRef.current, live = liveRef.current;
    const cell = cellRef.current, svg = svgRef.current;
    if (!ink || !nums || !hintG || !live || !cell || !svg) return;
    ink.replaceChildren(); nums.replaceChildren(); hintG.replaceChildren(); live.replaceChildren();
    setFlash(null);
    setNotice(null);
    const hooks: Hooks = {
      say: (text, tone = 'info') => setStatus({ text, tone }),
      count: setCount,
      flash: setFlash,
    };
    if (tab === 'demo') {
      const demo = new StrokeDemo(ink, nums, strokes, hooks);
      demoRef.current = demo;
      hooks.say(`Jami ${strokes.paths.length} ta chiziq.`);
      const t = window.setTimeout(() => void demo.play(), 300);
      return () => { window.clearTimeout(t); demo.stop(); demoRef.current = null; };
    }
    const startGuide = tab === 'guided';
    setGuide(startGuide);
    const practice = new Practice(cell, svg, hintG, ink, live, strokes, startGuide, hooks, (g) => void finishRef.current(g));
    practiceRef.current = practice;
    return () => { practice.destroy(); practiceRef.current = null; };
  }, [tab, strokes]);

  const toggleGuide = () => {
    const next = !guide;
    setGuide(next);
    practiceRef.current?.setGuide(next);
  };

  const showGuide = tab === 'demo' || guide;
  const doneMark = (id: WritingTab) =>
    (id === 'guided' && progress?.guidedDone) || (id === 'recall' && progress?.recallDone);

  return (
    <section aria-label="Yozish mashqi" id="yozish" className="card-glass p-4 sm:p-5 flex flex-col gap-3.5 scroll-mt-24">
      <div role="tablist" aria-label="Bosqich" className="grid grid-cols-3 gap-1 rounded-xl border border-primary/20 bg-primary/[0.06] p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'min-h-10 rounded-lg px-1.5 text-[12px] sm:text-[13px] font-extrabold transition-all inline-flex items-center justify-center gap-1',
              tab === t.id ? 'bg-surface text-text-primary shadow-sm' : 'text-text-secondary hover:text-text-primary',
            )}
          >
            <span className="truncate">{t.label}</span>
            {doneMark(t.id) && <Check size={13} strokeWidth={3} className="shrink-0 text-success" aria-label="bajarilgan" />}
          </button>
        ))}
      </div>

      <div
        ref={cellRef}
        onClick={tab === 'demo' ? () => void demoRef.current?.next() : undefined}
        onKeyDown={tab === 'demo' ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); void demoRef.current?.next(); } } : undefined}
        tabIndex={tab === 'demo' ? 0 : undefined}
        style={{ touchAction: tab === 'demo' ? 'auto' : 'none' }}
        className={cn(
          'relative mx-auto aspect-square w-full max-w-[380px] select-none rounded-2xl border bg-primary/[0.035] transition-colors',
          tab === 'demo' ? 'cursor-pointer' : 'cursor-crosshair',
          flash === 'err' ? 'border-danger shadow-[0_0_0_3px_rgb(var(--c-danger)/0.15)]' : flash === 'ok' ? 'border-success' : 'border-primary/30',
        )}
        aria-label={tab === 'demo' ? 'Yozilish tartibi: bosing — keyingi chiziq' : `Yozish maydoni: ${count} / ${total} chiziq`}
        role={tab === 'demo' ? 'button' : 'img'}
      >
        <svg ref={svgRef} viewBox="0 0 109 109" className="absolute inset-0 h-full w-full">
          <path d="M54.5 4V105M4 54.5H105" fill="none" strokeWidth={0.6} strokeDasharray="2 2" style={{ stroke: 'rgb(var(--c-primary) / 0.35)' }} />
          <g
            fill="none"
            strokeWidth={3.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ stroke: GUIDE, display: showGuide ? undefined : 'none' }}
          >
            {strokes.paths.map((d, i) => <path key={i} d={d} />)}
          </g>
          <g ref={hintRef} />
          <g ref={inkRef} />
          <g ref={liveRef} />
          <g ref={numsRef} />
        </svg>
        <span className="pointer-events-none absolute right-3 top-2.5 text-xs font-extrabold text-text-secondary">
          {count} / {total}
        </span>
      </div>

      <div aria-live="polite" className={cn('rounded-xl border px-3.5 py-3 text-sm font-bold', TONE_CLASS[status.tone])}>
        {status.text || ' '}
      </div>

      {(notice || saving) && (
        <div className={cn('rounded-xl border px-3.5 py-3 text-sm font-semibold flex items-start gap-2', TONE_CLASS[notice?.tone ?? 'info'])}>
          {saving ? <Loader2 size={16} className="mt-0.5 shrink-0 animate-spin" /> : notice?.tone === 'ok' ? <Check size={16} className="mt-0.5 shrink-0" /> : null}
          <span className="flex-1">
            {saving ? 'Natija saqlanmoqda…' : notice?.text}
            {notice?.signIn && (
              <>
                {' '}
                <Link href="/auth/login" className="font-extrabold text-primary underline-offset-2 hover:underline">Kirish</Link>
              </>
            )}
          </span>
        </div>
      )}

      {tab === 'demo' ? (
        <div className="grid grid-cols-3 gap-2">
          <button type="button" onClick={() => void demoRef.current?.play()} className="btn-primary !px-2 min-h-11 text-[13px] inline-flex items-center justify-center gap-1.5">
            <Play size={14} /> Ko‘rsatish
          </button>
          <button type="button" onClick={() => void demoRef.current?.next()} className="btn-ghost !px-2 min-h-11 text-[13px] font-extrabold inline-flex items-center justify-center gap-1.5">
            <SkipForward size={14} /> Keyingi chiziq
          </button>
          <button type="button" onClick={() => setTab('guided')} className="btn-ghost !px-2 min-h-11 text-[13px] font-extrabold inline-flex items-center justify-center gap-1">
            Yozish <ChevronRight size={14} />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <button type="button" onClick={() => { practiceRef.current?.reset(); setNotice(null); }} className="btn-ghost !px-2 min-h-11 text-[13px] font-extrabold inline-flex items-center justify-center gap-1.5">
            <RotateCcw size={14} /> Tozalash
          </button>
          <button
            type="button"
            aria-pressed={guide}
            onClick={toggleGuide}
            className={cn(
              'btn-ghost !px-2 min-h-11 text-[13px] font-extrabold',
              guide && 'border-primary bg-primary/15 text-primary hover:text-primary',
            )}
          >
            Andoza
          </button>
          <button type="button" onClick={() => practiceRef.current?.hint()} className="btn-ghost !px-2 min-h-11 text-[13px] font-extrabold inline-flex items-center justify-center gap-1.5">
            <Lightbulb size={14} /> Yordam
          </button>
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-text-muted">
        Sichqoncha, sensorli ekran yoki stilus bilan yozing. {KANJI_CREDIT}
      </p>
    </section>
  );
}
