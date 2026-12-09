import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { shortsApi, videoShareUrl, type FeedItem, type WordState } from '../../lib/shorts-api';
import { activeLineIndex, clock, DIFFICULTY, isTappable, lineSegments, videoWords, type ShortLine } from '../../lib/shorts-model';
import { CloseIcon, MicIcon } from './icons';
import { D } from './palette';
import type { PlayerHandle } from './player-types';
import { practiceLines, SpeakPanel } from './speak-sheet';
import { SubtitleText } from './subtitle-text';
import { WordSheet, type OpenWord } from './word-sheet';
import { WordsSheet } from './words-sheet';
import { YouTubePlayer } from './youtube-player';

const RATES = [1, 0.75, 0.5] as const;
const SLOW = 0.75;
/** Design «4 · Gapirib ko'r»: while speaking, the video sits in a band this tall at the top. */
const SPEAK_BAND = 250;

/**
 * The player box that fills the screen with no black bars: a 9:16 short on
 * a taller phone is drawn a little wider than the screen and its sides cut.
 */
export function coverBox(width: number, height: number) {
  const w = width / height < 9 / 16 ? height * 9 / 16 : width;
  return { width: w, height, left: (width - w) / 2, top: 0 };
}

/** Word states for a video's words, fetched once when it becomes active. */
export function useWordStates(wordIds: string[], enabled: boolean) {
  const [states, setStates] = useState<Record<string, WordState>>({});
  const key = wordIds.join(',');
  useEffect(() => {
    if (!enabled || !wordIds.length) return;
    let alive = true;
    shortsApi.wordStates(wordIds).then(value => { if (alive) setStates(value); }).catch(() => {});
    return () => { alive = false; };
  }, [key, enabled]); // eslint-disable-line react-hooks/exhaustive-deps -- key covers wordIds
  const markSaved = useCallback((ids: string[]) => setStates(previous => ({ ...previous, ...Object.fromEntries(ids.map(id => [id, { state: 'SAVED' as const }])) })), []);
  return { states, markSaved };
}

/** 1234 → «1,2k», the way the design writes counts. */
export function compactCount(n: number): string {
  if (n < 1000) return String(Math.max(0, n));
  if (n < 1_000_000) return `${(Math.floor(n / 100) / 10).toString().replace('.', ',')}k`;
  return `${(Math.floor(n / 100_000) / 10).toString().replace('.', ',')}M`;
}

/** The tapped word as the card needs it. */
export function openWordAt(lines: ShortLine[], lineIndex: number, wordIndex: number): OpenWord | null {
  const line = lines[lineIndex];
  const entry = line?.words[wordIndex];
  if (!line || !entry || !isTappable(entry)) return null;
  return { word: entry.word, note: entry.note?.trim() || null, surface: entry.surface, formNote: entry.formNote, line, lineIndex, wordIndex };
}

/** The line «Gapirib ko'r» starts from: the one on screen if it is meant for shadowing, else the next such line. */
export function speakStart(lines: ShortLine[], from: number): number {
  const start = Math.max(0, from);
  const after = lines.findIndex((l, i) => i >= start && l.shadowing);
  if (after >= 0) return after;
  const any = lines.findIndex(l => l.shadowing);
  return any >= 0 ? any : start;
}

