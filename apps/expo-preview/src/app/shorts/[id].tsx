import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '../../components/island-tab-bar';
import { BackIcon, CloseIcon, ForwardIcon, FullscreenIcon, MicIcon, RepeatIcon } from '../../components/shorts/icons';
import { clipWindow, LandscapePlayer } from '../../components/shorts/landscape-player';
import { useVideoTheme, type VideoPalette } from '../../components/shorts/palette';
import type { PlayerHandle } from '../../components/shorts/player-types';
import { QuizCard } from '../../components/shorts/quiz-card';
import { openWordAt, speakStart, useWordStates } from '../../components/shorts/short-view';
import { practiceLines, SpeakPanel } from '../../components/shorts/speak-sheet';
import { SubtitleText } from '../../components/shorts/subtitle-text';
import { WordSheet, type OpenWord } from '../../components/shorts/word-sheet';
import { WordsList } from '../../components/shorts/words-sheet';
import { YouTubePlayer } from '../../components/shorts/youtube-player';
import { shortsApi, type ShortDetail } from '../../lib/shorts-api';
import { activeLineIndex, clock, videoWords, type ShortLine } from '../../lib/shorts-model';

type Tab = 'lines' | 'words' | 'speak';
const RATES = [1, 0.75, 0.5] as const;
const SLOW = 0.75;
/** Where each video was left in this run of the app (ms in the YouTube video), so coming back resumes it. */
const lastPosition = new Map<string, number>();

/** Where to pick the video up: this run's last spot, else the saved progress, else the clip start. */
function resumeAt(short: ShortDetail): number {
  const start = (short.playback.start ?? 0) * 1000;
  const end = short.playback.end != null ? short.playback.end * 1000 : start + short.durationSec * 1000;
  const near = (ms: number) => ms > start + 3000 && (short.durationSec <= 0 || ms < end - 3000);
  const local = lastPosition.get(short.id);
  if (local != null) return near(local) ? local : start;
  const saved = short.progress;
  if (saved && !saved.completed && saved.watchedMs > 5000 && near(start + saved.watchedMs)) return start + saved.watchedMs - 2000;
  return start;
}

/**
 * A long (16:9) video, design «LongApp»: our controls over the YouTube
 * player with the word being said lit, then the transcript, the video's
 * words and shadowing in tabs. «Shu gapni ayting» keeps the same player:
 * the video stops and the part below turns into the speaking panel.
 */
