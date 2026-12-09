import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, Text, TextInput, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import Animated, {
  Easing, FadeIn, FadeInDown, FadeOut, FadeOutDown, LinearTransition, ZoomIn, ZoomOut,
  useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { FLICK_DIRS, KANA_KEYS, inScript, type FlickDir } from '../../lib/kana-input';
import { feedbackColors, lightColors, radius, useTheme, type ThemeColors } from '../../lib/theme';
import { TAP_CYCLE_MS, type KanaComposer } from '../../lib/use-kana-composer';

/**
 * A 12-key Japanese keyboard (the phone "flick" layout) for the writing game,
 * so it works on phones without a Japanese keyboard installed. Mirror of the
 * website's components/games/KanaKeyboard.tsx.
 *
 *   →      あ  か  さ   ⌫
 *   あ/ア  た  な  は   空白
 *   ⌫all   ま  や  ら   ↵
 *   ⌨      小  わ  、。  ↵
 *
 * Tap a key repeatedly to cycle (あ → い → う…), or press and slide
 * ← ↑ → ↓ for い う え お in one move. 小゛゜ turns the last kana into its
 * small / voiced form (か → が, は → ば → ぱ, つ → っ → づ).
 */

const SPRING = { damping: 18, stiffness: 520, mass: 0.6 };
const KEY_HEIGHT = 48;
const GAP = 6;
const FLICK_THRESHOLD = 16;
const GUIDE_DELAY_MS = 320;
const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);

/** Web: keep the browser from scrolling or selecting text while flicking. */
const webTouch = Platform.OS === 'web' ? { touchAction: 'none', userSelect: 'none', cursor: 'pointer' } as unknown as ViewStyle : undefined;

const tick = () => { void Haptics.selectionAsync().catch(() => {}); };

function palette(colors: ThemeColors) {
  return colors === lightColors
    ? { tray: '#F1EFEA', trayBorder: '#E2DED6', kana: '#FFFFFF', kanaPressed: '#E9E6E0', fn: '#E2DED6', fnPressed: '#D3CEC4', edge: 'rgba(0,0,0,0.14)', active: '#E6ECCB' }
    : { tray: '#1C1A19', trayBorder: '#2E2A27', kana: '#34302D', kanaPressed: '#2A2725', fn: '#262321', fnPressed: '#3A3532', edge: 'rgba(0,0,0,0.45)', active: '#3A4220' };
}
type Palette = ReturnType<typeof palette>;

// ─── Keys ────────────────────────────────────────────────────────────────────

type Tone = 'kana' | 'fn' | 'active' | 'primary';

function useKeyStyle(pressed: boolean, tone: Tone, colors: ThemeColors, p: Palette) {
  const scale = useSharedValue(1);
  useEffect(() => { scale.value = withSpring(pressed ? 0.92 : 1, SPRING); }, [pressed, scale]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const backgroundColor = tone === 'primary' ? (pressed ? colors.primaryDark : colors.primary)
    : tone === 'active' ? p.active
      : tone === 'kana' ? (pressed ? p.kanaPressed : p.kana)
        : (pressed ? p.fnPressed : p.fn);
  return [animated, { backgroundColor, borderBottomColor: tone === 'kana' && !pressed ? p.edge : 'transparent' }] as const;
}

/** A function key; `repeat` keeps firing while held (⌫). */
function FnKey({ label, onPress, tone = 'fn', style, repeat = false, side = false, children }: {
  label: string; onPress: () => void; tone?: Tone; style?: ViewStyle; repeat?: boolean;
  /** In the right-hand column: fixed height instead of sharing a row's width. */
  side?: boolean; children: ReactNode;
}) {
  const { colors, styles } = useTheme(createStyles);
  const p = palette(colors);
  const [pressed, setPressed] = useState(false);
  const keyStyle = useKeyStyle(pressed, tone, colors, p);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const press = useRef(onPress);
  press.current = onPress;
  const stop = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } };
  useEffect(() => stop, []);

  return <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    onPressIn={() => {
      setPressed(true); tick();
      if (repeat) {
        press.current();
        const loop = (ms: number) => { timer.current = setTimeout(() => { press.current(); loop(60); }, ms); };
        loop(420);
      }
    }}
    onPressOut={() => { setPressed(false); stop(); }}
    onPress={() => { if (!repeat) press.current(); }}
    style={[styles.keySlot, !side && styles.grow, style, webTouch]}
  >
    <Animated.View style={[styles.key, ...keyStyle]}>{children}</Animated.View>
  </Pressable>;
}

