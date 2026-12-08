import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path, Polyline, Text as SvgText } from 'react-native-svg';
import {
  demoDoneMessage, demoStepMessage, evaluateStroke, pathLength, pathStart, practiceStartMessage, samplePath, verdictMessage, type Point,
} from '../../lib/kanji-geometry';
import { kanjiColors, type KanjiStrokes } from '../../lib/kanji';
import { useTheme, type ThemeColors } from '../../lib/theme';
import { StatusMessage, type MessageTone } from './kanji-ui';

// Web: keep the page from scrolling or selecting text while a finger or mouse draws.
const webDrawStyle = Platform.OS === 'web' ? { touchAction: 'none', userSelect: 'none', cursor: 'crosshair' } as unknown as ViewStyle : undefined;
/** Svg children (react-native-svg is typed against another @types/react copy, so no bare ReactNode). */
type SvgLayer = JSX.Element | null | false;
const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
const pointsAttr = (pts: Point[]) => pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

/** The square writing cell: dashed centre lines and (optionally) the faint model kanji. */
function Cell({ size, paths, showGuide, border, children }: { size: number; paths: string[]; showGuide: boolean; border: string; children?: SvgLayer | SvgLayer[] }) {
  const { colors, styles } = useTheme(createStyles);
  const k = kanjiColors(colors);
  return <View style={[styles.cell, { width: size, height: size, borderColor: border, backgroundColor: k.cell }]}>
    <Svg width={size} height={size} viewBox="0 0 109 109" style={StyleSheet.absoluteFill}>
      <Path d="M54.5 4V105M4 54.5H105" stroke={k.grid} strokeWidth={0.6} strokeDasharray="2 2" fill="none" />
      {showGuide ? <G fill="none" stroke={k.guide} strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round">{paths.map((d, i) => <Path key={i} d={d} />)}</G> : null}
      {children}
    </Svg>
  </View>;
}

/** 1 · Namuna — the stroke-order animation (prototype StrokeDemo). */
export function StrokeDemoPad({ strokes, size }: { strokes: KanjiStrokes; size: number }) {
  const { colors, styles } = useTheme(createStyles);
  const k = kanjiColors(colors);
  const total = strokes.paths.length;
  const lengths = useMemo(() => strokes.paths.map(pathLength), [strokes.paths]);
  const [step, setStep] = useState(0);
  const [anim, setAnim] = useState<{ index: number; t: number } | null>(null);
  const [message, setMessage] = useState('Ko‘rsatish tugmasini bosing');
  const token = useRef(0);
  const stepRef = useRef(0);
  const frame = useRef<number | null>(null);

  useEffect(() => () => { token.current++; if (frame.current !== null) cancelAnimationFrame(frame.current); }, []);

  const drawStroke = useCallback((index: number, run: number) => new Promise<boolean>(resolve => {
    const duration = Math.max(320, lengths[index] * 11);
    const started = Date.now();
    const tick = () => {
      if (run !== token.current) { resolve(false); return; }
      const raw = Math.min(1, (Date.now() - started) / duration);
      const t = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2; // ease-in-out
      setAnim({ index, t });
      if (raw < 1) frame.current = requestAnimationFrame(tick);
      else resolve(true);
    };
    frame.current = requestAnimationFrame(tick);
  }), [lengths]);

  const setShown = (value: number) => { stepRef.current = value; setStep(value); };

  async function play() {
    const run = ++token.current;
    setShown(0); setAnim(null);
    for (let i = 0; i < total; i++) {
      if (!(await drawStroke(i, run))) return;
      setShown(i + 1); setAnim(null);
      setMessage(demoStepMessage(i + 1, total));
      await sleep(180);
      if (run !== token.current) return;
    }
    setMessage(demoDoneMessage(total));
  }

  async function next() {
    const run = ++token.current;
    let from = stepRef.current;
    if (from >= total) { from = 0; setShown(0); }
    setAnim(null);
    if (!(await drawStroke(from, run))) return;
    setShown(from + 1); setAnim(null);
    setMessage(from + 1 >= total ? demoDoneMessage(total) : demoStepMessage(from + 1, total));
  }

  const numbered = anim ? Math.max(step, anim.index + 1) : step;
  return <View style={styles.pad}>
    <Cell size={size} paths={strokes.paths} showGuide border={k.line}>
      <G fill="none" stroke={k.ink} strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round">
        {strokes.paths.slice(0, step).map((d, i) => <Path key={i} d={d} />)}
      </G>
      {anim ? <Path d={strokes.paths[anim.index]} fill="none" stroke={colors.primaryDark} strokeWidth={3.8} strokeLinecap="round" strokeLinejoin="round"
        strokeDasharray={[lengths[anim.index] + 1, lengths[anim.index] + 1]} strokeDashoffset={(lengths[anim.index] + 1) * (1 - anim.t)} /> : null}
      <G>{strokes.nums.slice(0, numbered).map(num => <SvgText key={num.n} x={num.x} y={num.y} fontSize={7} fontWeight="800" fill={k.link}>{String(num.n)}</SvgText>)}</G>
    </Cell>
    <Text style={styles.counter}>{step} / {total}</Text>
    <StatusMessage message={message} tone="info" />
    <View style={styles.buttons}>
      <Pressable accessibilityRole="button" onPress={() => void play()} style={({ pressed }) => [styles.primary, pressed && styles.pressed]}><Text style={styles.primaryText}>Ko‘rsatish</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={() => void next()} style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}><Text style={styles.secondaryText}>Keyingi chiziq</Text></Pressable>
    </View>
  </View>;
}