function RailButton({ icon, label, text, onPress, active, color, rate }: { icon?: keyof typeof Ionicons.glyphMap; label: string; text: string; onPress: () => void; active?: boolean; color?: string; rate?: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={active === undefined ? undefined : { selected: active }} onPress={onPress} hitSlop={4} style={({ pressed }) => [styles.rail, pressed && { opacity: 0.7 }]}>
    <View style={styles.railCircle}>{icon ? <Ionicons name={icon} size={23} color={color ?? D.text} /> : <Text style={styles.railRate}>{rate}</Text>}</View>
    <Text style={styles.railText}>{text}</Text>
  </Pressable>;
}

/**
 * One short in the vertical feed (design «2 · Shorts lentasi»): the YouTube
 * video plays behind; the spoken line moves word by word with the voice, and
 * the action rail, the two actions and the sentence-split progress sit over it.
 */
export function ShortView({ short, active, autoSpeak = false, height, topInset, bottomInset, reduceMotion, onSpeakingChange }: {
  short: FeedItem; active: boolean; autoSpeak?: boolean; height: number; topInset: number; bottomInset: number; reduceMotion: boolean;
  /** The feed hides its top bar and stops paging while the learner speaks. */
  onSpeakingChange?: (speaking: boolean) => void;
}) {
  const { width } = useWindowDimensions();
  const player = useRef<PlayerHandle>(null);
  const lines = useMemo(() => short.lines ?? [], [short.lines]);
  const words = useMemo(() => videoWords(lines), [lines]);
  const { states, markSaved } = useWordStates(words.map(w => w.word.id), active);

  const [playing, setPlaying] = useState(active);
  const [position, setPosition] = useState(0);
  const [rate, setRate] = useState<(typeof RATES)[number]>(1);
  const [liked, setLiked] = useState(short.progress?.liked ?? false);
  const [saved, setSaved] = useState(short.progress?.saved ?? false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<OpenWord | null>(null);
  const [sheet, setSheet] = useState<'words' | null>(null);
  /** The line being practised, or null when not speaking. */
  const [speaking, setSpeaking] = useState<number | null>(null);
  const [practiceShown, setPracticeShown] = useState(0);
  /** 0 = the short full screen, 1 = the video small at the top and the speaking panel under it. */
  const lift = useRef(new Animated.Value(0)).current;
  /** While speaking, the video plays one line and stops at its end. */
  const stopAt = useRef<number | null>(null);
  const watched = useRef(0);
  const reported = useRef({ at: 0, completed: short.progress?.completed ?? false });
  const likedAtLoad = useRef(short.progress?.liked ?? false);

  useEffect(() => {
    setPlaying(active);
    if (!active) { setOpen(null); setSheet(null); setSpeaking(null); stopAt.current = null; lift.setValue(0); }
  }, [active, lift]);
  useEffect(() => { onSpeakingChange?.(speaking !== null); }, [speaking, onSpeakingChange]);

  const report = useCallback((force = false) => {
    const ms = watched.current;
    if (ms <= 0 || (!force && ms - reported.current.at < 10_000)) return;
    const completed = short.durationSec > 0 && ms >= short.durationSec * 900;
    reported.current = { at: ms, completed: reported.current.completed || completed };
    void shortsApi.progress(short.id, ms, completed).catch(() => {});
  }, [short.id, short.durationSec]);
  useEffect(() => () => report(true), [report]);
  useEffect(() => { if (!active) report(true); }, [active, report]);

  const onTime = useCallback((ms: number) => {
    setPosition(ms);
    if (stopAt.current != null && ms >= stopAt.current) { stopAt.current = null; setPlaying(false); }
    const from = (short.playback.start ?? 0) * 1000;
    watched.current = Math.max(watched.current, ms - from);
    report();
  }, [report, short.playback.start]);

  const lineIndex = activeLineIndex(lines, position);
  const line = lineIndex >= 0 ? lines[lineIndex] : null;
  const segments = useMemo(() => lineSegments(lines, position), [lines, position]);
  const difficulty = DIFFICULTY[short.difficulty] ?? DIFFICULTY.EASY;
  const likeCount = Math.max(0, (short.likeCount ?? 0) + (liked ? 1 : 0) - (likedAtLoad.current ? 1 : 0));

  const openWord = (lineIdx: number, wordIndex: number) => {
    const target = openWordAt(lines, lineIdx, wordIndex);
    if (!target) return;
    setPlaying(false);
    setOpen(target);
  };
  const animate = (to: number, done?: () => void) =>
    Animated.timing(lift, { toValue: to, duration: reduceMotion ? 0 : 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => done?.());
  /** «Gapirib ko'r»: the video stops, slides up and shrinks; the speaking panel comes in under it. */
  const openSpeak = (from: number) => {
    setOpen(null); setSheet(null); setPlaying(false); stopAt.current = null;
    setSpeaking(speakStart(lines, from));
    animate(1);
  };
  const closeSpeak = () => {
    stopAt.current = null;
    player.current?.setRate(rate);
    animate(0, () => setSpeaking(null));
    setPlaying(true);
  };
  /** The panel's «listen»: this line once, slowly, in the same player. */
  const listen = useCallback((target: ShortLine) => {
    player.current?.setRate(SLOW);
    player.current?.seekTo(target.startMs);
    stopAt.current = target.endMs;
    setPosition(target.startMs);
    setPlaying(true);
  }, []);
  // Opened from «Gapirib ko'rish» on the Video screen: go straight to shadowing, once.
  const spoke = useRef(false);
  useEffect(() => {
    if (!autoSpeak || !active || spoke.current || !lines.length) return;
    spoke.current = true;
    openSpeak(0);
  }, [autoSpeak, active, lines.length]); // eslint-disable-line react-hooks/exhaustive-deps -- runs once when the short shows
  const replayLine = (idx: number) => { const target = lines[idx]; if (target) { stopAt.current = null; player.current?.seekTo(target.startMs); setPlaying(true); } };
  const toggleReaction = (field: 'liked' | 'saved') => {
    const next = field === 'liked' ? !liked : !saved;
    if (field === 'liked') setLiked(next); else setSaved(next);
    void shortsApi.reaction(short.id, { [field]: next }).catch(() => { if (field === 'liked') setLiked(!next); else setSaved(!next); });
  };
  const paused = !!open || !!sheet;
  const practice = useMemo(() => practiceLines(lines), [lines]);
  const box = coverBox(width, height);
  // Speaking: the video shrinks into the band at the top. It is scaled about
  // its centre, so it is also moved up by the height it loses.
  const band = topInset + SPEAK_BAND;
  const videoTop = topInset + 12;
  const scale = (band - videoTop) / height;
  const bandIn = lift.interpolate({ inputRange: [0.3, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const videoStyle = {
    borderTopLeftRadius: speaking !== null ? 12 / scale : 0,
    borderTopRightRadius: speaking !== null ? 12 / scale : 0,
    transform: [
      { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, videoTop - (height * (1 - scale)) / 2] }) },
      { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, scale] }) },
    ],
  };
  const overOpacity = lift.interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: 'clamp' });

  return <View style={[styles.root, { height }, speaking !== null && { backgroundColor: D.background }]}>
    {speaking !== null ? <Animated.View pointerEvents="none" style={[styles.band, { height: band, opacity: bandIn }]} /> : null}
    <Animated.View style={[styles.videoLayer, videoStyle]}>
      {active
        ? <YouTubePlayer ref={player} bare videoId={short.playback.videoId} start={short.playback.start} end={short.playback.end} playing={playing && !paused}
            onTime={onTime} onPlayingChange={setPlaying} onEnded={() => report(true)} onError={setError} style={[styles.player, box]} />
        : short.thumbnailUrl ? <Image source={{ uri: short.thumbnailUrl }} contentFit="cover" style={StyleSheet.absoluteFill} /> : null}
    </Animated.View>

    <Animated.View style={[StyleSheet.absoluteFill, { opacity: overOpacity }]} pointerEvents={speaking !== null ? 'none' : 'box-none'}>
    <Pressable accessibilityRole="button" accessibilityLabel={playing ? 'Pauza' : 'Davom ettirish'} onPress={() => setPlaying(p => !p)} style={StyleSheet.absoluteFill} />
    {/* A light shade at the bottom: enough to read the lines, the video still shows. */}
    <LinearGradient pointerEvents="none" colors={['rgba(22,21,20,0)', 'rgba(22,21,20,0.5)', 'rgba(22,21,20,0.72)']} locations={[0, 0.45, 1]} style={[styles.shade, { height: Math.min(440, height * 0.52) }]} />

    {error ? <View style={[styles.error, { top: topInset + 80 }]}>
      <Text style={styles.errorText}>{error}</Text>
    </View> : null}

    <View style={[styles.railBox, { bottom: bottomInset + 150 }]}>
      <RailButton icon={liked ? 'heart' : 'heart-outline'} color={liked ? D.like : D.text} label={`Yoqdi, ${likeCount}`} text={likeCount ? compactCount(likeCount) : 'Yoqdi'} active={liked} onPress={() => toggleReaction('liked')} />
      <RailButton icon="repeat" label="Gapni takrorlash" text="Takror" onPress={() => replayLine(Math.max(0, lineIndex))} />
      <RailButton label={`Tezlik ${rate}x`} rate={`${rate}x`} text="Tezlik" onPress={() => { const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; setRate(next); player.current?.setRate(next); }} />
      <RailButton icon={saved ? 'bookmark' : 'bookmark-outline'} color={saved ? D.accent : D.text} label="Videoni saqlash" text="Saqlash" active={saved} onPress={() => toggleReaction('saved')} />
      <RailButton icon="share-outline" label="Ulashish" text="Ulashish" onPress={() => { const url = videoShareUrl(short.id); void Share.share({ message: `${short.title} — ${url}`, url }).catch(() => {}); }} />
    </View>

    {line ? <View style={[styles.subtitle, { bottom: bottomInset + 214 }]}>
      <SubtitleText line={line} positionMs={position} selected={open?.lineIndex === lineIndex ? open.wordIndex : null} onWord={i => openWord(lineIndex, i)} />
      {line.romaji ? <Text style={styles.romaji}>{line.romaji}</Text> : null}
      <Text style={styles.uz}>{line.uz}</Text>
    </View> : null}

    <View style={[styles.info, { bottom: bottomInset + 36 }]}>
      <View style={styles.infoRow}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{(short.channelName ?? short.title).trim().charAt(0).toUpperCase()}</Text></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.title} numberOfLines={1}>{short.title}</Text>
          <Text style={styles.meta} numberOfLines={1}>{[short.channelName, short.durationSec > 0 ? clock(short.durationSec) : null, `${lines.length} gap`].filter(Boolean).join(' · ')}</Text>
        </View>
        <Text style={[styles.pill, { backgroundColor: difficulty.color }]}>{difficulty.label}</Text>
      </View>
      <View style={styles.ctaRow}>
        <Pressable accessibilityRole="button" accessibilityHint="Gapni ovoz chiqarib aytasiz, ilova baholaydi" disabled={!lines.length} onPress={() => openSpeak(lineIndex)}
          style={({ pressed }) => [styles.cta, pressed && { opacity: 0.85 }]}>
          <MicIcon size={20} /><Text style={styles.ctaText}>Gapirib ko‘r</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={!words.length} onPress={() => { setPlaying(false); setSheet('words'); }} style={({ pressed }) => [styles.ghost, pressed && { opacity: 0.85 }]}>
          <Text style={styles.ghostText}>So‘zlar · {words.length}</Text>
        </Pressable>
      </View>
    </View>

    <View style={[styles.progress, { bottom: bottomInset + 16 }]} accessibilityLabel={lines.length ? `Video holati: ${Math.max(1, lineIndex + 1)}-gap, ${lines.length} gapdan` : undefined}>
      {segments.map((segment, i) => <View key={i} style={[styles.segment, { flex: segment.weight }]}><View style={[styles.segmentFill, { width: `${segment.filled * 100}%` }]} /></View>)}
    </View>
    </Animated.View>

    {speaking !== null && active ? <>
      {/* Over the band, as on the board: close, the line counter and the replay speed. */}
      <Animated.View pointerEvents="box-none" style={[styles.bandOver, { height: band, opacity: bandIn }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Yopish" onPress={closeSpeak} hitSlop={6} style={[styles.bandClose, { top: topInset + 16 }]}><CloseIcon /></Pressable>
        <Text style={[styles.bandCount, { top: topInset + 24 }]}>Gap {Math.max(0, practice.findIndex(p => p.index === practiceShown)) + 1} / {practice.length}</Text>
        <Text style={styles.bandSlow}>Video shu gapni {SLOW}x da qaytaradi</Text>
      </Animated.View>
      <Animated.View style={[styles.speak, { top: band }, {
        opacity: lift.interpolate({ inputRange: [0.4, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
        transform: [{ translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [80, 0] }) }],
      }]}>
        <SpeakPanel shortId={short.id} lines={lines} lineIndex={speaking} onListen={listen} onQuiet={() => { stopAt.current = null; setPlaying(false); }}
          onClose={closeSpeak} onLineChange={setPracticeShown} bottomInset={bottomInset} autoListen={false} />
      </Animated.View>
    </> : null}

    {active ? <>
      <WordSheet shortId={short.id} open={open} state={open?.word ? states[open.word.id] : undefined} onSaved={id => markSaved([id])}
        onClose={() => { setOpen(null); setPlaying(true); }} onSpeak={openSpeak} reduceMotion={reduceMotion} />
      <WordsSheet shortId={short.id} lines={lines} line={line} states={states} visible={sheet === 'words'} onSaved={markSaved} reduceMotion={reduceMotion}
        onOpen={(l, w) => { setSheet(null); openWord(l, w); }} onClose={() => { setSheet(null); setPlaying(true); }} />
    </> : null}
  </View>;
}

/** With no dark shade over the video, the text carries its own shadow. */
const TEXT_SHADOW = { textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 } };

const styles = StyleSheet.create({
  root: { width: '100%', backgroundColor: '#2A2725', overflow: 'hidden' },
  videoLayer: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden', backgroundColor: '#000' },
  player: { position: 'absolute' },
  speak: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  band: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: '#3A3532' },
  bandOver: { position: 'absolute', left: 0, right: 0, top: 0 },
  bandClose: { position: 'absolute', left: 12, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(22,21,20,0.6)', alignItems: 'center', justifyContent: 'center' },
  bandCount: { position: 'absolute', right: 16, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, overflow: 'hidden', backgroundColor: 'rgba(22,21,20,0.6)', color: D.text, fontSize: 13, fontWeight: '800' },
  bandSlow: { position: 'absolute', left: 16, bottom: 12, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, overflow: 'hidden', backgroundColor: 'rgba(22,21,20,0.6)', color: D.soft, fontSize: 12, fontWeight: '700' },
  error: { position: 'absolute', left: 24, right: 24, padding: 16, borderRadius: 18, backgroundColor: D.surface, gap: 8, alignItems: 'center' },
  errorText: { color: D.text, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  railBox: { position: 'absolute', right: 10, gap: 14, alignItems: 'center' },
  rail: { width: 56, alignItems: 'center', gap: 3 },
  railCircle: { width: 46, height: 46, borderRadius: 23, backgroundColor: D.scrim, alignItems: 'center', justifyContent: 'center' },
  railRate: { color: D.text, fontSize: 13, fontWeight: '800' },
  railText: { color: D.text, fontSize: 12, fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 3 },
  subtitle: { position: 'absolute', left: 16, right: 76, gap: 6 },
  romaji: { fontSize: 16, fontWeight: '700', color: D.accent, ...TEXT_SHADOW },
  uz: { fontSize: 16, fontWeight: '600', color: D.soft, ...TEXT_SHADOW },
  info: { position: 'absolute', left: 16, right: 16, gap: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: D.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: D.onPrimary, fontSize: 14, fontWeight: '800' },
  title: { color: D.text, fontSize: 15, fontWeight: '800', ...TEXT_SHADOW },
  meta: { color: D.soft, fontSize: 12, fontWeight: '700', ...TEXT_SHADOW },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, overflow: 'hidden', color: D.onPrimary, fontSize: 12, fontWeight: '800' },
  ctaRow: { flexDirection: 'row', gap: 10 },
  cta: { flex: 1, height: 50, borderRadius: 25, backgroundColor: D.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  ctaText: { color: D.onPrimary, fontSize: 16, fontWeight: '800' },
  ghost: { height: 50, paddingHorizontal: 18, borderRadius: 25, backgroundColor: 'rgba(250,249,246,0.14)', alignItems: 'center', justifyContent: 'center' },
  ghostText: { color: D.text, fontSize: 15, fontWeight: '800' },
  progress: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', gap: 4 },
  segment: { height: 4, borderRadius: 2, backgroundColor: 'rgba(250,249,246,0.3)', overflow: 'hidden' },
  segmentFill: { height: 4, backgroundColor: D.primary },
});
