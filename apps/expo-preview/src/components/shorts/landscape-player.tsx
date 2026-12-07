import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { Animated, Easing, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '../island-tab-bar';
import type { ShortPlayback, WordState } from '../../lib/shorts-api';
import { activeLineIndex, clock, type ShortLine } from '../../lib/shorts-model';
import { BackIcon, ExitFullscreenIcon, ForwardIcon, MicIcon, PanelIcon, PauseIcon, PlayIcon, RepeatIcon } from './icons';
import { D } from './palette';
import type { PlayerHandle } from './player-types';
import { openWordAt } from './short-view';
import { SubtitleText } from './subtitle-text';
import { CompactWordCard, type OpenWord } from './word-sheet';
import { YouTubePlayer } from './youtube-player';

export type SubtitleMode = 'both' | 'jp' | 'off';
const MODE_LABEL: Record<SubtitleMode, string> = { both: 'JP + UZ', jp: 'JP', off: 'o‘chiq' };
const NEXT_MODE: Record<SubtitleMode, SubtitleMode> = { both: 'jp', jp: 'off', off: 'both' };
const RATES = [1, 0.75, 0.5] as const;

/**
 * The clip's time window in ms, for the progress bar. The length YouTube
 * reports wins over the one saved with the video: a wrong saved length would
 * put the middle of the bar past the end of the video, and YouTube then
 * starts it again from 0:00.
 */
export function clipWindow(playback: ShortPlayback, durationSec: number, reportedSec: number) {
  const from = (playback.start ?? 0) * 1000;
  const videoEnd = reportedSec > 0 ? reportedSec * 1000 : null;
  let to = playback.end != null ? playback.end * 1000 : videoEnd ?? from + Math.max(0, durationSec) * 1000;
  if (videoEnd != null) to = Math.min(to, videoEnd);
  return { from, to: Math.max(from + 1, to) };
}

/**
 * The progress bar: tap anywhere or drag the knob. While dragging only the
 * bar moves; the video jumps once, where the finger is let go.
 * `turned`: the bar is drawn turned a quarter (sideways full screen), so the
 * finger moves along the screen's height.
 */
export function SeekBar({ position, from, to, lines, onSeek, ticks = false, turned = false }: {
  position: number; from: number; to: number; lines: ShortLine[]; onSeek: (ms: number) => void; ticks?: boolean; turned?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const latest = useRef({ width, from, to, onSeek, turned });
  latest.current = { width, from, to, onSeek, turned };
  const startX = useRef(0);
  const msAt = (x: number) => {
    const { width: w, from: a, to: b } = latest.current;
    return w > 0 ? a + Math.min(1, Math.max(0, x / w)) * (b - a) : a;
  };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    // Children take no touches, so this is measured from the bar's own left edge.
    onPanResponderGrant: event => { startX.current = event.nativeEvent.locationX; setDrag(msAt(startX.current)); },
    onPanResponderMove: (_, g) => setDrag(msAt(startX.current + (latest.current.turned ? g.dy : g.dx))),
    onPanResponderRelease: (_, g) => { setDrag(null); latest.current.onSeek(msAt(startX.current + (latest.current.turned ? g.dy : g.dx))); },
    onPanResponderTerminate: () => setDrag(null),
  })).current;
  const shown = drag ?? position;
  const share = (ms: number) => Math.min(1, Math.max(0, (ms - from) / (to - from)));
  return <View accessible accessibilityRole="adjustable" accessibilityLabel="Video holati" accessibilityValue={{ min: 0, max: 100, now: Math.round(share(shown) * 100) }}
    accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
    onAccessibilityAction={event => onSeek(Math.min(to, Math.max(from, position + (event.nativeEvent.actionName === 'increment' ? 10_000 : -10_000))))}
    onLayout={event => setWidth(event.nativeEvent.layout.width)} {...pan.panHandlers} style={styles.bar}>
    <View pointerEvents="none" style={styles.track}><View style={[styles.fill, { width: `${share(shown) * 100}%` }]} /></View>
    {ticks ? lines.slice(1).map(line => <View key={line.idx} pointerEvents="none" style={[styles.tick, { left: `${share(line.startMs) * 100}%` }]} />) : null}
    <View pointerEvents="none" style={[styles.knob, drag != null && styles.knobOn, { left: `${share(shown) * 100}%` }]} />
  </View>;
}

