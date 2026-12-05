import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions, type ViewToken } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useReducedMotion } from '../../components/island-tab-bar';
import { ShortStudy } from '../../components/shorts/short-study';
import { CenterState } from '../../components/ui';
import { shortsApi, type FeedItem, type ShortDetail } from '../../lib/shorts-api';

type Mode = 'VERTICAL' | 'WIDE';

function Skeleton({ height }: { height: number }) {
  return <View style={{ height, padding: 16, gap: 12 }}>
    <View style={[styles.skeleton, { height: height * 0.5 }]} />
    {[0.8, 0.6, 0.7].map((w, i) => <View key={i} style={[styles.skeleton, { height: 18, width: `${w * 100}%` }]} />)}
  </View>;
}

function useFeed(format: Mode) {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const load = useCallback(async (next: number) => {
    if (busy.current) return;
    busy.current = true; setLoading(true); setError('');
    try {
      const result = await shortsApi.feed({ format, page: next });
      setItems(previous => (next === 1 ? result.items : [...previous, ...result.items.filter(item => !previous.some(p => p.id === item.id))]));
      setPage(next); setHasMore(result.hasMore);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Videolar yuklanmadi.'); }
    finally { busy.current = false; setLoading(false); }
  }, [format]);
  useEffect(() => { void load(1); }, [load]);
  return { items, loading, error, retry: () => void load(1), more: () => { if (hasMore && !busy.current) void load(page + 1); } };
}

function VerticalFeed({ height, width, focused }: { height: number; width: number; focused: boolean }) {
  const feed = useFeed('VERTICAL');
  const reduceMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const onViewable = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const first = viewableItems.find(item => item.isViewable);
    if (first?.index != null) setActiveIndex(first.index);
  }).current;
  if (feed.loading && !feed.items.length) return <Skeleton height={height} />;
  if (!feed.items.length) return <CenterState title={feed.error || 'Hozircha video yo‘q'} detail={feed.error ? undefined : 'Tez orada yangi shorts qo‘shiladi.'} icon="videocam-outline" action="Qayta urinish" onAction={feed.retry} />;
  return <FlatList data={feed.items} keyExtractor={item => item.id} pagingEnabled snapToInterval={height} decelerationRate="fast" showsVerticalScrollIndicator={false}
    getItemLayout={(_, index) => ({ length: height, offset: height * index, index })} windowSize={3} initialNumToRender={1} maxToRenderPerBatch={2}
    onViewableItemsChanged={onViewable} viewabilityConfig={{ itemVisiblePercentThreshold: 60 }} onEndReached={feed.more} onEndReachedThreshold={1.5}
    renderItem={({ item, index }) => <ShortStudy short={item as ShortDetail} active={focused && index === activeIndex} height={height} width={width} reduceMotion={reduceMotion} />}
    ListFooterComponent={feed.loading ? <ActivityIndicator color="#C3D383" style={{ margin: 24 }} /> : null} />;
}

function WideList() {
  const feed = useFeed('WIDE');
  if (feed.loading && !feed.items.length) return <ActivityIndicator color="#C3D383" style={{ marginTop: 40 }} />;
  if (!feed.items.length) return <CenterState title={feed.error || 'Uzun videolar hali yo‘q'} icon="film-outline" action="Qayta urinish" onAction={feed.retry} />;
  return <FlatList data={feed.items} keyExtractor={item => item.id} contentContainerStyle={styles.wideList} onEndReached={feed.more}
    renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityLabel={item.title} onPress={() => router.push({ pathname: '/shorts/[id]', params: { id: item.id } })} style={({ pressed }) => [styles.wideCard, pressed && { opacity: 0.85 }]}>
      <View style={styles.thumb}>
        {item.thumbnailUrl ? <Image source={{ uri: item.thumbnailUrl }} contentFit="cover" style={StyleSheet.absoluteFill} /> : null}
        <View style={styles.playBadge}><Ionicons name="play" size={18} color="#FFFFFF" /></View>
        {item.progress?.completed ? <View style={styles.doneBadge}><Ionicons name="checkmark" size={12} color="#202817" /><Text style={styles.doneText}>Ko‘rilgan</Text></View> : null}
      </View>
      <Text style={styles.wideTitle} numberOfLines={2}>{item.title}</Text>
      <Text style={styles.wideMeta}>{[item.jlptLevel, item.topic, item.channelName].filter(Boolean).join(' · ')}</Text>
    </Pressable>} />;
}

export default function ShortsScreen() {
  const [mode, setMode] = useState<Mode>('VERTICAL');
  const [focused, setFocused] = useState(true);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const { width } = useWindowDimensions();
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  return <SafeAreaView edges={['top', 'bottom']} style={styles.root}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Orqaga" onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={22} color="#F4F6EE" /></Pressable>
      <View style={styles.segment}>
        {([['VERTICAL', 'Shorts'], ['WIDE', 'Uzun videolar']] as const).map(([value, label]) =>
          <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: mode === value }} onPress={() => setMode(value)} style={[styles.segmentItem, mode === value && styles.segmentOn]}>
            <Text style={[styles.segmentText, mode === value && { color: '#202817' }]}>{label}</Text>
          </Pressable>)}
      </View>
      <View style={styles.back} />
    </View>
    <View style={{ flex: 1 }} onLayout={event => setBox(event.nativeEvent.layout)}>
      {box.height > 0 ? mode === 'VERTICAL' ? <VerticalFeed height={box.height} width={box.width || width} focused={focused} /> : <WideList /> : null}
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0F120D' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  segment: { flex: 1, flexDirection: 'row', backgroundColor: '#FFFFFF14', borderRadius: 14, padding: 3, marginHorizontal: 6, maxWidth: 360, alignSelf: 'center' },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 11 },
  segmentOn: { backgroundColor: '#C3D383' },
  segmentText: { color: '#C9D0BF', fontWeight: '900', fontSize: 13 },
  skeleton: { backgroundColor: '#FFFFFF12', borderRadius: 16 },
  wideList: { padding: 16, gap: 18, maxWidth: 760, width: '100%', alignSelf: 'center' },
  wideCard: { gap: 6 },
  thumb: { aspectRatio: 16 / 9, borderRadius: 18, overflow: 'hidden', backgroundColor: '#1D2219', alignItems: 'center', justifyContent: 'center' },
  playBadge: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#000000A0', alignItems: 'center', justifyContent: 'center' },
  doneBadge: { position: 'absolute', left: 10, top: 10, flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#C3D383', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  doneText: { fontSize: 10, fontWeight: '900', color: '#202817' },
  wideTitle: { color: '#F4F6EE', fontSize: 16, fontWeight: '900' },
  wideMeta: { color: '#9AA392', fontSize: 12 },
});