/** 2 · Andoza bilan / 3 · Xotiradan — finger writing with stroke checking (prototype Practice). */
export function PracticePad({ strokes, size, guide, onToggleGuide, onFinished, onDrawing }: {
  strokes: KanjiStrokes; size: number; guide: boolean; onToggleGuide: () => void;
  onFinished: (mistakes: number) => void; onDrawing?: (drawing: boolean) => void;
}) {
  const { colors, styles } = useTheme(createStyles);
  const k = kanjiColors(colors);
  const total = strokes.paths.length;
  const samples = useMemo(() => strokes.paths.map(d => samplePath(d)), [strokes.paths]);
  const [expected, setExpected] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [totalMistakes, setTotalMistakes] = useState(0);
  const [hint, setHint] = useState(false);
  const [live, setLive] = useState<Point[] | null>(null);
  const [wrongStroke, setWrongStroke] = useState<Point[] | null>(null);
  const [flash, setFlash] = useState<'err' | null>(null);
  const [message, setMessage] = useState<{ text: string; tone: MessageTone }>({ text: practiceStartMessage(total), tone: 'info' });
  const done = expected >= total;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const points = useRef<Point[] | null>(null);
  // The responder reads the latest state through this ref (it is created once).
  const latest = useRef({ expected, mistakes, totalMistakes, done, guide, size });
  latest.current = { expected, mistakes, totalMistakes, done, guide, size };

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, fn: () => void) => { timers.current.push(setTimeout(fn, ms)); };

  const reset = useCallback(() => {
    timers.current.forEach(clearTimeout); timers.current = [];
    setExpected(0); setMistakes(0); setTotalMistakes(0); setHint(false); setLive(null); setWrongStroke(null); setFlash(null);
    setMessage({ text: practiceStartMessage(total), tone: 'info' });
  }, [total]);

  const evaluate = useCallback((raw: Point[]) => {
    const state = latest.current;
    if (state.done) return;
    const verdict = evaluateStroke(raw, samples, state.expected, state.guide);
    if (verdict.kind === 'tap') return;
    if (verdict.kind === 'ok') {
      const nextExpected = state.expected + 1;
      setExpected(nextExpected); setMistakes(0); setHint(false);
      setMessage({ text: verdictMessage(verdict, state.expected, total, state.totalMistakes), tone: 'ok' });
      void Haptics.selectionAsync().catch(() => {});
      if (nextExpected >= total) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        onFinished(state.totalMistakes);
      }
      return;
    }
    const nextMistakes = state.mistakes + 1, nextTotal = state.totalMistakes + 1;
    setMistakes(nextMistakes); setTotalMistakes(nextTotal);
    setMessage({ text: verdictMessage(verdict, state.expected, total, nextTotal), tone: 'err' });
    setWrongStroke(raw); setFlash('err');
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    later(450, () => setFlash(null));
    later(900, () => setWrongStroke(current => current === raw ? null : current));
    if (nextMistakes >= 2) setHint(true);
  }, [samples, total, onFinished]);

  const evaluateRef = useRef(evaluate);
  evaluateRef.current = evaluate;
  const drawingRef = useRef(onDrawing);
  drawingRef.current = onDrawing;

  const responder = useMemo(() => {
    const toSvg = (x: number, y: number): Point => {
      const scale = 109 / latest.current.size;
      return [x * scale, y * scale];
    };
    const finish = () => {
      const raw = points.current;
      points.current = null;
      setLive(null);
      drawingRef.current?.(false);
      if (raw) evaluateRef.current(raw);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !latest.current.done,
      onMoveShouldSetPanResponder: () => !latest.current.done,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: event => {
        drawingRef.current?.(true);
        points.current = [toSvg(event.nativeEvent.locationX, event.nativeEvent.locationY)];
        setLive(points.current);
      },
      onPanResponderMove: event => {
        if (!points.current) return;
        points.current = [...points.current, toSvg(event.nativeEvent.locationX, event.nativeEvent.locationY)];
        setLive(points.current);
      },
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    });
  }, []);

  const hintStart = hint && !done ? pathStart(strokes.paths[expected]) : null;
  const border = flash === 'err' ? k.err : done ? k.ok : k.line;
  return <View style={styles.pad}>
    <View style={[styles.cellWrap, { width: size, height: size }]}>
      <Cell size={size} paths={strokes.paths} showGuide={guide} border={border}>
        {hintStart ? <G opacity={0.9}>
          <Path d={strokes.paths[expected]} fill="none" stroke={k.hint} strokeWidth={3.6} strokeLinecap="round" strokeDasharray={[4, 3]} />
          <Circle cx={hintStart[0]} cy={hintStart[1]} r={3.2} fill={k.hint} />
        </G> : null}
        {wrongStroke ? <Polyline points={pointsAttr(wrongStroke)} fill="none" stroke={k.err} strokeWidth={4.4} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} /> : null}
        <G fill="none" stroke={k.ink} strokeWidth={3.8} strokeLinecap="round" strokeLinejoin="round">
          {strokes.paths.slice(0, expected).map((d, i) => <Path key={i} d={d} />)}
        </G>
        {live && live.length > 1 ? <Polyline points={pointsAttr(live)} fill="none" stroke={k.ink} strokeWidth={3.8} strokeLinecap="round" strokeLinejoin="round" /> : null}
      </Cell>
      <View accessible accessibilityLabel={`Yozish maydoni: ${expected} / ${total} chiziq`} accessibilityHint="Barmoq bilan chiziqlarni tartib bo‘yicha yozing" style={[StyleSheet.absoluteFill, webDrawStyle]} {...responder.panHandlers} />
      <View pointerEvents="none" style={styles.counterOverlay}><Text style={styles.counterText}>{expected} / {total}</Text></View>
    </View>
    <StatusMessage message={message.text} tone={message.tone} />
    <View style={styles.buttons}>
      <Pressable accessibilityRole="button" onPress={reset} style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}><Text style={styles.secondaryText}>Tozalash</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: guide }} onPress={onToggleGuide} style={({ pressed }) => [styles.secondary, guide && { backgroundColor: k.soft, borderColor: colors.primary, borderWidth: 1.5 }, pressed && styles.pressed]}><Text style={styles.secondaryText}>Andoza</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={done} onPress={() => setHint(true)} style={({ pressed }) => [styles.secondary, done && styles.disabled, pressed && styles.pressed]}><Text style={styles.secondaryText}>Yordam</Text></Pressable>
    </View>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  pad: { gap: 14 },
  cell: { alignSelf: 'center', borderRadius: 26, borderWidth: 1, overflow: 'hidden', shadowColor: colors.primary, shadowOpacity: 0.14, shadowOffset: { width: 0, height: 10 }, shadowRadius: 24, elevation: 3 },
  counter: { alignSelf: 'center', color: colors.secondary, fontSize: 11, fontWeight: '800', marginTop: -6 },
  cellWrap: { alignSelf: 'center' },
  counterOverlay: { position: 'absolute', right: 12, top: 10 },
  counterText: { color: colors.secondary, fontSize: 11, fontWeight: '800' },
  buttons: { flexDirection: 'row', gap: 8 },
  primary: { flex: 1, minHeight: 50, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: colors.onPrimary, fontSize: 14, fontWeight: '800' },
  secondary: { flex: 1, minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: colors.text, fontSize: 13, fontWeight: '800' },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
});