export default function VideoScreen() {
  const { D, styles, dark } = useVideoTheme(createStyles);
  const { id, speak } = useLocalSearchParams<{ id: string; speak?: string }>();
  const reduceMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [short, setShort] = useState<ShortDetail | null>(null);
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [position, setPosition] = useState(0);
  const [reported, setReported] = useState(0);
  const [rate, setRate] = useState<(typeof RATES)[number]>(1);
  const [romaji, setRomaji] = useState(false);
  const [tab, setTab] = useState<Tab>('lines');
  const [videoError, setVideoError] = useState('');
  const [open, setOpen] = useState<OpenWord | null>(null);
  const [sheet, setSheet] = useState<'quiz' | 'full' | null>(null);
  /** The line being practised, or null when not speaking. */
  const [speaking, setSpeaking] = useState<number | null>(null);
  const [practiceShown, setPracticeShown] = useState(0);
  const player = useRef<PlayerHandle>(null);
  const lineBox = useRef<View>(null);
  const [sheetTop, setSheetTop] = useState<number | null>(null);
  const list = useRef<ScrollView>(null);
  const rowY = useRef<Record<number, number>>({});
  const furthest = useRef(0);
  const reportedAt = useRef(0);
  /** While speaking, the video plays one line and stops at its end. */
  const stopAt = useRef<number | null>(null);
  /** The clip's real length (ms), once YouTube has said how long the video is. */
  const clipLength = useRef(0);
  /** Fixed once the video loads: changing the player's start would reload it. */
  const resumeMs = useRef(0);

  const load = useCallback(() => {
    setError('');
    shortsApi.get(id).then(loaded => {
      const at = resumeAt(loaded);
      resumeMs.current = at;
      setPosition(at);
      setShort(loaded);
    }).catch(cause => setError(cause instanceof Error ? cause.message : 'Video ochilmadi.'));
  }, [id]);
  useEffect(load, [load]);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));

  const lines = useMemo(() => short?.lines ?? [], [short]);
  const words = useMemo(() => videoWords(lines), [lines]);
  const practice = useMemo(() => practiceLines(lines), [lines]);
  const { states, markSaved } = useWordStates(words.map(w => w.word.id), !!short);
  const lineIndex = activeLineIndex(lines, position);
  const current = lineIndex >= 0 ? lines[lineIndex] : null;

  const report = useCallback((force = false) => {
    if (!short || furthest.current <= 0 || (!force && furthest.current - reportedAt.current < 10_000)) return;
    reportedAt.current = furthest.current;
    const total = clipLength.current || short.durationSec * 1000;
    const completed = total > 0 && furthest.current >= total * 0.9;
    void shortsApi.progress(short.id, furthest.current, completed).catch(() => {});
  }, [short]);
  useEffect(() => () => report(true), [report]);
  useEffect(() => { if (!focused) report(true); }, [focused, report]);

  const onTime = useCallback((ms: number) => {
    setPosition(ms);
    if (short && ms > 0) lastPosition.set(short.id, ms);
    if (stopAt.current != null && ms >= stopAt.current) { stopAt.current = null; setPlaying(false); }
    furthest.current = Math.max(furthest.current, ms - (short?.playback.start ?? 0) * 1000);
    report();
  }, [report, short]);

  // The transcript follows the voice.
  useEffect(() => {
    if (tab !== 'lines' || lineIndex < 0 || speaking !== null) return;
    const y = rowY.current[lineIndex];
    if (y != null) list.current?.scrollTo({ y: Math.max(0, y - 80), animated: !reduceMotion });
  }, [lineIndex, tab, reduceMotion, speaking]);

  const seek = (ms: number) => { stopAt.current = null; player.current?.seekTo(ms); setPosition(ms); setPlaying(true); };
  const seekLine = (idx: number) => { const line = lines[idx]; if (line) seek(line.startMs); };
  const openWord = (lineIdx: number, wordIndex: number) => {
    const target = openWordAt(lines, lineIdx, wordIndex);
    if (!target) return;
    setPlaying(false);
    // The card stops under the line box, so the video and the line stay in view (design «Uzun 6»).
    const box = lineBox.current;
    if (box && tab !== 'speak') box.measureInWindow((_x, y, _w, h) => { setSheetTop(y + h); setOpen(target); });
    else { setSheetTop(null); setOpen(target); }
  };

  /** «Shu gapni ayting»: the video stops where it is; the lower half becomes the speaking panel. */
  const startSpeaking = (from: number, exact = false) => {
    setOpen(null); setPlaying(false); stopAt.current = null;
    setSpeaking(exact ? from : speakStart(lines, from));
  };
  const stopSpeaking = () => {
    setSpeaking(null); stopAt.current = null; setPlaying(false);
    player.current?.setRate(rate);
  };
  /** The panel's «listen»: this line once, slowly, in the same player. */
  const listen = useCallback((line: ShortLine) => {
    player.current?.setRate(SLOW);
    player.current?.seekTo(line.startMs);
    stopAt.current = line.endMs;
    setPosition(line.startMs);
    setPlaying(true);
  }, []);

  // Opened from «Gapirib ko'rish» on the Video screen: go straight to shadowing, once.
  const spoke = useRef(false);
  useEffect(() => {
    if (speak !== '1' || spoke.current || !lines.length) return;
    spoke.current = true;
    startSpeaking(0);
  }, [speak, lines.length]); // eslint-disable-line react-hooks/exhaustive-deps -- runs once after the video loads
  const cycleRate = () => { const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; setRate(next); player.current?.setRate(next); };

  const playerWidth = Math.min(width, 760);
  const playerHeight = Math.round(playerWidth * 9 / 16);
  const clip = short ? clipWindow(short.playback, short.durationSec, reported) : { from: 0, to: 1 };
  if (reported > 0) clipLength.current = clip.to - clip.from;
  const paused = !!open || !!sheet;

  return <SafeAreaView edges={['top']} style={styles.root}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Orqaga" onPress={() => (router.canGoBack() ? router.back() : router.replace('/darslar'))} hitSlop={6} style={styles.back}>
        <BackIcon color={D.text} />
      </Pressable>
      <Text style={styles.headerTitle} numberOfLines={1}>{short?.title ?? 'Video'}</Text>
    </View>

    {!short ? <View style={styles.center}>
      {error ? <>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable accessibilityRole="button" onPress={load} style={styles.retry}><Text style={styles.retryText}>Qayta urinish</Text></Pressable>
      </> : <ActivityIndicator color={D.accent} size="large" />}
    </View> : <>
      {/* YouTube's player as YouTube draws it — its own controls and full screen, nothing of ours on it (design «Uzun 5»). */}
      <View style={[styles.player, { width: playerWidth, height: playerHeight }]}>
        <YouTubePlayer ref={player} smallUi videoId={short.playback.videoId} start={Math.floor(resumeMs.current / 1000)} end={short.playback.end}
          playing={focused && playing && !paused} onTime={onTime} onPlayingChange={setPlaying} onError={setVideoError} onDuration={setReported}
          onEnded={() => { report(true); lastPosition.delete(short.id); if (short.questions.length && speaking === null) setSheet('quiz'); }} style={StyleSheet.absoluteFill} />
      </View>
      {videoError ? <View style={styles.videoError}><Text style={styles.videoErrorText}>{videoError}</Text></View> : null}

      {speaking !== null ? <SpeakPanel shortId={short.id} lines={lines} lineIndex={speaking} onListen={listen} onQuiet={() => { stopAt.current = null; setPlaying(false); }}
        onClose={stopSpeaking} onLineChange={setPracticeShown} bottomInset={insets.bottom} autoListen={false}
        header={() => <View style={styles.speakHead}>
          <Text style={styles.speakCount}>Gap {Math.max(0, practice.findIndex(p => p.index === practiceShown)) + 1} / {practice.length}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Gapirishni yopish" onPress={stopSpeaking} hitSlop={6} style={styles.speakClose}><CloseIcon color={D.text} /></Pressable>
        </View>} />
      : <>
        {/* The line being said, under the player: tap a word for its card. */}
        <View ref={lineBox} style={styles.lineBox}>
          <View style={styles.lineHead}>
            <Text style={styles.lineEyebrow}>{current ? `${clock((current.startMs - clip.from) / 1000)} · GAP ${lineIndex + 1} / ${lines.length}` : `GAP 0 / ${lines.length}`}</Text>
            <Text style={styles.lineHint}>So‘zni bosing</Text>
          </View>
          {current ? <SubtitleText line={current} positionMs={open ? null : position} size={19} shadow={false} palette={D}
            selected={open?.lineIndex === lineIndex ? open.wordIndex : null} onWord={i => openWord(lineIndex, i)} />
            : <Text style={styles.lineWait}>Video boshlanishi bilan gap shu yerda chiqadi.</Text>}
          {romaji && current?.romaji ? <Text style={styles.lineRomaji}>{current.romaji}</Text> : null}
          <View style={styles.lineControls}>
            <Pressable accessibilityRole="button" accessibilityLabel="Oldingi gap" onPress={() => seekLine(Math.max(0, lineIndex - 1))} style={styles.small}><BackIcon size={16} width={2.4} color={D.text} /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Gapni takrorlash" onPress={() => seekLine(Math.max(0, lineIndex))} style={styles.small}><RepeatIcon size={16} color={D.text} /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Keyingi gap" onPress={() => seekLine(Math.min(lines.length - 1, lineIndex + 1))} style={styles.small}><ForwardIcon size={16} width={2.4} color={D.text} /></Pressable>
            <View style={{ flex: 1 }} />
            <Pressable accessibilityRole="button" accessibilityLabel="Yotiq ekran: video chapda, gaplar o‘ngda" onPress={() => { setOpen(null); setSheet('full'); }} style={styles.small}><FullscreenIcon size={16} color={D.text} /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`Tezlik ${rate}x`} onPress={cycleRate} style={styles.chip}><Text style={styles.chipText}>{rate}x</Text></Pressable>
            <Pressable accessibilityRole="switch" accessibilityState={{ checked: romaji }} onPress={() => setRomaji(r => !r)} style={[styles.chip, romaji && styles.chipOn]}>
              <Text style={[styles.chipText, romaji && { color: D.onPrimary }]}>Romaji</Text>
            </Pressable>
          </View>
        </View>

        <View accessibilityRole="tablist" style={styles.tabs}>
          {([['lines', 'Subtitr'], ['words', `So‘zlar · ${words.length}`], ['speak', 'Gapirish']] as [Tab, string][]).map(([value, label]) =>
            <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: tab === value }} onPress={() => setTab(value)} style={[styles.tab, tab === value && styles.tabOn]}>
              <Text style={[styles.tabText, tab === value && styles.tabTextOn]}>{label}</Text>
            </Pressable>)}
        </View>

        <ScrollView ref={list} style={{ flex: 1 }} contentContainerStyle={tab === 'lines' ? styles.lines : styles.padded}>
          {tab === 'lines' ? <>
            {lines.map((line, i) => {
              const on = i === lineIndex;
              return <Pressable key={line.idx} accessibilityRole="button" accessibilityLabel={`${clock((line.startMs - clip.from) / 1000)}: ${line.jp}. Shu joydan eshitish`} onPress={() => seekLine(i)}
                onLayout={event => { rowY.current[i] = event.nativeEvent.layout.y; }} style={[styles.row, on && styles.rowOn]}>
                <Text style={[styles.rowTime, on && { color: D.accent }]}>{clock((line.startMs - clip.from) / 1000)}</Text>
                <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                  <Text style={[styles.rowJp, on && { color: D.text }]}>{line.jp}</Text>
                  {romaji && line.romaji ? <>
                    <Text style={[styles.rowRomaji, on && { color: D.accent }]}>{line.romaji}</Text>
                    {/* Romaji and the translation are kept apart by a thin rule. */}
                    <View style={[styles.rule, on && { backgroundColor: D.ruleOn }]} />
                  </> : null}
                  <Text style={[styles.rowUz, on && { color: D.soft }]}>{line.uz}</Text>
                </View>
              </Pressable>;
            })}
            {short.questions.length ? <Pressable accessibilityRole="button" onPress={() => { setPlaying(false); setSheet('quiz'); }} style={styles.quizRow}>
              <Ionicons name="help-circle-outline" size={22} color={D.accent} />
              <Text style={styles.quizText}>Video bo‘yicha test · {short.questions.length} savol</Text>
              <Ionicons name="chevron-forward" size={18} color={D.secondary} />
            </Pressable> : null}
          </> : tab === 'words' ? <WordsList shortId={short.id} lines={lines} states={states} onSaved={markSaved} onOpen={openWord} scroll={false} />
          : <>
            <Text style={styles.speakIntro}>Gapni tinglang, keyin ovoz chiqarib ayting — ilova qaysi bo‘g‘inlar to‘g‘ri chiqqanini ko‘rsatadi.</Text>
            {practice.map(({ line: l, index: i }) => <Pressable key={l.idx} accessibilityRole="button" accessibilityLabel={`${l.jp} — gapirib ko‘rish`} onPress={() => startSpeaking(i, true)} style={styles.speakRow}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.speakJp}>{l.jp}</Text>
                <Text style={styles.speakUz}>{l.uz}</Text>
              </View>
              <View style={styles.micSmall}><MicIcon /></View>
            </Pressable>)}
            {short.progress?.bestSpeakScore != null ? <Text style={styles.best}>Eng yaxshi natijangiz: {short.progress.bestSpeakScore} / 100</Text> : null}
          </>}
        </ScrollView>

        <View style={[styles.bottom, { paddingBottom: 16 + insets.bottom }]}>
          <Pressable accessibilityRole="button" disabled={!lines.length} onPress={() => startSpeaking(lineIndex)} style={({ pressed }) => [styles.cta, pressed && { opacity: 0.85 }]}>
            <MicIcon /><Text style={styles.ctaText}>Shu gapni ayting</Text>
          </Pressable>
        </View>
      </>}

      <WordSheet shortId={short.id} open={open} state={open?.word ? states[open.word.id] : undefined} onSaved={wordId => markSaved([wordId])}
        onClose={() => { setOpen(null); if (speaking === null) setPlaying(true); }} onSpeak={i => startSpeaking(i, true)} reduceMotion={reduceMotion} top={sheetTop ?? undefined} />
      {sheet === 'full' ? <LandscapePlayer visible shortId={short.id} title={short.title} playback={short.playback} durationSec={short.durationSec} lines={lines} startMs={position} rate={rate}
        states={states} onSaved={markSaved}
        onClose={(ms, r) => { setSheet(null); setRate(r as (typeof RATES)[number]); setPosition(ms); player.current?.seekTo(ms); player.current?.setRate(r); setPlaying(true); }}
        onSpeak={(l, ms, r) => { setSheet(null); setRate(r as (typeof RATES)[number]); setPosition(ms); player.current?.seekTo(ms); startSpeaking(l, true); }} /> : null}
      <Modal visible={sheet === 'quiz'} animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={() => setSheet(null)}>
        {short.questions.length ? <QuizCard eyebrow="VIDEO BO‘YICHA TEST" topInset={insets.top + 8} bottomInset={insets.bottom} onDone={() => setSheet(null)}
          items={short.questions.map((question, i) => ({ key: String(i), question, title: short.title, line: question.lineIdx != null ? lines[question.lineIdx] ?? null : null }))} /> : null}
        <Pressable accessibilityRole="button" accessibilityLabel="Yopish" onPress={() => setSheet(null)} style={[styles.quizClose, { top: insets.top + 12 }]}>
          <CloseIcon color={D.text} />
        </Pressable>
      </Modal>
    </>}
  </SafeAreaView>;
}

