/**
 * Stroke geometry for kanji writing: KanjiVG paths (viewBox 0 0 109 109) are
 * flattened without a DOM, sampled at equal distances and compared with the
 * learner's finger strokes. Ported from the kanji prototype (StrokeDemo /
 * Practice); pure functions only, so it runs the same on iOS, Android and web.
 */

export type Point = [number, number];
export interface StrokeSample { pts: Point[]; len: number }

/** Points per stroke when comparing (the prototype's value). */
export const SAMPLE_POINTS = 40;
const CURVE_STEPS = 24;

const TOKEN = /[MmLlHhVvCcSsQqTtZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;

/** Flattens SVG path data (M/L/H/V/C/S/Q/T/Z, absolute or relative) into a dense polyline. */
export function flattenPath(d: string): Point[] {
  const tokens = d.match(TOKEN) ?? [];
  const out: Point[] = [];
  let i = 0, cmd = '', x = 0, y = 0, startX = 0, startY = 0;
  let lastCtrl: Point | null = null, lastQuad: Point | null = null;
  const num = () => Number(tokens[i++]);
  const hasNumber = () => i < tokens.length && !/^[A-Za-z]$/.test(tokens[i]);
  const cubic = (c1: Point, c2: Point, end: Point) => {
    const from: Point = [x, y];
    for (let s = 1; s <= CURVE_STEPS; s++) {
      const t = s / CURVE_STEPS, u = 1 - t;
      out.push([
        u * u * u * from[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * end[0],
        u * u * u * from[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * end[1],
      ]);
    }
    x = end[0]; y = end[1];
  };
  const quad = (c: Point, end: Point) => {
    cubic([x + (2 / 3) * (c[0] - x), y + (2 / 3) * (c[1] - y)], [end[0] + (2 / 3) * (c[0] - end[0]), end[1] + (2 / 3) * (c[1] - end[1])], end);
  };
  while (i < tokens.length) {
    if (/^[A-Za-z]$/.test(tokens[i])) cmd = tokens[i++];
    else if (!cmd) { i++; continue; }
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    const upper = cmd.toUpperCase();
    if (upper === 'Z') { x = startX; y = startY; out.push([x, y]); lastCtrl = lastQuad = null; continue; }
    if (!hasNumber()) { i++; continue; }
    switch (upper) {
      case 'M': {
        x = ox + num(); y = oy + num(); startX = x; startY = y; out.push([x, y]);
        cmd = rel ? 'l' : 'L'; // Extra pairs after M are line-tos.
        lastCtrl = lastQuad = null; break;
      }
      case 'L': x = ox + num(); y = oy + num(); out.push([x, y]); lastCtrl = lastQuad = null; break;
      case 'H': x = ox + num(); out.push([x, y]); lastCtrl = lastQuad = null; break;
      case 'V': y = oy + num(); out.push([x, y]); lastCtrl = lastQuad = null; break;
      case 'C': {
        const c1: Point = [ox + num(), oy + num()], c2: Point = [ox + num(), oy + num()], end: Point = [ox + num(), oy + num()];
        cubic(c1, c2, end); lastCtrl = c2; lastQuad = null; break;
      }
      case 'S': {
        const c1: Point = lastCtrl ? [2 * x - lastCtrl[0], 2 * y - lastCtrl[1]] : [x, y];
        const c2: Point = [ox + num(), oy + num()], end: Point = [ox + num(), oy + num()];
        cubic(c1, c2, end); lastCtrl = c2; lastQuad = null; break;
      }
      case 'Q': {
        const c: Point = [ox + num(), oy + num()], end: Point = [ox + num(), oy + num()];
        quad(c, end); lastQuad = c; lastCtrl = null; break;
      }
      case 'T': {
        const c: Point = lastQuad ? [2 * x - lastQuad[0], 2 * y - lastQuad[1]] : [x, y];
        const end: Point = [ox + num(), oy + num()];
        quad(c, end); lastQuad = c; lastCtrl = null; break;
      }
      default: i++;
    }
  }
  return out.filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
}

export const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function polyLen(pts: Point[]): number {
  let length = 0;
  for (let i = 1; i < pts.length; i++) length += dist(pts[i - 1], pts[i]);
  return length;
}

/** n points at equal distances along a polyline. */
export function resample(pts: Point[], n: number): Point[] {
  if (!pts.length) return [];
  const total = polyLen(pts);
  if (total === 0) return Array.from({ length: n }, () => pts[0]);
  const step = total / (n - 1), out: Point[] = [pts[0]];
  let acc = 0;
  for (let i = 1; i < pts.length && out.length < n; i++) {
    let a = pts[i - 1];
    const b = pts[i];
    let seg = dist(a, b);
    while (acc + seg >= step && out.length < n) {
      const t = (step - acc) / seg;
      const q: Point = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
      out.push(q); a = q; seg = dist(a, b); acc = 0;
    }
    acc += seg;
  }
  while (out.length < n) out.push(pts[pts.length - 1]);
  return out;
}

export const meanDist = (a: Point[], b: Point[]) => a.reduce((sum, p, i) => sum + dist(p, b[i]), 0) / a.length;

/** A stroke as equally spaced points plus its length (getPointAtLength without a DOM). */
export function samplePath(d: string, n = SAMPLE_POINTS): StrokeSample {
  const dense = flattenPath(d);
  return { pts: resample(dense, n), len: polyLen(dense) };
}

/** Length of a path, for dash animations. */
export function pathLength(d: string): number { return polyLen(flattenPath(d)); }

/** First point of a path (where a hint dot goes). */
export function pathStart(d: string): Point { return flattenPath(d)[0] ?? [0, 0]; }

/** Does the learner's (resampled) stroke match stroke `sample`? */
export function matchStroke(user: Point[], sample: StrokeSample, tolMul: number) {
  const n = user.length;
  const forward = meanDist(user, sample.pts);
  const reverse = meanDist(user, [...sample.pts].reverse());
  const startGap = dist(user[0], sample.pts[0]), endGap = dist(user[n - 1], sample.pts[n - 1]);
  const tol = (sample.len < 20 ? 17 : 14) * tolMul;
  const shortStroke = sample.len < 15;
  const ok = forward < tol && (shortStroke || (startGap < tol * 1.7 && endGap < tol * 1.7 && forward <= reverse));
  const reversed = !ok && !shortStroke && reverse < tol && reverse < forward;
  return { ok, reversed, forward };
}

export type StrokeVerdict =
  | { kind: 'tap' }                     // an accidental touch: ignore it
  | { kind: 'ok' }
  | { kind: 'reversed' }
  | { kind: 'order'; stroke: number }    // it is a later stroke (0-based index)
  | { kind: 'wrong' };

/** Judges one finger stroke against the expected stroke `expected` (0-based). */
export function evaluateStroke(raw: Point[], samples: StrokeSample[], expected: number, guide: boolean): StrokeVerdict {
  if (raw.length < 2 || polyLen(raw) < 2) return { kind: 'tap' };
  const user = resample(raw, SAMPLE_POINTS);
  const tolMul = guide ? 1 : 1.35;
  const result = matchStroke(user, samples[expected], tolMul);
  if (result.ok) return { kind: 'ok' };
  if (result.reversed) return { kind: 'reversed' };
  for (let j = expected + 1; j < samples.length; j++) {
    if (matchStroke(user, samples[j], tolMul).ok) return { kind: 'order', stroke: j };
  }
  return { kind: 'wrong' };
}

/** The status line after a stroke, worded like the prototype. `expected` is 0-based. */
export function verdictMessage(verdict: StrokeVerdict, expected: number, total: number, totalMistakes: number): string {
  switch (verdict.kind) {
    case 'ok':
      if (expected + 1 >= total) return totalMistakes === 0 ? 'Barakalla! Xatosiz yozdingiz ✓' : `Barakalla! Kanji yozildi ✓ (xatolar: ${totalMistakes})`;
      return `To‘g‘ri ✓  Endi ${expected + 2}-chiziq (${expected + 1}/${total}).`;
    case 'reversed': return `Xato! ${expected + 1}-chiziq yo‘nalishi teskari.`;
    case 'order': return `Xato tartib! Bu ${verdict.stroke + 1}-chiziq. Avval ${expected + 1}-chiziqni yozing.`;
    case 'wrong': return `Xato! ${expected + 1}-chiziq noto‘g‘ri yozildi.`;
    default: return '';
  }
}

export const practiceStartMessage = (total: number) => `1-chiziqdan boshlang (jami ${total} ta).`;
export const demoStepMessage = (stroke: number, total: number) => `${stroke}-chiziq / ${total}`;
export const demoDoneMessage = (total: number) => `Jami ${total} ta chiziq. Endi o‘zingiz yozib ko‘ring →`;

/** A square viewBox around some strokes (a kanji part drawn from its own strokes). */
export function strokesViewBox(paths: string[], pad = 9): string {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const d of paths) for (const [px, py] of flattenPath(d)) {
    minX = Math.min(minX, px); minY = Math.min(minY, py); maxX = Math.max(maxX, px); maxY = Math.max(maxY, py);
  }
  if (!Number.isFinite(minX)) return '0 0 109 109';
  const size = Math.max(40, maxX - minX, maxY - minY) + pad * 2;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const r = (value: number) => Math.round(value * 10) / 10;
  return `${r(cx - size / 2)} ${r(cy - size / 2)} ${r(size)} ${r(size)}`;
}