/**
 * The long video full screen, sideways (the app stays portrait, so the whole
 * layer is turned a quarter when the phone is upright). Two states:
 *  - «Uzun 2» (design LongAppLand): the video fills the screen, our controls
 *    and the subtitle over it;
 *  - «Uzun 4» (design LongYtLand), opened with the panel button: the video
 *    slides into the left part and the subtitle panel comes in from the right.
 * A tapped word opens a compact card in the bottom-left corner; the video
 * waits until it is closed.
 */
export function LandscapePlayer({ visible, shortId, title, playback, durationSec, lines, startMs, rate: initialRate, states, onSaved, onClose, onSpeak }: {
  visible: boolean; shortId: string; title: string; playback: ShortPlayback; durationSec: number; lines: ShortLine[]; startMs: number; rate: number;
  states: Record<string, WordState>; onSaved: (wordIds: string[]) => void;
  onClose: (positionMs: number, rate: number) => void;
  /** «Shu gapni ayting»: leave full screen and practise this line. */
  onSpeak: (lineIndex: number, positionMs: number, rate: number) => void;
}) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const turn = window.height > window.width;
  const W = turn ? window.height : window.width;
  const H = turn ? window.width : window.height;
  const side = turn ? Math.max(insets.top, insets.bottom, 24) : Math.max(insets.left, insets.right, 24);
  const player = useRef<PlayerHandle>(null);
  const [playing, setPlaying] = useState(true);
  const [position, setPosition] = useState(startMs);
  const [reported, setReported] = useState(0);
  const [mode, setMode] = useState<SubtitleMode>('both');
  const [rate, setRate] = useState(initialRate);
  const [split, setSplit] = useState(false);
  const [open, setOpen] = useState<OpenWord | null>(null);
  /** 0 = the video fills the screen, 1 = video left, panel right. */
  const shift = useRef(new Animated.Value(0)).current;
  const ready = useRef(false);
  const wasPlaying = useRef(true);

  const lineIndex = activeLineIndex(lines, position);
  const line = lineIndex >= 0 ? lines[lineIndex] : null;
  const { from, to } = clipWindow(playback, durationSec, reported);
  const seek = (ms: number) => { player.current?.seekTo(ms); setPosition(ms); setPlaying(true); };
  const step = (delta: number) => {
    const target = lines[Math.min(lines.length - 1, Math.max(0, (lineIndex < 0 ? 0 : lineIndex) + delta))];
    if (target) seek(target.startMs);
  };
  const cycleRate = () => { const next = RATES[(RATES.indexOf(rate as (typeof RATES)[number]) + 1) % RATES.length]; setRate(next); player.current?.setRate(next); };

  // The split layout, after the board: video 540×304 of 844×390, panel 304 wide.
  const panelW = Math.round(Math.min(380, Math.max(270, W * 0.36)));
  const leftW = W - panelW;
  const videoH = Math.round(Math.min(H - 64, leftW * 9 / 16));
  const toggleSplit = (next: boolean) => {
    setSplit(next);
    Animated.timing(shift, { toValue: next ? 1 : 0, duration: reduceMotion ? 0 : 420, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  };
  const fullOnly = shift.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: 'clamp' });
  const splitOnly = shift.interpolate({ inputRange: [0.6, 1], outputRange: [0, 1], extrapolate: 'clamp' });

  const openWord = (lineIdx: number, wordIndex: number) => {
    const target = openWordAt(lines, lineIdx, wordIndex);
    if (!target) return;
    wasPlaying.current = playing || !!open;
    setPlaying(false);
    setOpen(target);
  };
  const closeWord = () => { setOpen(null); if (wasPlaying.current) setPlaying(true); };
  const speak = (idx: number) => { setOpen(null); onSpeak(idx, position, rate); };
  const upcoming = lines.slice(Math.max(0, lineIndex + 1));

  return <Modal visible={visible} animationType="fade" onRequestClose={() => (open ? closeWord() : split ? toggleSplit(false) : onClose(position, rate))} supportedOrientations={['portrait', 'landscape']}>
    <StatusBar hidden />
    <View style={styles.root}>
      <View style={[styles.layer, { width: W, height: H }, turn && { left: (window.width - W) / 2, top: (window.height - H) / 2, transform: [{ rotate: '90deg' }] }]}>
        {/* The video: the whole screen, or the top of the left part. */}
        <Animated.View style={[styles.video, { width: shift.interpolate({ inputRange: [0, 1], outputRange: [W, leftW] }), height: shift.interpolate({ inputRange: [0, 1], outputRange: [H, videoH] }) }]}>
          {visible ? <YouTubePlayer ref={player} bare videoId={playback.videoId} start={Math.floor(startMs / 1000)} end={playback.end} playing={playing}
            onDuration={seconds => { setReported(seconds); if (!ready.current) { ready.current = true; player.current?.seekTo(startMs); player.current?.setRate(rate); } }}
            onTime={setPosition} onPlayingChange={setPlaying} style={StyleSheet.absoluteFill} /> : null}
          <Pressable accessibilityRole="button" accessibilityLabel={playing ? 'Pauza' : 'Davom ettirish'} onPress={() => (open ? closeWord() : setPlaying(p => !p))} style={StyleSheet.absoluteFill} />
          {/* Split: only a thin bar on the video; the words are in the panel. */}
          <Animated.View pointerEvents={split ? 'box-none' : 'none'} style={[styles.miniBar, { opacity: splitOnly }]}>
            <LinearGradient pointerEvents="none" colors={['rgba(22,21,20,0)', 'rgba(22,21,20,0.8)']} style={StyleSheet.absoluteFill} />
            <Text style={styles.time}>{clock((position - from) / 1000)}</Text>
            <View style={{ flex: 1 }}><SeekBar position={position} from={from} to={to} lines={lines} onSeek={seek} turned={turn} /></View>
            <Text style={styles.time}>{clock((to - from) / 1000)}</Text>
          </Animated.View>
        </Animated.View>

        {/* «Uzun 2»: everything over the video. */}
        <Animated.View pointerEvents={split ? 'none' : 'box-none'} style={[StyleSheet.absoluteFill, { opacity: fullOnly }]}>
          <LinearGradient pointerEvents="none" colors={['rgba(22,21,20,0.75)', 'rgba(22,21,20,0)']} style={[styles.shadeTop]} />
          <LinearGradient pointerEvents="none" colors={['rgba(22,21,20,0)', 'rgba(22,21,20,0.9)']} style={[styles.shadeBottom]} />

          <View style={[styles.top, { paddingHorizontal: side }]} pointerEvents="box-none">
            <Pressable accessibilityRole="button" accessibilityLabel="To‘liq ekrandan chiqish" onPress={() => onClose(position, rate)} style={styles.round}>
              <ExitFullscreenIcon size={20} />
            </Pressable>
            <Text style={styles.title} numberOfLines={1}>{title}{lines.length ? <Text style={{ color: D.secondary }}> · gap {Math.max(1, lineIndex + 1)} / {lines.length}</Text> : null}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Subtitr: ${MODE_LABEL[mode]}`} onPress={() => setMode(NEXT_MODE[mode])} style={styles.chip}>
              <Text style={styles.chipText}>Subtitr: {MODE_LABEL[mode]}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`Tezlik ${rate}x`} onPress={cycleRate} style={styles.chip}>
              <Text style={styles.chipText}>{rate}x</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Gapni takrorlash" onPress={() => step(0)} style={[styles.round, styles.small]}>
              <RepeatIcon size={18} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Subtitr paneli: video chapga, gaplar o‘ngda" onPress={() => { setOpen(null); toggleSplit(true); }} style={[styles.round, styles.small, styles.panelButton]}>
              <PanelIcon size={19} color={D.onPrimary} />
            </Pressable>
          </View>

          <Pressable accessibilityRole="button" accessibilityLabel="Oldingi gap" onPress={() => step(-1)} style={[styles.round, styles.side, { left: side }]}>
            <BackIcon size={20} width={2.4} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Keyingi gap" onPress={() => step(1)} style={[styles.round, styles.side, { right: side }]}>
            <ForwardIcon size={20} />
          </Pressable>

          {line && mode !== 'off' && !open ? <View style={[styles.subtitle, { left: side + 60, right: side + 60 }]} pointerEvents="box-none">
            <SubtitleText line={line} positionMs={position} size={28} align="center" onWord={i => openWord(lineIndex, i)} />
            {mode === 'both' ? <Text style={styles.uz}>{line.uz}</Text> : null}
          </View> : null}

          <View style={[styles.bottom, { paddingHorizontal: side }]}>
            <Pressable accessibilityRole="button" accessibilityLabel={playing ? 'Pauza' : 'Davom ettirish'} onPress={() => setPlaying(p => !p)} hitSlop={8}>
              {playing ? <PauseIcon /> : <PlayIcon />}
            </Pressable>
            <Text style={styles.time}>{clock((position - from) / 1000)}</Text>
            <View style={{ flex: 1 }}><SeekBar position={position} from={from} to={to} lines={lines} onSeek={seek} ticks turned={turn} /></View>
            <Text style={styles.time}>{clock((to - from) / 1000)}</Text>
          </View>
        </Animated.View>

        {/* «Uzun 4»: our controls under the video, on the left. */}
        <Animated.View pointerEvents={split ? 'box-none' : 'none'} style={[styles.under, { top: videoH, width: leftW, height: H - videoH, paddingLeft: side, opacity: splitOnly }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="To‘liq ekrandan chiqish" onPress={() => onClose(position, rate)} style={styles.dark}>
            <BackIcon size={20} />
          </Pressable>
          <Text style={[styles.title, { fontSize: 14 }]} numberOfLines={1}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Oldingi gap" onPress={() => step(-1)} style={styles.dark}><BackIcon size={18} width={2.4} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Gapni takrorlash" onPress={() => step(0)} style={styles.dark}><RepeatIcon size={18} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Keyingi gap" onPress={() => step(1)} style={styles.dark}><ForwardIcon size={18} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Tezlik ${rate}x`} onPress={cycleRate} style={[styles.dark, { width: undefined, paddingHorizontal: 12 }]}><Text style={styles.chipText}>{rate}x</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Panelni yopish: video butun ekranga" onPress={() => toggleSplit(false)} style={[styles.dark, styles.panelButton]}>
            <PanelIcon size={19} color={D.onPrimary} />
          </Pressable>
        </Animated.View>

        {/* «Uzun 4»: the subtitle panel comes in from the right. */}
        <Animated.View pointerEvents={split ? 'auto' : 'none'} style={[styles.panel, { width: panelW, paddingRight: turn ? 0 : Math.max(0, insets.right), transform: [{ translateX: shift.interpolate({ inputRange: [0, 1], outputRange: [panelW, 0] }) }] }]}>
          <View style={styles.current}>
            <Text style={styles.eyebrow}>{line ? `${clock((line.startMs - from) / 1000)} · GAP ${lineIndex + 1} / ${lines.length}` : `GAP 0 / ${lines.length}`}</Text>
            {line ? <>
              <SubtitleText line={line} positionMs={position} size={22} variant="plain" shadow={false} selected={open?.lineIndex === lineIndex ? open.wordIndex : null} onWord={i => openWord(lineIndex, i)} />
              {line.romaji ? <Text style={styles.romaji}>{line.romaji}</Text> : null}
              <Text style={styles.panelUz}>{line.uz}</Text>
            </> : <Text style={styles.panelUz}>Video boshlanishi bilan gaplar shu yerda chiqadi.</Text>}
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 4 }}>
            {upcoming.map(l => <Pressable key={l.idx} accessibilityRole="button" accessibilityLabel={`${l.jp}. Shu joydan eshitish`} onPress={() => seek(l.startMs)} style={({ pressed }) => [styles.next, pressed && { opacity: 0.7 }]}>
              <Text style={styles.nextTime}>{clock((l.startMs - from) / 1000)}</Text>
              <Text style={styles.nextJp} numberOfLines={2}>{l.jp}</Text>
            </Pressable>)}
          </ScrollView>
          <Pressable accessibilityRole="button" disabled={lineIndex < 0} onPress={() => speak(Math.max(0, lineIndex))} style={({ pressed }) => [styles.speak, pressed && { opacity: 0.85 }]}>
            <MicIcon /><Text style={styles.speakText}>Shu gapni ayting</Text>
          </Pressable>
        </Animated.View>

        {/* A tapped word: a compact card in the bottom-left corner. */}
        {open ? <View style={[styles.wordCard, { left: split ? 12 : side, width: Math.min(400, (split ? leftW : W * 0.5) - (split ? 24 : side)), maxHeight: H - 24 }]}>
          <CompactWordCard shortId={shortId} open={open} state={open.word ? states[open.word.id] : undefined} onSaved={id => onSaved([id])} onClose={closeWord} onSpeak={speak} />
        </View> : null}
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  layer: { position: 'absolute', left: 0, top: 0, backgroundColor: D.background, overflow: 'hidden' },
  video: { position: 'absolute', left: 0, top: 0, backgroundColor: '#000', overflow: 'hidden' },
  miniBar: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 40, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  panelButton: { backgroundColor: D.primary },
  under: { position: 'absolute', left: 0, paddingRight: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  dark: { width: 42, height: 42, borderRadius: 21, backgroundColor: D.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  panel: { position: 'absolute', right: 0, top: 0, bottom: 0, backgroundColor: D.background, borderLeftWidth: 1, borderLeftColor: D.border },
  current: { padding: 14, gap: 4, backgroundColor: D.surface, borderBottomWidth: 1, borderBottomColor: D.border },
  eyebrow: { color: D.accent, fontSize: 12, fontWeight: '800', letterSpacing: 0.7 },
  romaji: { color: D.accent, fontSize: 13, fontWeight: '700' },
  panelUz: { color: D.soft, fontSize: 13, fontWeight: '600' },
  next: { flexDirection: 'row', gap: 10, paddingVertical: 8, paddingHorizontal: 14 },
  nextTime: { width: 34, color: D.muted, fontSize: 12, fontWeight: '800', paddingTop: 2 },
  nextJp: { flex: 1, color: D.secondary, fontSize: 15, fontWeight: '700' },
  speak: { margin: 12, marginTop: 6, height: 44, borderRadius: 22, backgroundColor: D.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  speakText: { color: D.onPrimary, fontSize: 14, fontWeight: '800' },
  wordCard: { position: 'absolute', bottom: 12 },
  shadeTop: { position: 'absolute', left: 0, right: 0, top: 0, height: 90 },
  shadeBottom: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 170 },
  top: { position: 'absolute', left: 0, right: 0, top: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: D.scrim, alignItems: 'center', justifyContent: 'center' },
  small: { width: 40, height: 40, borderRadius: 20 },
  title: { flex: 1, color: D.text, fontSize: 16, fontWeight: '800' },
  chip: { height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: D.scrim, justifyContent: 'center' },
  chipText: { color: D.text, fontSize: 13, fontWeight: '800' },
  side: { position: 'absolute', bottom: 74 },
  subtitle: { position: 'absolute', bottom: 60, alignItems: 'center', gap: 4 },
  uz: { color: D.soft, fontSize: 16, fontWeight: '700', textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  time: { color: D.text, fontSize: 12, fontWeight: '800', minWidth: 32, textAlign: 'center' },
  bar: { height: 28, justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(250,249,246,0.3)', overflow: 'hidden' },
  fill: { height: 4, backgroundColor: D.primary },
  tick: { position: 'absolute', top: 9, width: 2, height: 10, marginLeft: -1, backgroundColor: D.text },
  knob: { position: 'absolute', width: 12, height: 12, borderRadius: 6, marginLeft: -6, backgroundColor: D.primary },
  knobOn: { width: 18, height: 18, borderRadius: 9, marginLeft: -9 },
});
