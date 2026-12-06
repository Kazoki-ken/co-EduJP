import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { Modal, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ShortPlayback } from '../../lib/shorts-api';
import { activeLineIndex, clock, type ShortLine } from '../../lib/shorts-model';
import { BackIcon, ExitFullscreenIcon, ForwardIcon, PauseIcon, PlayIcon, RepeatIcon } from './icons';
import { D } from './palette';
import type { PlayerHandle } from './player-types';
import { SubtitleText } from './subtitle-text';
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
 * Design «LongAppLand»: the long video full screen, sideways. The app stays
 * portrait, so the whole layer is turned a quarter when the phone is upright.
 */
export function LandscapePlayer({ visible, title, playback, durationSec, lines, startMs, rate: initialRate, onClose, onWord }: {
  visible: boolean; title: string; playback: ShortPlayback; durationSec: number; lines: ShortLine[]; startMs: number; rate: number;
  onClose: (positionMs: number, rate: number) => void; onWord: (lineIndex: number, wordIndex: number, positionMs: number) => void;
}) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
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
  const ready = useRef(false);

  const lineIndex = activeLineIndex(lines, position);
  const line = lineIndex >= 0 ? lines[lineIndex] : null;
  const { from, to } = clipWindow(playback, durationSec, reported);
  const seek = (ms: number) => { player.current?.seekTo(ms); setPosition(ms); setPlaying(true); };
  const step = (delta: number) => {
    const target = lines[Math.min(lines.length - 1, Math.max(0, (lineIndex < 0 ? 0 : lineIndex) + delta))];
    if (target) seek(target.startMs);
  };

  return <Modal visible={visible} animationType="fade" onRequestClose={() => onClose(position, rate)} supportedOrientations={['portrait', 'landscape']}>
    <StatusBar hidden />
    <View style={styles.root}>
      <View style={[styles.layer, { width: W, height: H }, turn && { left: (window.width - W) / 2, top: (window.height - H) / 2, transform: [{ rotate: '90deg' }] }]}>
        {visible ? <YouTubePlayer ref={player} bare videoId={playback.videoId} start={Math.floor(startMs / 1000)} end={playback.end} playing={playing}
          onDuration={seconds => { setReported(seconds); if (!ready.current) { ready.current = true; player.current?.seekTo(startMs); player.current?.setRate(rate); } }}
          onTime={setPosition} onPlayingChange={setPlaying} style={StyleSheet.absoluteFill} /> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={playing ? 'Pauza' : 'Davom ettirish'} onPress={() => setPlaying(p => !p)} style={StyleSheet.absoluteFill} />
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
          <Pressable accessibilityRole="button" accessibilityLabel={`Tezlik ${rate}x`} onPress={() => { const next = RATES[(RATES.indexOf(rate as (typeof RATES)[number]) + 1) % RATES.length]; setRate(next); player.current?.setRate(next); }} style={styles.chip}>
            <Text style={styles.chipText}>{rate}x</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Gapni takrorlash" onPress={() => step(0)} style={[styles.round, styles.small]}>
            <RepeatIcon size={18} />
          </Pressable>
        </View>

        <Pressable accessibilityRole="button" accessibilityLabel="Oldingi gap" onPress={() => step(-1)} style={[styles.round, styles.side, { left: side }]}>
          <BackIcon size={20} width={2.4} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Keyingi gap" onPress={() => step(1)} style={[styles.round, styles.side, { right: side }]}>
          <ForwardIcon size={20} />
        </Pressable>

        {line && mode !== 'off' ? <View style={[styles.subtitle, { left: side + 60, right: side + 60 }]} pointerEvents="box-none">
          <SubtitleText line={line} positionMs={position} size={28} align="center" onWord={i => onWord(lineIndex, i, position)} />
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
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  layer: { position: 'absolute', left: 0, top: 0, backgroundColor: '#000', overflow: 'hidden' },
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
