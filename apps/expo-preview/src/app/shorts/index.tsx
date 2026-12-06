import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View, type ViewToken } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '../../components/island-tab-bar';
import { D } from '../../components/shorts/palette';
import { QuizCard, type QuizItem } from '../../components/shorts/quiz-card';
import { ShortView } from '../../components/shorts/short-view';
import { shortsApi, type FeedItem } from '../../lib/shorts-api';
import type { Difficulty } from '../../lib/shorts-model';

type Tab = 'all' | 'easy' | 'saved';
const TABS: [Tab, string][] = [['all', 'Siz uchun'], ['easy', 'Oson'], ['saved', 'Saqlangan']];
const QUIZ_EVERY = 5;

type Page = { kind: 'short'; key: string; short: FeedItem } | { kind: 'quiz'; key: string; items: QuizItem[]; after: number };

/** Design «5 · Mini-test»: after every five shorts (and after the last one), up to three questions from them. */
function withQuizzes(shorts: FeedItem[], finished: boolean): Page[] {
  const pages: Page[] = [];
  shorts.forEach((short, i) => {
    pages.push({ kind: 'short', key: short.id, short });
    const atEnd = finished && i === shorts.length - 1;
    if ((i + 1) % QUIZ_EVERY !== 0 && !atEnd) return;
    const items: QuizItem[] = [];
    const group = shorts.slice(Math.floor(i / QUIZ_EVERY) * QUIZ_EVERY, i + 1);
    for (const s of group) {
      const question = s.questions?.[0];
      if (!question || items.length >= 3) continue;
      items.push({ key: `${s.id}:q`, question, title: s.title, line: question.lineIdx != null ? s.lines?.[question.lineIdx] ?? null : null });
    }
    if (items.length) pages.push({ kind: 'quiz', key: `quiz:${short.id}`, items, after: group.length });
  });
  return pages;
}

/** Vertical shorts, a page at a time; `start` puts the tapped short first. */
function useShortsFeed(tab: Tab, startId: string | undefined) {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const generation = useRef(0);

  const load = useCallback(async (next: number) => {
    if (busy.current && next !== 1) return;
    const run = ++generation.current;
    busy.current = true; setLoading(true); setError('');
    try {
      const difficulty: Difficulty | undefined = tab === 'easy' ? 'EASY' : undefined;
      const result = await shortsApi.feed({ format: 'VERTICAL', difficulty, saved: tab === 'saved', page: next });
      let fresh = result.items;
      if (next === 1 && startId && tab === 'all') {
        const found = fresh.find(item => item.id === startId);
        const first = found ?? await shortsApi.get(startId).catch(() => null);
        if (first) fresh = [first, ...fresh.filter(item => item.id !== startId)];
      }
      if (run !== generation.current) return;
      setItems(previous => (next === 1 ? fresh : [...previous, ...fresh.filter(item => !previous.some(p => p.id === item.id))]));
      setPage(next); setHasMore(result.hasMore);
    } catch (cause) {
      if (run === generation.current) setError(cause instanceof Error ? cause.message : 'Videolar yuklanmadi.');
    } finally {
      if (run === generation.current) { busy.current = false; setLoading(false); }
    }
  }, [tab, startId]);

  useEffect(() => { setItems([]); void load(1); }, [load]);
  return { items, hasMore, loading, error, retry: () => void load(1), more: () => { if (hasMore && !busy.current) void load(page + 1); } };
}

