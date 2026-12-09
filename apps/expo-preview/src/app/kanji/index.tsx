import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackButton, KanjiTile, ProgressLine, RoundButton } from '../../components/kanji/kanji-ui';
import { CenterState, Notice } from '../../components/ui';
import { errorText, isAbort, KANJI_LEVELS, kanjiApi, kanjiColors, type KanjiBrief, type KanjiLevel, type KanjiLevelDetail, type KanjiSummary } from '../../lib/kanji';
import { radius, useTheme, type ThemeColors } from '../../lib/theme';

const TILE_COUNT = 15;

export default function KanjiHubScreen() {
  const { colors, styles } = useTheme(createStyles);
  const k = kanjiColors(colors);
  const params = useLocalSearchParams<{ level?: string }>();
  const [summary, setSummary] = useState<KanjiSummary | null>(null);
  const [level, setLevel] = useState<KanjiLevel | null>(KANJI_LEVELS.find(item => item === params.level?.toUpperCase()) ?? null);
  const [detail, setDetail] = useState<KanjiLevelDetail | null>(null);
  const [tiles, setTiles] = useState<KanjiBrief[]>([]);
  const [loading, setLoading] = useState(true);
  const [levelLoading, setLevelLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const levelRequest = useRef<AbortController | null>(null);

  const loadLevel = useCallback(async (next: KanjiLevel) => {
    levelRequest.current?.abort();
    const controller = new AbortController();
    levelRequest.current = controller;
    setLevelLoading(true);
    try {
      const nextDetail = await kanjiApi.level(next, controller.signal);
      // Tiles: the kanji of the first unfinished category (and the one after it), in course order.
      const start = Math.max(0, nextDetail.categories.findIndex(category => category.learned < category.total));
      const picked = nextDetail.categories.slice(start, start + 2);
      const lists = await Promise.all(picked.map(category => kanjiApi.category(category.id, controller.signal)));
      if (controller.signal.aborted) return;
      setDetail(nextDetail);
      setTiles(lists.flatMap(list => list.kanji).slice(0, TILE_COUNT));
    } catch (cause) {
      if (!isAbort(cause) && !controller.signal.aborted) setError(errorText(cause, 'Daraja yuklanmadi.'));
    } finally {
      if (levelRequest.current === controller) setLevelLoading(false);
    }
  }, []);

  const load = useCallback(async () => {
    setError('');
    try {
      const next = await kanjiApi.summary();
      setSummary(next);
      const chosen = level ?? next.today.level;
      setLevel(chosen);
      await loadLevel(chosen);
    } catch (cause) {
      if (!isAbort(cause)) setError(errorText(cause, 'Kanji bo‘limi yuklanmadi.'));
    } finally { setLoading(false); setRefreshing(false); }
  }, [level, loadLevel]);

  // Reload on focus so tile states follow finished writing exercises.
  const loadRef = useRef(load);
  loadRef.current = load;
  useFocusEffect(useCallback(() => { void loadRef.current(); return () => levelRequest.current?.abort(); }, []));

  function pickLevel(next: KanjiLevel) {
    if (next === level) return;
    setLevel(next); setError('');
    void loadLevel(next);
  }

  const openKanji = (char: string) => router.push({ pathname: '/kanji/[char]', params: { char } });
  const levelSummary = summary?.levels.find(item => item.level === level);
  const isTodayLevel = !!summary && summary.today.level === level;
  const newChars = isTodayLevel ? summary!.today.newChars.map(item => item.char) : tiles.filter(item => item.state === 'new').slice(0, 5).map(item => item.char);
  const reviewDue = summary?.today.reviewDue ?? 0;
  const todayText = [newChars.length ? `${newChars.length} ta yangi` : null, reviewDue ? `${reviewDue} ta takrorlash` : null].filter(Boolean).join(' · ') || 'Bu darajadagi kanjilar o‘rganildi';
  const firstToWrite = tiles.find(item => item.state !== 'learned')?.char ?? newChars[0] ?? tiles[0]?.char;

  if (loading && !summary) return <SafeAreaView edges={['top']} style={styles.root}><View style={styles.headerPad}><BackButton /></View><CenterState title="Yuklanmoqda" busy /></SafeAreaView>;
  if (!summary) return <SafeAreaView edges={['top']} style={styles.root}><View style={styles.headerPad}><BackButton /></View><CenterState title="Kanji bo‘limi ochilmadi" detail={error} action="Qayta urinish" onAction={() => { setLoading(true); void load(); }} /></SafeAreaView>;

  return <SafeAreaView edges={['top']} style={styles.root}>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={colors.primary} />}>
      <View pointerEvents="none" style={[styles.blob, { backgroundColor: k.soft }]} />
      <View style={styles.topRow}>
        <BackButton />
        <View style={styles.topActions}>
          <View style={styles.learnedChip}><Ionicons name="checkmark-circle-outline" size={15} color={colors.muted} /><Text style={styles.learnedChipText}>{summary.learned} o‘rganildi</Text></View>
          <RoundButton icon="bookmark-outline" label="Saqlangan kanjilarim" onPress={() => router.push({ pathname: '/library', params: { tab: 'kanji' } })} />
        </View>
      </View>
      <View style={styles.titleBlock}>
        <Text style={styles.title}>Kanji <Text style={[styles.titleKanji, { color: k.link }]}>漢字</Text></Text>
        <Text style={styles.subtitle}>Belgilarni JLPT darajasi bo‘yicha o‘rganing</Text>
      </View>
      {error ? <Notice message={error} /> : null}

      <View accessibilityRole="tablist" style={styles.levels}>
        {summary.levels.map(item => {
          const selected = item.level === level;
          return <Pressable key={item.level} accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={`${item.level}, ${item.total} ta kanji`} onPress={() => pickLevel(item.level)} style={({ pressed }) => [styles.levelPill, selected && { backgroundColor: k.soft, borderColor: colors.primary, borderWidth: 1.5 }, pressed && styles.pressed]}>
            <Text style={styles.levelName}>{item.level}</Text>
            <Text style={styles.levelCount}>{item.total} ta</Text>
          </Pressable>;
        })}
      </View>

      <LinearGradient colors={[k.soft, colors.surface, k.heroEnd]} locations={[0, 0.55, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.today, { borderColor: k.line }]}>
        <View style={styles.todayHead}>
          <View style={styles.todayCountBox}><Text style={[styles.todayCount, { color: k.link }]}>{newChars.length + reviewDue}</Text><Text style={styles.todayCountLabel}>KANJI</Text></View>
          <View style={styles.flex}><Text style={styles.todayTitle}>Bugungi dars</Text><Text style={styles.todayText}>{todayText}</Text></View>
        </View>
        <View style={styles.todayProgress}>
          <View style={styles.between}><Text style={styles.progressLabel}>{level} o‘rganildi</Text><Text style={[styles.progressValue, { color: k.link }]}>{levelSummary?.learned ?? 0} / {levelSummary?.total ?? 0}</Text></View>
          <ProgressLine value={levelSummary?.learned ?? 0} total={levelSummary?.total ?? 0} />
        </View>
        <View style={styles.todayButtons}>
          <Pressable accessibilityRole="button" disabled={!newChars[0]} onPress={() => newChars[0] && openKanji(newChars[0])} style={({ pressed }) => [styles.learnButton, !newChars[0] && styles.disabled, pressed && styles.pressed]}><Text style={styles.learnText}>Yangilarini o‘rganish</Text></Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/game/[type]', params: reviewDue > 0 ? { type: 'TEST', source: 'kanji', set: 'due', kanjiMode: 'meaning' } : { type: 'TEST', source: 'kanji', set: 'level', value: level ?? 'N5', kanjiMode: 'meaning' } })} style={({ pressed }) => [styles.reviewButton, pressed && styles.pressed]}><Text style={[styles.reviewText, { color: k.link }]}>Takrorlash</Text></Pressable>
        </View>
      </LinearGradient>

      <View style={styles.section}>
        <View style={styles.between}>
          <Text style={styles.sectionTitle}>Bo‘limlar</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/kanji/level/[level]', params: { level: level ?? 'N5' } })}><Text style={[styles.sectionAction, { color: k.link }]}>{detail?.categories.length ?? levelSummary?.categories ?? 0} ta mavzu →</Text></Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow} style={styles.catScroll}>
          {(detail?.level === level ? detail.categories : []).map(category => {
            const active = category.learned > 0 && category.learned < category.total;
            return <Pressable key={category.id} accessibilityRole="button" accessibilityLabel={`${category.name}, ${category.learned} / ${category.total}`} onPress={() => router.push({ pathname: '/kanji/category/[id]', params: { id: category.id } })} style={({ pressed }) => [styles.catCard, active && { backgroundColor: k.soft, borderColor: colors.primary, borderWidth: 1.5 }, pressed && styles.pressed]}>
              <View style={styles.catHead}><View style={[styles.catIcon, { borderColor: k.softBorder }]}><Text style={styles.catIconText}>{category.icon}</Text></View><Text style={styles.catMeta}>{category.learned} / {category.total}</Text></View>
              <Text numberOfLines={2} style={styles.catName}>{category.name}</Text>
              <ProgressLine value={category.learned} total={category.total} height={5} />
            </Pressable>;
          })}
          {levelLoading && detail?.level !== level ? <ActivityIndicator color={colors.primary} style={styles.catLoading} /> : null}
        </ScrollView>
      </View>

      <View style={styles.section}>
        <View style={styles.between}>
          <Text style={styles.sectionTitle}>{level} kanjilari</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/kanji/level/[level]', params: { level: level ?? 'N5' } })}><Text style={[styles.sectionAction, { color: k.link }]}>Barchasi →</Text></Pressable>
        </View>
        {levelLoading && detail?.level !== level ? <ActivityIndicator color={colors.primary} style={styles.gridLoading} /> : <View style={styles.grid}>
          {tiles.map(item => <View key={item.char} style={styles.gridCell}><KanjiTile item={item} onPress={() => openKanji(item.char)} /></View>)}
        </View>}
        <View style={styles.legend}>
          <View style={styles.legendItem}><View style={[styles.legendBox, { backgroundColor: colors.surface, borderColor: colors.border }]} /><Text style={styles.legendText}>Yangi</Text></View>
          <View style={styles.legendItem}><View style={[styles.legendBox, { backgroundColor: k.soft, borderColor: k.learningBorder }]} /><Text style={styles.legendText}>O‘rganilmoqda</Text></View>
          <View style={styles.legendItem}><View style={[styles.legendBox, { backgroundColor: k.learned, borderColor: k.learnedBorder }]} /><Text style={styles.legendText}>O‘rganildi</Text></View>
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable accessibilityRole="button" disabled={!firstToWrite} onPress={() => firstToWrite && router.push({ pathname: '/kanji/write/[char]', params: { char: firstToWrite } })} style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}>
          <View style={[styles.actionIcon, { backgroundColor: k.soft }]}><Ionicons name="brush-outline" size={22} color={k.link} /></View>
          <Text style={styles.actionTitle}>Yozish</Text><Text style={styles.actionText}>Chiziq tartibi bilan</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/game/[type]', params: { type: 'TEST', source: 'kanji', set: 'level', value: level ?? 'N5', kanjiMode: 'reading' } })} style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}>
          <View style={[styles.actionIcon, { backgroundColor: k.soft }]}><Ionicons name="checkbox-outline" size={22} color={k.link} /></View>
          <Text style={styles.actionTitle}>Test</Text><Text style={styles.actionText}>O‘qilish va ma’no</Text>
        </Pressable>
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  headerPad: { paddingHorizontal: 20, paddingTop: 16 },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 36, gap: 18, overflow: 'hidden' },
  blob: { position: 'absolute', top: -90, right: -70, width: 260, height: 260, borderRadius: 130 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
  flex: { flex: 1, gap: 3 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  learnedChip: { height: 32, paddingHorizontal: 11, borderRadius: 17, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 5 },
  learnedChipText: { color: colors.text, fontSize: 13, fontWeight: '800' },
  titleBlock: { gap: 5 },
  title: { color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  titleKanji: { fontSize: 24, fontWeight: '600', letterSpacing: 0 },
  subtitle: { color: colors.secondary, fontSize: 14, lineHeight: 21 },
  levels: { flexDirection: 'row', gap: 7 },
  levelPill: { flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', gap: 1 },
  levelName: { color: colors.text, fontSize: 15, fontWeight: '900' },
  levelCount: { color: colors.secondary, fontSize: 10, fontWeight: '700' },
  today: { borderRadius: 22, borderWidth: 1, padding: 18, gap: 14, shadowColor: colors.primary, shadowOpacity: 0.16, shadowOffset: { width: 0, height: 10 }, shadowRadius: 24, elevation: 3 },
  todayHead: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  todayCountBox: { paddingRight: 16, borderRightWidth: 1, borderRightColor: colors.border, alignItems: 'center', minWidth: 39 },
  todayCount: { fontSize: 30, lineHeight: 33, fontWeight: '900' },
  todayCountLabel: { color: colors.muted, fontSize: 10, letterSpacing: 1, fontWeight: '700' },
  todayTitle: { color: colors.text, fontSize: 17, fontWeight: '900' },
  todayText: { color: colors.secondary, fontSize: 12, lineHeight: 18 },
  todayProgress: { gap: 7 },
  progressLabel: { color: colors.secondary, fontSize: 12, fontWeight: '700' },
  progressValue: { fontSize: 12, fontWeight: '900' },
  todayButtons: { flexDirection: 'row', gap: 8 },
  learnButton: { flex: 2, minHeight: 44, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  learnText: { color: colors.onPrimary, fontSize: 14, fontWeight: '800' },
  reviewButton: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  reviewText: { fontSize: 13, fontWeight: '800' },
  section: { gap: 10 },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '900' },
  sectionAction: { fontSize: 12, fontWeight: '800', paddingVertical: 4 },
  catScroll: { marginRight: -20 },
  catRow: { gap: 8, paddingRight: 20 },
  catCard: { width: 132, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 10, gap: 7 },
  catHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  catIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.surface, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  catIconText: { color: colors.text, fontSize: 19, fontWeight: '600' },
  catMeta: { color: colors.secondary, fontSize: 11, fontWeight: '700' },
  catName: { color: colors.text, fontSize: 12, lineHeight: 15, fontWeight: '800', height: 30 },
  catLoading: { width: 132, height: 90 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  gridCell: { width: '20%', padding: 4 },
  gridLoading: { height: 160 },
  legend: { flexDirection: 'row', gap: 14, paddingTop: 2, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendBox: { width: 12, height: 12, borderRadius: 4, borderWidth: 1 },
  legendText: { color: colors.secondary, fontSize: 11, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 10 },
  actionCard: { flex: 1, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 14, gap: 4 },
  actionIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  actionTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  actionText: { color: colors.secondary, fontSize: 12 },
});
