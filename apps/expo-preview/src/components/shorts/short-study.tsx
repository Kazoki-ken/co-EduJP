import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { shortsApi, type ShortDetail } from '../../lib/shorts-api';
import { activeLineIndex, type ShortLine, type ShortWordRef } from '../../lib/shorts-model';
import type { PlayerHandle } from './player-types';
import { QuizCard } from './quiz-card';
import { ShortPlayer } from './short-player';
import { SpeakPanel } from './speak-panel';
import { SubtitleLine, type SubtitleOptions } from './subtitle-line';
import { WordSheet } from './word-sheet';

type Tab = 'lines' | 'speak' | 'quiz';
const DEFAULT_OPTIONS: SubtitleOptions = { furigana: true, romaji: false, translation: true };

/**
 * One video with everything around it: player, live subtitles (tap a line to
 * jump, tap a word for its card), shadowing and the practice question.
 * Nothing is ever drawn over a YouTube player; it only changes size.
 */
export function ShortStudy({ short, active, height, width, reduceMotion }: { short: ShortDetail; active: boolean; height: number; width: number; reduceMotion: boolean }) {
  const wide = short.format === 'WIDE';
  const player = useRef<PlayerHandle>(null);
  const [playing, setPlaying] = useState(active);
  const [positionMs, setPositionMs] = useState(0);
  const [tab, setTab] = useState<Tab>('lines');
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [error, setError] = useState('');
  const [sheet, setSheet] = useState<{ word: ShortWordRef; surface: string } | null>(null);
  const [liked, setLiked] = useState(short.progress?.liked ?? false);
  const [saved, setSaved] = useState(short.progress?.saved ?? false);
  const stopAt = useRef<number | null>(null);
  const furthest = useRef(short.progress?.watchedMs ?? 0);
  const reported = useRef(furthest.current);
  const completed = useRef(short.progress?.completed ?? false);

  // ── Player size: vertical shorts shrink while the learner works below them.
  const contentWidth = Math.min(width, 760);
  const tall = Math.max(220, Math.round(height * 0.52));
  const compact = Math.max(220, Math.round(height * 0.34));
  const wideHeight = Math.max(200, Math.round(contentWidth * 9 / 16));
  const shrink = !wide && (tab !== 'lines' || sheet !== null);
  const playerHeight = useSharedValue(wide ? wideHeight : tall);
  useEffect(() => {
    const target = wide ? wideHeight : shrink ? compact : tall;
    playerHeight.value = reduceMotion ? target : withTiming(target, { duration: 240 });
  }, [wide, wideHeight, shrink, compact, tall, reduceMotion, playerHeight]);
  const playerBox = useAnimatedStyle(() => ({ height: playerHeight.value }));

  useEffect(() => { setPlaying(active); }, [active]);

  // ── Progress: furthest point, sent every 10 s, on leave and at the end.
  const flush = useCallback((done = false) => {
    if (done) completed.current = true;
    if (!done && furthest.current - reported.current < 1000) return;
    reported.current = furthest.current;
    void shortsApi.progress(short.id, furthest.current, done).catch(() => {});
  }, [short.id]);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => flush(), 10_000);
    return () => { clearInterval(timer); flush(); };
  }, [active, flush]);

  const onTime = useCallback((ms: number) => {
    setPositionMs(ms);
    furthest.current = Math.max(furthest.current, ms);
    if (stopAt.current !== null && ms >= stopAt.current) { stopAt.current = null; player.current?.pause(); }
  }, []);
  const onEnded = useCallback(() => { if (!completed.current) flush(true); }, [flush]);

  // ── Lines
  const current = activeLineIndex(short.lines, positionMs);
  const scroller = useRef<ScrollView>(null);
  const lineY = useRef<number[]>([]);
  useEffect(() => {
    if (tab !== 'lines' || current < 0 || lineY.current[current] === undefined) return;
    scroller.current?.scrollTo({ y: Math.max(0, lineY.current[current] - 24), animated: !reduceMotion });
  }, [current, tab, reduceMotion]);
  const playLine = useCallback((line: ShortLine, once = false) => {
    stopAt.current = once ? line.endMs : null;
    player.current?.seekTo(line.startMs);
  }, []);

  // ── Reactions
  const heart = useSharedValue(1);
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heart.value }] }));
  async function react(kind: 'liked' | 'saved') {
    const next = kind === 'liked' ? !liked : !saved;
    if (kind === 'liked') { setLiked(next); if (next && !reduceMotion) heart.set(withSequence(withTiming(1.35, { duration: 120 }), withSpring(1))); }
    else setSaved(next);
    if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => {});
    try { await shortsApi.reaction(short.id, { [kind]: next }); }
    catch { if (kind === 'liked') setLiked(!next); else setSaved(!next); }
  }

  const tabs = useMemo(() => [
    { id: 'lines' as const, label: 'Subtitr', icon: 'list' as const },
    { id: 'speak' as const, label: 'Gapirish', icon: 'mic' as const },
    ...(short.question ? [{ id: 'quiz' as const, label: 'Savol', icon: 'help-circle' as const }] : []),
  ], [short.question]);
  const toggle = (key: keyof SubtitleOptions) => setOptions(value => ({ ...value, [key]: !value[key] }));

  return <View style={[styles.root, { height, width }]}>
    <Animated.View style={[styles.playerBox, playerBox, { width: contentWidth }]}>
      {active ? <ShortPlayer playback={short.playback} playing={playing} onTime={onTime} onPlayingChange={setPlaying} onEnded={onEnded}
        onError={setError} ref={player} style={StyleSheet.absoluteFill} fit="contain" />
        : short.thumbnailUrl ? <Image source={{ uri: short.thumbnailUrl }} contentFit="contain" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors /> : null}
      {error ? <View style={styles.errorBox}><Ionicons name="alert-circle" size={22} color="#FFB4A6" /><Text style={styles.errorText}>{error}</Text></View> : null}
    </Animated.View>

    <View style={[styles.meta, { width: contentWidth }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title} numberOfLines={1}>{short.title}</Text>
        <Text style={styles.channel} numberOfLines={1}>
          {short.provider === 'YOUTUBE' ? `YouTube · ${short.channelName ?? 'kanal'}` : 'EduJP'}{short.jlptLevel ? ` · ${short.jlptLevel}` : ''}
        </Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={liked ? 'Yoqdi belgisini olish' : 'Yoqdi'} accessibilityState={{ selected: liked }} onPress={() => void react('liked')} style={styles.action} hitSlop={6}>
        <Animated.View style={heartStyle}><Ionicons name={liked ? 'heart' : 'heart-outline'} size={24} color={liked ? '#FF6B8D' : '#E6EADF'} /></Animated.View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={saved ? 'Saqlanganlardan olish' : 'Saqlash'} accessibilityState={{ selected: saved }} onPress={() => void react('saved')} style={styles.action} hitSlop={6}>
        <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={22} color={saved ? '#C3D383' : '#E6EADF'} />
      </Pressable>
    </View>

    <View style={[styles.tabs, { width: contentWidth }]}>
      {tabs.map(item => <Pressable key={item.id} accessibilityRole="tab" accessibilityState={{ selected: tab === item.id }} onPress={() => setTab(item.id)}
        style={[styles.tab, tab === item.id && styles.tabActive]}>
        <Ionicons name={item.icon} size={15} color={tab === item.id ? '#202817' : '#C9D0BF'} />
        <Text style={[styles.tabText, tab === item.id && { color: '#202817' }]}>{item.label}</Text>
      </Pressable>)}
    </View>

    <View style={[styles.body, { width: contentWidth }]}>
      {tab === 'lines' ? <>
        <View style={styles.chips}>
          {([['furigana', 'Furigana'], ['romaji', 'Romaji'], ['translation', 'Tarjima']] as const).map(([key, label]) =>
            <Pressable key={key} accessibilityRole="switch" accessibilityState={{ checked: options[key] }} onPress={() => toggle(key)} style={[styles.chip, options[key] && styles.chipOn]}>
              <Text style={[styles.chipText, options[key] && { color: '#202817' }]}>{label}</Text>
            </Pressable>)}
        </View>
        <ScrollView ref={scroller} contentContainerStyle={styles.lines} showsVerticalScrollIndicator={false} nestedScrollEnabled>
          {short.lines.map((line, index) => <View key={line.id} onLayout={event => { lineY.current[index] = event.nativeEvent.layout.y; }}>
            <SubtitleLine line={line} active={index === current} options={options} dark reduceMotion={reduceMotion} large={wide}
              onPress={() => playLine(line)} onWord={wordIndex => setSheet({ word: line.words[wordIndex].word, surface: line.words[wordIndex].surface })} />
          </View>)}
          <Text style={styles.footnote}>Gapni bossangiz video o‘sha joydan boshlanadi. Chiziqli so‘zni bossangiz — so‘z kartasi.</Text>
        </ScrollView>
      </> : null}
      {tab === 'speak' ? <ScrollView showsVerticalScrollIndicator={false} nestedScrollEnabled>
        <SpeakPanel shortId={short.id} lines={short.lines} dark reduceMotion={reduceMotion} onPlayLine={line => playLine(line, true)} />
      </ScrollView> : null}
      {tab === 'quiz' && short.question ? <ScrollView showsVerticalScrollIndicator={false} nestedScrollEnabled>
        <QuizCard question={short.question} dark reduceMotion={reduceMotion} />
      </ScrollView> : null}
    </View>

    <WordSheet word={sheet?.word ?? null} surface={sheet?.surface ?? ''} reduceMotion={reduceMotion} onClose={() => setSheet(null)} />
  </View>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#0F120D', alignItems: 'center' },
  playerBox: { backgroundColor: '#000', overflow: 'hidden' },
  errorBox: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000000CC', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  errorText: { color: '#FFE3DC', textAlign: 'center', fontSize: 13, lineHeight: 19 },
  meta: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 10, gap: 4 },
  title: { color: '#F4F6EE', fontSize: 15, fontWeight: '900' },
  channel: { color: '#9AA392', fontSize: 11, marginTop: 2 },
  action: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingTop: 10 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: '#FFFFFF12' },
  tabActive: { backgroundColor: '#C3D383' },
  tabText: { color: '#C9D0BF', fontSize: 12, fontWeight: '800' },
  body: { flex: 1, paddingTop: 8 },
  chips: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingBottom: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1, borderColor: '#FFFFFF2A' },
  chipOn: { backgroundColor: '#E6EADF', borderColor: '#E6EADF' },
  chipText: { color: '#C9D0BF', fontSize: 11, fontWeight: '800' },
  lines: { paddingHorizontal: 8, paddingBottom: 28 },
  footnote: { color: '#7D8574', fontSize: 11, textAlign: 'center', marginTop: 8, paddingHorizontal: 20 },
});