export default function ShortsFeedScreen() {
  const { start, speak } = useLocalSearchParams<{ start?: string; speak?: string }>();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [tab, setTab] = useState<Tab>('all');
  const [height, setHeight] = useState(0);
  const [focused, setFocused] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  /** A short is in speaking mode: no paging and no top bar, the panel owns the screen. */
  const [speaking, setSpeaking] = useState(false);
  const feed = useShortsFeed(tab, typeof start === 'string' ? start : undefined);
  const list = useRef<FlatList<Page>>(null);
  const pages = useMemo(() => withQuizzes(feed.items, !feed.hasMore), [feed.items, feed.hasMore]);

  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  useEffect(() => { setActiveIndex(0); list.current?.scrollToOffset({ offset: 0, animated: false }); }, [tab]);
  const onViewable = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const first = viewableItems.find(item => item.isViewable);
    if (first?.index != null) setActiveIndex(first.index);
  }).current;

  const empty = !feed.loading && !feed.items.length;
  return <View style={styles.root} onLayout={event => setHeight(event.nativeEvent.layout.height)}>
    <StatusBar style="light" />
    {height > 0 && pages.length ? <FlatList ref={list} data={pages} keyExtractor={page => page.key}
      pagingEnabled scrollEnabled={!speaking} snapToInterval={height} decelerationRate="fast" showsVerticalScrollIndicator={false}
      getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
      windowSize={3} initialNumToRender={1} maxToRenderPerBatch={2} removeClippedSubviews
      onViewableItemsChanged={onViewable} viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
      onEndReached={feed.more} onEndReachedThreshold={1.5}
      renderItem={({ item, index }) => item.kind === 'short'
        ? <ShortView short={item.short} active={focused && index === activeIndex} autoSpeak={speak === '1' && index === 0 && item.short.id === start} height={height} topInset={insets.top} bottomInset={insets.bottom} reduceMotion={reduceMotion}
            onSpeakingChange={index === activeIndex ? setSpeaking : undefined} />
        : <View style={{ height }}>
            <QuizCard items={item.items} eyebrow={`MINI-TEST · ${item.after} TA SHORTSDAN KEYIN`} topInset={insets.top} bottomInset={insets.bottom} active={focused && index === activeIndex}
              onDone={() => { if (index + 1 < pages.length) list.current?.scrollToIndex({ index: index + 1, animated: !reduceMotion }); else router.back(); }} />
          </View>} /> : null}

    {feed.loading && !pages.length ? <ActivityIndicator color={D.accent} size="large" style={StyleSheet.absoluteFill} /> : null}
    {empty ? <View style={styles.empty}>
      <Ionicons name={feed.error ? 'cloud-offline-outline' : tab === 'saved' ? 'bookmark-outline' : 'videocam-outline'} size={44} color={D.accent} />
      <Text style={styles.emptyTitle}>{feed.error || (tab === 'saved' ? 'Saqlangan video yo‘q' : 'Hozircha video yo‘q')}</Text>
      <Text style={styles.emptyDetail}>{feed.error ? 'Internetni tekshirib, qayta urining.' : tab === 'saved' ? 'Videodagi «Saqlash» tugmasini bosing — u shu yerda chiqadi.' : 'Tez orada yangi videolar qo‘shiladi.'}</Text>
      {feed.error ? <Pressable accessibilityRole="button" onPress={feed.retry} style={styles.retry}><Text style={styles.retryText}>Qayta urinish</Text></Pressable> : null}
    </View> : null}

    {speaking ? null : <View style={[styles.top, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
      <Pressable accessibilityRole="button" accessibilityLabel="Orqaga" onPress={() => (router.canGoBack() ? router.back() : router.replace('/darslar'))} hitSlop={6} style={styles.back}>
        <Ionicons name="chevron-back" size={24} color={D.text} />
      </Pressable>
      <View accessibilityRole="tablist" style={styles.segmentWrap}><View style={styles.segment}>
        {TABS.map(([value, label]) => <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: tab === value }} onPress={() => setTab(value)}
          style={[styles.segmentItem, tab === value && styles.segmentOn]}>
          <Text style={[styles.segmentText, tab === value && styles.segmentTextOn]}>{label}</Text>
        </Pressable>)}
      </View></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Qidirish" onPress={() => router.push('/search')} hitSlop={6} style={styles.back}>
        <Ionicons name="search" size={21} color={D.text} />
      </Pressable>
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: D.background },
  top: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: D.scrim },
  segmentWrap: { flex: 1, alignItems: 'center' },
  segment: { flexDirection: 'row', padding: 4, borderRadius: 22, backgroundColor: D.scrim },
  segmentItem: { paddingHorizontal: 14, height: 36, borderRadius: 18, justifyContent: 'center' },
  segmentOn: { backgroundColor: D.primary },
  segmentText: { color: D.soft, fontSize: 14, fontWeight: '700' },
  segmentTextOn: { color: D.onPrimary, fontWeight: '800' },
  empty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  emptyTitle: { color: D.text, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  emptyDetail: { color: D.secondary, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  retry: { marginTop: 8, height: 46, paddingHorizontal: 24, borderRadius: 23, backgroundColor: D.primary, alignItems: 'center', justifyContent: 'center' },
  retryText: { color: D.onPrimary, fontSize: 15, fontWeight: '800' },
});
