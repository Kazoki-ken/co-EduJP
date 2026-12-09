import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ShortPlayback, WordState } from '../../lib/shorts-api';
import { activeLineIndex, clock, type ShortLine } from '../../lib/shorts-model';
import { BackIcon, ForwardIcon, MicIcon, RepeatIcon } from './icons';
import { D } from './palette';
import type { PlayerHandle } from './player-types';
import { openWordAt } from './short-view';
import { SubtitleText } from './subtitle-text';
import { CompactWordCard, type OpenWord } from './word-sheet';
import { YouTubePlayer } from './youtube-player';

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
 * The long video sideways (design «Uzun 7», like «Uzun 4»): the YouTube player
 * on the left exactly as YouTube draws it — its own controls, nothing of ours
 * on it (YouTube's rules) — our line controls under it, and on the right the
 * line being said, the next lines and «Shu gapni ayting». A tapped word opens
 * its card over the right panel, never over the video. The app stays
 * portrait, so the layer is turned a quarter when the phone is upright.
 */
export function LandscapePlayer({ visible, shortId, title, playback, durationSec, lines, startMs, rate: initialRate, states, onSaved, onClose, onSpeak }: {
  visible: boolean; shortId: string; title: string; playback: ShortPlayback; durationSec: number; lines: ShortLine[]; startMs: number; rate: number;
  states: Record<string, WordState>; onSaved: (wordIds: string[]) => void;
  onClose: (positionMs: number, rate: number) => void;
  /** «Shu gapni ayting»: leave this view and practise this line. */
  onSpeak: (lineIndex: number, positionMs: number, rate: number) => void;
}) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const turn = window.height > window.width;
  const W = turn ? window.height : window.width;
  const H = turn ? window.width : window.height;
  const side = turn ? Math.max(insets.top, insets.bottom, 16) : Math.max(insets.left, insets.right, 16);
  const player = useRef<PlayerHandle>(null);
  const [playing, setPlaying] = useState(true);
  const [position, setPosition] = useState(startMs);
  const [reported, setReported] = useState(0);
  const [rate, setRate] = useState(initialRate);
  const [open, setOpen] = useState<OpenWord | null>(null);
  const ready = useRef(false);
  const wasPlaying = useRef(true);

  const lineIndex = activeLineIndex(lines, position);
  const line = lineIndex >= 0 ? lines[lineIndex] : null;
  const { from } = clipWindow(playback, durationSec, reported);
  const seek = (ms: number) => { player.current?.seekTo(ms); setPosition(ms); setPlaying(true); };
  const step = (delta: number) => {
    const target = lines[Math.min(lines.length - 1, Math.max(0, (lineIndex < 0 ? 0 : lineIndex) + delta))];
    if (target) seek(target.startMs);
  };
  const cycleRate = () => { const next = RATES[(RATES.indexOf(rate as (typeof RATES)[number]) + 1) % RATES.length]; setRate(next); player.current?.setRate(next); };

  // The board: video 540×304 of 844×390, the panel beside it.
  const panelW = Math.round(Math.min(380, Math.max(270, W * 0.36)));
  const leftW = W - panelW;
  const videoH = Math.round(Math.min(H - 64, (leftW - side) * 9 / 16));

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

  return <Modal visible={visible} animationType="fade" onRequestClose={() => (open ? closeWord() : onClose(position, rate))} supportedOrientations={['portrait', 'landscape']}>
    <StatusBar hidden />
    <View style={styles.root}>
      <View style={[styles.layer, { width: W, height: H }, turn && { left: (window.width - W) / 2, top: (window.height - H) / 2, transform: [{ rotate: '90deg' }] }]}>
        {/* Left: the video as YouTube draws it, our controls under it. */}
        <View style={{ width: leftW, paddingLeft: side }}>
          <View style={[styles.video, { height: videoH }]}>
            {visible ? <YouTubePlayer ref={player} smallUi videoId={playback.videoId} start={Math.floor(startMs / 1000)} end={playback.end} playing={playing}
              onDuration={seconds => { setReported(seconds); if (!ready.current) { ready.current = true; player.current?.seekTo(startMs); player.current?.setRate(rate); } }}
              onTime={setPosition} onPlayingChange={setPlaying} style={StyleSheet.absoluteFill} /> : null}
          </View>
          <View style={styles.under}>
            <Pressable accessibilityRole="button" accessibilityLabel="Vertikal rejimga qaytish" onPress={() => onClose(position, rate)} style={styles.round}>
              <BackIcon size={20} />
            </Pressable>
            <Text style={styles.title} numberOfLines={1}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Oldingi gap" onPress={() => step(-1)} style={styles.round}><BackIcon size={18} width={2.4} /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Gapni takrorlash" onPress={() => step(0)} style={styles.round}><RepeatIcon size={18} /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Keyingi gap" onPress={() => step(1)} style={styles.round}><ForwardIcon size={18} /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`Tezlik ${rate}x`} onPress={cycleRate} style={[styles.round, styles.rate]}><Text style={styles.rateText}>{rate}x</Text></Pressable>
          </View>
        </View>

        {/* Right: the line being said, the next lines, speaking. */}
        <View style={[styles.panel, { width: panelW, paddingRight: turn ? 0 : Math.max(0, insets.right) }]}>
          <View style={styles.current}>
            <Text style={styles.eyebrow}>{line ? `${clock((line.startMs - from) / 1000)} · GAP ${lineIndex + 1} / ${lines.length}` : `GAP 0 / ${lines.length}`}</Text>
            {line ? <>
              <SubtitleText line={line} positionMs={open ? null : position} size={19} shadow={false} selected={open?.lineIndex === lineIndex ? open.wordIndex : null} onWord={i => openWord(lineIndex, i)} />
              {line.romaji ? <Text style={styles.romaji}>{line.romaji}</Text> : null}
              <Text style={styles.uz}>{line.uz}</Text>
            </> : <Text style={styles.uz}>Video boshlanishi bilan gaplar shu yerda chiqadi.</Text>}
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

          {/* A tapped word: its card over the panel, the video stays in view. */}
          {open ? <View style={styles.wordCard}>
            <CompactWordCard shortId={shortId} open={open} state={open.word ? states[open.word.id] : undefined} onSaved={id => onSaved([id])} onClose={closeWord} onSpeak={speak} />
          </View> : null}
        </View>
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: D.background },
  layer: { position: 'absolute', left: 0, top: 0, backgroundColor: D.background, overflow: 'hidden', flexDirection: 'row' },
  video: { backgroundColor: '#000', overflow: 'hidden' },
  under: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: D.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  rate: { width: undefined, paddingHorizontal: 12 },
  rateText: { color: D.text, fontSize: 13, fontWeight: '800' },
  title: { flex: 1, minWidth: 0, color: D.text, fontSize: 14, fontWeight: '800' },
  panel: { borderLeftWidth: 1, borderLeftColor: D.border, backgroundColor: D.background },
  current: { paddingHorizontal: 16, paddingVertical: 14, gap: 5, backgroundColor: D.surface, borderBottomWidth: 1, borderBottomColor: D.border },
  eyebrow: { color: D.accent, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  romaji: { color: D.accent, fontSize: 12, fontWeight: '700' },
  uz: { color: D.soft, fontSize: 13, fontWeight: '600' },
  next: { flexDirection: 'row', gap: 10, paddingVertical: 8, paddingHorizontal: 16 },
  nextTime: { width: 34, color: D.muted, fontSize: 12, fontWeight: '800', paddingTop: 2 },
  nextJp: { flex: 1, color: D.secondary, fontSize: 14, fontWeight: '700' },
  speak: { marginHorizontal: 16, marginBottom: 14, marginTop: 6, height: 44, borderRadius: 22, backgroundColor: D.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  speakText: { color: D.onPrimary, fontSize: 14, fontWeight: '800' },
  wordCard: { position: 'absolute', left: 8, right: 8, bottom: 8 },
});
