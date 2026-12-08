/**
 * Stroke checking for the kanji writing practice, ported from the kanji
 * prototype (C:\Users\acer\kanji\app.js). Everything here is geometry in the
 * KanjiVG coordinate space (viewBox 0 0 109 109); the only DOM use is
 * `samplePath`, which measures a path with SVGPathElement.
 */

export type Pt = [number, number];
export interface StrokeSample { pts: Pt[]; len: number }

/** Points per stroke the user's line and the model stroke are compared at. */
export const SAMPLE_POINTS = 40;

const SVGNS = 'http://www.w3.org/2000/svg';
let measurer: SVGPathElement | null = null;

/** `n` evenly spaced points along an SVG path, plus its length. Browser only. */
export function samplePath(d: string, n = SAMPLE_POINTS): StrokeSample {
  if (!measurer || !measurer.isConnected) {
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    document.body.appendChild(svg);
    measurer = document.createElementNS(SVGNS, 'path');
    svg.appendChild(measurer);
  }
  measurer.setAttribute('d', d);
  const len = measurer.getTotalLength();
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p = measurer.getPointAtLength((len * i) / (n - 1));
    pts.push([p.x, p.y]);
  }
  return { pts, len };
}

export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function polyLen(pts: Pt[]): number {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]);
  return L;
}

/** The polyline redrawn as `n` points at equal distances along it. */
export function resample(pts: Pt[], n: number): Pt[] {
  const L = polyLen(pts);
  if (L === 0) return Array.from({ length: n }, () => pts[0]);
  const step = L / (n - 1);
  const out: Pt[] = [pts[0]];
  let acc = 0;
  for (let i = 1; i < pts.length && out.length < n; i++) {
    let a = pts[i - 1];
    const b = pts[i];
    let seg = dist(a, b);
    while (acc + seg >= step && out.length < n) {
      const t = (step - acc) / seg;
      const q: Pt = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
      out.push(q);
      a = q;
      seg = dist(a, b);
      acc = 0;
    }
    acc += seg;
  }
  while (out.length < n) out.push(pts[pts.length - 1]);
  return out;
}

/** Mean distance between two point lists of the same length. */
export const meanDist = (A: Pt[], B: Pt[]) => A.reduce((s, p, i) => s + dist(p, B[i]), 0) / A.length;

export interface StrokeMatch { ok: boolean; reversed: boolean; f: number }

/**
 * Does the user's (resampled) line match the model stroke? Short strokes
 * (dots) only need to be in the right place; longer ones must also start and
 * end where the model does, in the same direction.
 */
export function matchStroke(user: Pt[], s: StrokeSample, tolMul: number): StrokeMatch {
  const N = user.length;
  const f = meanDist(user, s.pts);
  const r = meanDist(user, [...s.pts].reverse());
  const sd = dist(user[0], s.pts[0]);
  const ed = dist(user[N - 1], s.pts[N - 1]);
  const tol = (s.len < 20 ? 17 : 14) * tolMul;
  const shortStroke = s.len < 15;
  const ok = f < tol && (shortStroke || (sd < tol * 1.7 && ed < tol * 1.7 && f <= r));
  const reversed = !ok && !shortStroke && r < tol && r < f;
  return { ok, reversed, f };
}

export type StrokeVerdict =
  | { kind: 'tap' }                       // a stray click, ignore
  | { kind: 'ok' }
  | { kind: 'reversed' }
  | { kind: 'order'; stroke: number }    // matches a later stroke (0-based)
  | { kind: 'wrong' };

/**
 * Grades one drawn line against stroke `k`. With the guide hidden (writing
 * from memory) the tolerance is looser, as in the prototype.
 */
export function evaluateStroke(raw: Pt[], samples: StrokeSample[], k: number, guide: boolean): StrokeVerdict {
  if (polyLen(raw) < 2) return { kind: 'tap' };
  const user = resample(raw, SAMPLE_POINTS);
  const tolMul = guide ? 1 : 1.35;
  const m = matchStroke(user, samples[k], tolMul);
  if (m.ok) return { kind: 'ok' };
  if (m.reversed) return { kind: 'reversed' };
  for (let j = k + 1; j < samples.length; j++) {
    if (matchStroke(user, samples[j], tolMul).ok) return { kind: 'order', stroke: j };
  }
  return { kind: 'wrong' };
}

/** The message a verdict shows (strokes are 1-based for the learner). */
export function verdictMessage(v: StrokeVerdict, k: number): string {
  if (v.kind === 'reversed') return `Xato! ${k + 1}-chiziq yo‘nalishi teskari.`;
  if (v.kind === 'order') return `Xato tartib! Bu ${v.stroke + 1}-chiziq. Avval ${k + 1}-chiziqni yozing.`;
  return `Xato! ${k + 1}-chiziq noto‘g‘ri yozildi.`;
}

/**
 * Which strokes draw each part of the "Tarkibi" row (KanjiVG comps), matched
 * by the part itself first, then by its original kanji — as the prototype's
 * drawParts did. Null when the part has no strokes of its own here.
 */
export function partStrokes(parts: string[], comps: [string, string, number[]][]): (number[] | null)[] {
  const free = comps.filter((c) => c[2] && c[2].length);
  return parts.map((ch) => {
    let j = free.findIndex((c) => c[0] === ch);
    if (j < 0) j = free.findIndex((c) => c[1] === ch);
    if (j < 0) return null;
    return free.splice(j, 1)[0][2];
  });
}