// Design «Uzun 5»: nothing of ours on the YouTube player (YouTube's rules);
// the line being said sits under it. Night colours as on the board, day ones by day.
const createStyles = (D: VideoPalette) => StyleSheet.create({
  root: { flex: 1, backgroundColor: D.background },
  header: { height: 60, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: D.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, minWidth: 0, color: D.text, fontSize: 16, fontWeight: '800' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 },
  errorText: { color: D.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  retry: { height: 46, paddingHorizontal: 24, borderRadius: 23, backgroundColor: D.primary, alignItems: 'center', justifyContent: 'center' },
  retryText: { color: D.onPrimary, fontSize: 15, fontWeight: '800' },
  player: { alignSelf: 'center', backgroundColor: '#3A3532', overflow: 'hidden' },
  lineBox: { paddingHorizontal: 16, paddingVertical: 12, gap: 6, backgroundColor: D.surface, borderBottomWidth: 1, borderBottomColor: D.border },
  lineHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  lineEyebrow: { color: D.accent, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  lineHint: { color: D.muted, fontSize: 11, fontWeight: '700' },
  lineWait: { color: D.secondary, fontSize: 14, fontWeight: '600' },
  lineRomaji: { color: D.accent, fontSize: 12, fontWeight: '700' },
  lineControls: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  small: { width: 40, height: 36, borderRadius: 18, backgroundColor: D.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  videoError: { margin: 12, padding: 12, borderRadius: 14, backgroundColor: D.surface },
  videoErrorText: { color: D.text, fontSize: 14, fontWeight: '700' },
  chip: { height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: D.surfaceSoft, justifyContent: 'center' },
  chipOn: { backgroundColor: D.primary },
  chipText: { color: D.text, fontSize: 12, fontWeight: '800' },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: D.border },
  tab: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: D.primary },
  tabText: { color: D.secondary, fontSize: 15, fontWeight: '700' },
  tabTextOn: { color: D.accent, fontWeight: '800' },
  lines: { paddingBottom: 16, width: '100%', maxWidth: 760, alignSelf: 'center' },
  padded: { padding: 16, paddingBottom: 24, width: '100%', maxWidth: 760, alignSelf: 'center' },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  rowOn: { backgroundColor: D.positiveSoft },
  rowTime: { width: 40, color: D.muted, fontSize: 13, fontWeight: '800' },
  rowJp: { color: D.secondary, fontSize: 15, lineHeight: 22, fontWeight: '700' },
  rowRomaji: { color: D.muted, fontSize: 13, fontWeight: '700' },
  rule: { height: 1, backgroundColor: D.border, marginVertical: 3 },
  rowUz: { color: D.muted, fontSize: 13, lineHeight: 18, fontWeight: '600' },
  quizRow: { flexDirection: 'row', alignItems: 'center', gap: 10, margin: 16, padding: 14, borderRadius: 16, backgroundColor: D.surface, borderWidth: 1, borderColor: D.border },
  quizText: { flex: 1, color: D.text, fontSize: 15, fontWeight: '800' },
  speakIntro: { color: D.secondary, fontSize: 14, lineHeight: 20, fontWeight: '600', paddingBottom: 12 },
  speakRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: D.surface, marginBottom: 8 },
  speakJp: { color: D.text, fontSize: 17, lineHeight: 24, fontWeight: '700' },
  speakUz: { color: D.secondary, fontSize: 14, fontWeight: '600' },
  micSmall: { width: 40, height: 40, borderRadius: 20, backgroundColor: D.primary, alignItems: 'center', justifyContent: 'center' },
  best: { color: D.accent, fontSize: 13, fontWeight: '800', textAlign: 'center', marginTop: 8 },
  speakHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: -4 },
  speakCount: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, overflow: 'hidden', backgroundColor: D.surfaceSoft, color: D.accent, fontSize: 13, fontWeight: '800' },
  speakClose: { width: 44, height: 44, borderRadius: 22, backgroundColor: D.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  bottom: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, borderTopColor: D.border, backgroundColor: D.background },
  cta: { flex: 1, height: 48, borderRadius: 24, backgroundColor: D.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  ctaText: { color: D.onPrimary, fontSize: 15, fontWeight: '800' },
  quizClose: { position: 'absolute', right: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: D.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
});