/** Where a flick guide petal sits around its key. */
const petalOffset = (d: FlickDir, w: number, h: number) => ({
  center: { left: 0, top: 0 },
  left: { left: -w - GAP, top: 0 },
  up: { left: 0, top: -h - GAP },
  right: { left: w + GAP, top: 0 },
  down: { left: 0, top: h + GAP },
})[d];

function FlickKey({ keyId, composer, label, onGuide, children }: {
  keyId: string; composer: KanaComposer; label: string; onGuide: (open: boolean) => void; children?: ReactNode;
}) {
  const { colors, styles } = useTheme(createStyles);
  const p = palette(colors);
  const key = KANA_KEYS[keyId];
  const [pressed, setPressed] = useState(false);
  const [dir, setDir] = useState<FlickDir | null>(null);
  const [guide, setGuide] = useState(false);
  const [size, setSize] = useState({ w: 60, h: KEY_HEIGHT });
  const keyStyle = useKeyStyle(pressed, 'kana', colors, p);
  const guideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cycleDot = useSharedValue(0);
  const cycling = composer.pending?.keyId === keyId;
  const nonce = composer.pending?.nonce;

  const live = useRef({ composer, dir, guide, onGuide });
  live.current = { composer, dir, guide, onGuide };

  useEffect(() => { onGuide(guide); }, [guide]); // eslint-disable-line react-hooks/exhaustive-deps

  // The key being cycled shows a dot that fades with the pause timer.
  useEffect(() => {
    if (!cycling) { cycleDot.value = withTiming(0, { duration: 120 }); return; }
    cycleDot.value = 1;
    cycleDot.value = withTiming(0, { duration: TAP_CYCLE_MS, easing: Easing.linear });
  }, [cycling, nonce, cycleDot]);
  const dotStyle = useAnimatedStyle(() => ({ opacity: cycleDot.value, transform: [{ scale: 0.4 + cycleDot.value * 0.6 }] }));

  const responder = useMemo(() => {
    const end = () => {
      setPressed(false); setDir(null); setGuide(false);
      if (guideTimer.current) { clearTimeout(guideTimer.current); guideTimer.current = null; }
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !live.current.composer.disabled,
      onMoveShouldSetPanResponder: () => false,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        setPressed(true); tick();
        guideTimer.current = setTimeout(() => setGuide(true), GUIDE_DELAY_MS);
      },
      onPanResponderMove: (_, g) => {
        const { dir: current, guide: shown } = live.current;
        if (Math.hypot(g.dx, g.dy) < FLICK_THRESHOLD) { if (current) setDir(null); return; }
        const d: FlickDir = Math.abs(g.dx) > Math.abs(g.dy) ? (g.dx < 0 ? 'left' : 'right') : (g.dy < 0 ? 'up' : 'down');
        const usable = key.flick[FLICK_DIRS.indexOf(d)] ? d : null;
        if (usable !== current) { setDir(usable); if (usable) tick(); }
        if (!shown) setGuide(true);
      },
      onPanResponderRelease: () => {
        const { composer: c, dir: d, guide: shown } = live.current;
        if (d && d !== 'center') c.flick(keyId, d);
        else if (!shown) c.tap(keyId);
        else c.flick(keyId, 'center');
        end();
      },
      onPanResponderTerminate: end,
    });
  }, [key, keyId]);

  useEffect(() => () => { if (guideTimer.current) clearTimeout(guideTimer.current); }, []);

  const main = inScript(key.flick[0], composer.script);
  return <View
    style={[styles.keySlot, styles.grow, guide && styles.raised]}
    onLayout={(e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
  >
    <View accessible accessibilityRole="button" accessibilityLabel={label} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => composer.tap(keyId)} style={[StyleSheet.absoluteFill, webTouch]} {...responder.panHandlers}>
      <Animated.View style={[styles.key, ...keyStyle]}>
        {children ?? <Animated.Text key={main} entering={FadeIn.duration(160)} exiting={FadeOut.duration(100)} style={styles.kanaLabel}>{main}</Animated.Text>}
        <Animated.View pointerEvents="none" style={[styles.cycleDot, { backgroundColor: colors.primary }, dotStyle]} />
      </Animated.View>
    </View>

    {guide ? <Animated.View pointerEvents="none" entering={ZoomIn.duration(140)} exiting={FadeOut.duration(90)} style={StyleSheet.absoluteFill}>
      {FLICK_DIRS.map((d) => {
        const ch = key.flick[FLICK_DIRS.indexOf(d)];
        if (!ch) return null;
        const active = (dir ?? 'center') === d;
        return <View key={d} style={[styles.petal, { width: size.w, height: size.h, ...petalOffset(d, size.w, size.h), backgroundColor: active ? colors.primary : p.kana, borderColor: active ? colors.primary : p.trayBorder }]}>
          <Text style={[styles.petalText, { color: active ? colors.onPrimary : colors.text }]}>{inScript(ch, composer.script)}</Text>
        </View>;
      })}
    </Animated.View> : null}
  </View>;
}

// ─── Keyboard ────────────────────────────────────────────────────────────────

export function KanaKeyboard({ composer }: { composer: KanaComposer }) {
  const { colors, styles } = useTheme(createStyles);
  const p = palette(colors);
  const reduceMotion = useReducedMotion();
  // The row whose flick guide is open draws above the others.
  const [openRow, setOpenRow] = useState<number | null>(null);
  if (composer.mode !== 'kana') return null;

  const kata = composer.script === 'kata';
  const hasText = composer.value.trim().length > 0;
  const composing = !!composer.pending || !!composer.romaji;
  const guideFor = (row: number) => (open: boolean) => setOpenRow((current) => open ? row : current === row ? null : current);
  const flick = (keyId: string, label: string, row: number, children?: ReactNode) =>
    <FlickKey keyId={keyId} composer={composer} label={label} onGuide={guideFor(row)}>{children}</FlickKey>;
  const rowStyle = (row: number) => [styles.row, openRow === row && styles.raised];

  return <Animated.View
    entering={reduceMotion ? undefined : FadeInDown.duration(320).easing(EASE_OUT)}
    exiting={reduceMotion ? undefined : FadeOutDown.duration(220)}
    layout={LinearTransition.duration(260).easing(EASE_OUT)}
  >
    <View
      accessibilityLabel="Yapon klaviaturasi"
      style={[styles.tray, { backgroundColor: p.tray, borderColor: p.trayBorder }, composer.disabled && styles.trayDisabled]}
      pointerEvents={composer.disabled ? 'none' : 'auto'}
    >
      <View style={[styles.block, openRow !== null && styles.raised]}>
        <View style={rowStyle(0)}>
          <FnKey label="Keyingi harf" onPress={composer.commit} tone={composing ? 'active' : 'fn'}><Ionicons name="arrow-forward" size={20} color={composing ? colors.primary : colors.text} /></FnKey>
          {flick('a', 'あ — a i u e o', 0)}
          {flick('ka', 'か — ka ki ku ke ko', 0)}
          {flick('sa', 'さ — sa shi su se so', 0)}
        </View>
        <View style={rowStyle(1)}>
          <FnKey label={kata ? 'Hiraganaga o‘tish' : 'Katakanaga o‘tish'} onPress={composer.toggleScript} tone={kata ? 'active' : 'fn'}>
            <Text style={styles.scriptToggle}>
              <Text style={[styles.scriptChar, { color: kata ? colors.muted : colors.text, fontSize: kata ? 12 : 15 }]}>あ</Text>
              <Text style={[styles.scriptSlash, { color: colors.muted }]}> / </Text>
              <Text style={[styles.scriptChar, { color: kata ? colors.primary : colors.muted, fontSize: kata ? 15 : 12 }]}>ア</Text>
            </Text>
          </FnKey>
          {flick('ta', 'た — ta chi tsu te to', 1)}
          {flick('na', 'な — na ni nu ne no', 1)}
          {flick('ha', 'は — ha hi fu he ho', 1)}
        </View>
        <View style={rowStyle(2)}>
          <FnKey label="Hammasini o‘chirish" onPress={composer.clear}><MaterialCommunityIcons name="eraser" size={20} color={colors.text} /></FnKey>
          {flick('ma', 'ま — ma mi mu me mo', 2)}
          {flick('ya', 'や — ya yu yo', 2)}
          {flick('ra', 'ら — ra ri ru re ro', 2)}
        </View>
        <View style={rowStyle(3)}>
          <FnKey label="Telefon klaviaturasidan yozish" onPress={() => composer.setMode('native')}><MaterialCommunityIcons name="keyboard-close-outline" size={21} color={colors.text} /></FnKey>
          <FnKey label="Kichik, ゛ yoki ゜ (か→が, は→ぱ, つ→っ)" onPress={composer.modify}>
            <View style={styles.modifier}><Text style={styles.kanaLabel}>小</Text><Text style={[styles.modifierMarks, { color: colors.muted }]}>゛゜</Text></View>
          </FnKey>
          {flick('wa', 'わ — wa wo n ー', 3)}
          {flick('punct', 'Tinish belgilari', 3, <Text style={[styles.punct, { color: colors.secondary }]}>、。?!</Text>)}
        </View>
      </View>

      <View style={styles.side}>
        <FnKey label="O‘chirish" onPress={composer.backspace} repeat side><Ionicons name="backspace-outline" size={22} color={colors.text} /></FnKey>
        <FnKey label="Bo‘sh joy" onPress={composer.space} side><Text style={styles.space}>空白</Text></FnKey>
        <FnKey label="Javobni yuborish" onPress={composer.submit} tone={hasText ? 'primary' : 'fn'} side style={styles.enter}>
          <Ionicons name="return-down-back" size={24} color={hasText ? colors.onPrimary : colors.text} />
        </FnKey>
      </View>
    </View>
    <Text style={[styles.hint, { color: colors.muted }]}>Bosib suring: ← い · ↑ う · → え · ↓ お</Text>
  </Animated.View>;
}

// ─── Answer field ────────────────────────────────────────────────────────────

/**
 * The line the answer is written on: a display while our keyboard is shown
 * (the system keyboard stays closed), a normal TextInput in 'native' mode.
 */
export function KanaAnswerField({ composer, verdict, placeholder = 'Yaponchasini yozing…' }: {
  composer: KanaComposer; verdict: 'idle' | 'correct' | 'wrong'; placeholder?: string;
}) {
  const { colors, styles } = useTheme(createStyles);
  const fb = feedbackColors(colors);
  const reduceMotion = useReducedMotion();
  const native = composer.mode === 'native';
  const text = Array.from(composer.text);
  const romaji = Array.from(composer.romaji);
  const pendingIndex = composer.pending ? text.length - 1 : -1;
  const empty = !text.length && !romaji.length;

  const shake = useSharedValue(0);
  useEffect(() => {
    if (verdict !== 'wrong' || reduceMotion) return;
    shake.value = withSequence(withTiming(-7, { duration: 55 }), withTiming(7, { duration: 70 }), withTiming(-5, { duration: 65 }), withTiming(5, { duration: 65 }), withTiming(0, { duration: 60 }));
  }, [verdict, reduceMotion, shake]);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const caret = useSharedValue(1);
  useEffect(() => {
    caret.value = withRepeat(withSequence(withTiming(1, { duration: 80 }), withTiming(1, { duration: 420 }), withTiming(0, { duration: 120 }), withTiming(0, { duration: 380 })), -1);
  }, [caret]);
  const caretStyle = useAnimatedStyle(() => ({ opacity: caret.value }));

  // Underline of the kana still being cycled; it shrinks over the pause.
  const underline = useSharedValue(0);
  const nonce = composer.pending?.nonce;
  useEffect(() => {
    if (nonce === undefined) { underline.value = 0; return; }
    underline.value = 1;
    underline.value = withTiming(0, { duration: TAP_CYCLE_MS, easing: Easing.linear });
  }, [nonce, underline]);
  const underlineStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: underline.value }] }));

  const borderColor = verdict === 'correct' ? fb.okBorder : verdict === 'wrong' ? fb.errBorder : native ? colors.border : colors.primary;
  const backgroundColor = verdict === 'correct' ? fb.okBg : verdict === 'wrong' ? fb.errBg : colors.surface;
  const charEnter = reduceMotion ? FadeIn.duration(100) : ZoomIn.springify().damping(15).stiffness(420);
  const charExit = reduceMotion ? FadeOut.duration(80) : ZoomOut.duration(110);

  return <Animated.View layout={LinearTransition.duration(220)} style={[styles.field, { borderColor, backgroundColor }, shakeStyle]}>
    {native ? <TextInput
      value={composer.text}
      onChangeText={composer.setText}
      editable={!composer.disabled}
      autoFocus
      autoCapitalize="none"
      autoCorrect={false}
      placeholder="日本語 — kanji, hiragana yoki katakana"
      placeholderTextColor={colors.muted}
      selectionColor={colors.primary}
      returnKeyType="done"
      onSubmitEditing={composer.submit}
      style={styles.nativeInput}
    /> : <View accessible accessibilityLabel={`Javob: ${composer.value || 'bo‘sh'}`} style={styles.display}>
      {text.map((ch, i) => <Animated.View key={`${i}:${ch}`} entering={charEnter} exiting={charExit} style={styles.charBox}>
        <Text style={styles.char}>{ch === ' ' ? ' ' : ch}</Text>
        {i === pendingIndex ? <Animated.View style={[styles.underline, { backgroundColor: colors.primary }, underlineStyle]} /> : null}
      </Animated.View>)}
      {romaji.map((ch, i) => <Animated.View key={`r${text.length + i}:${ch}`} entering={charEnter} exiting={charExit} style={styles.charBox}>
        <Text style={[styles.char, styles.romaji, { color: colors.primary }]}>{ch}</Text>
      </Animated.View>)}
      {verdict === 'idle' ? <Animated.View style={[styles.caret, { backgroundColor: colors.primary }, caretStyle]} /> : null}
      {/* Waits for the old answer's letters to leave before fading in. */}
      {empty ? <Animated.Text entering={FadeIn.duration(160).delay(120)} exiting={FadeOut.duration(60)} numberOfLines={1} style={[styles.placeholder, { color: colors.muted }]}>{placeholder}</Animated.Text> : null}
    </View>}

    {native ? <Pressable accessibilityRole="button" accessibilityLabel="Ilovadagi yapon klaviaturasi" onPress={() => composer.setMode('kana')} hitSlop={8} style={styles.fieldButton}>
      <MaterialCommunityIcons name="keyboard-outline" size={21} color={colors.muted} />
    </Pressable> : null}
    <Pressable accessibilityRole="button" accessibilityLabel="Javobni yuborish" onPress={composer.submit} disabled={!composer.value.trim() || composer.disabled} hitSlop={8} style={({ pressed }) => [styles.fieldButton, (!composer.value.trim() || composer.disabled) && styles.dim, pressed && styles.pressed]}>
      <Ionicons name="send" size={19} color={colors.primary} />
    </Pressable>
  </Animated.View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  tray: { flexDirection: 'row', gap: GAP, padding: GAP, borderRadius: 22, borderWidth: 1 },
  trayDisabled: { opacity: 0.5 },
  block: { flex: 4, gap: GAP },
  side: { flex: 1, gap: GAP },
  row: { flexDirection: 'row', gap: GAP },
  raised: { zIndex: 20 },
  keySlot: { height: KEY_HEIGHT },
  grow: { flex: 1 },
  enter: { height: KEY_HEIGHT * 2 + GAP },
  key: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderBottomWidth: 1.5 },
  kanaLabel: { color: colors.text, fontSize: 22, fontWeight: '700' },
  cycleDot: { position: 'absolute', bottom: 5, width: 4, height: 4, borderRadius: 2 },
  petal: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 8 },
  petalText: { fontSize: 24, fontWeight: '700' },
  scriptToggle: { fontWeight: '800' },
  scriptChar: { fontWeight: '800' },
  scriptSlash: { fontSize: 11 },
  modifier: { flexDirection: 'row', alignItems: 'flex-start' },
  modifierMarks: { fontSize: 12, fontWeight: '800', marginLeft: 1 },
  punct: { fontSize: 15, fontWeight: '800', letterSpacing: 2.5 },
  space: { color: colors.text, fontSize: 17, fontWeight: '800' },
  hint: { textAlign: 'center', fontSize: 11, marginTop: 8 },
  field: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 2, borderRadius: radius.small + 4, paddingLeft: 16, paddingRight: 8, paddingVertical: 6 },
  display: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', minHeight: 36 },
  charBox: { position: 'relative' },
  char: { color: colors.text, fontSize: 26, fontWeight: '700', lineHeight: 34 },
  romaji: { fontWeight: '600', textDecorationLine: 'underline', textDecorationStyle: 'dotted' },
  underline: { position: 'absolute', left: 1, right: 1, bottom: 0, height: 3, borderRadius: 2, transformOrigin: 'left' },
  caret: { width: 2, height: 26, borderRadius: 1, marginLeft: 2 },
  placeholder: { position: 'absolute', left: 8, right: 0, fontSize: 15 },
  nativeInput: { flex: 1, minWidth: 0, color: colors.text, fontSize: 18, paddingVertical: 8 },
  fieldButton: { padding: 8, borderRadius: 10 },
  dim: { opacity: 0.3 },
  pressed: { opacity: 0.6 },
});
