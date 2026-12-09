import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { errorText, isAbort, kanjiApi, kanjiColors, type KanjiBrief, type KanjiSavedFilter } from '../../lib/kanji';
import { useTheme, type ThemeColors } from '../../lib/theme';
import { CenterState, Notice } from '../ui';
import { Chip } from './kanji-ui';

const FILTERS: { id: KanjiSavedFilter; label: string }[] = [
  { id: 'all', label: 'Hammasi' },
  { id: 'due', label: 'Takrorlash vaqti' },
  { id: 'new', label: 'Yangi' },
];

/** Lug‘atlarim → "Kanjilar": saved kanji with their SRS level (GET /kanji/saved). */
export function LibraryKanjiPanel({ onCount }: { onCount?: (count: number) => void }) {
  const { colors, styles } = useTheme(createStyles);
  const k = kanjiColors(colors);
  const [filter, setFilter] = useState<KanjiSavedFilter>('all');
  const [items, setItems] = useState<KanjiBrief[] | null>(null);
  const [counts, setCounts] = useState<Record<KanjiSavedFilter, number> | null>(null);
  const [error, setError] = useState('');

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    setError('');
    kanjiApi.saved(filter, controller.signal)
      .then(result => { setItems(result.results); setCounts(result.counts); onCount?.(result.counts.all); })
      .catch(cause => { if (!isAbort(cause)) setError(errorText(cause, 'Saqlangan kanjilar yuklanmadi.')); });
    return () => controller.abort();
  }, [filter, onCount]));

  if (!items && !error) return <ActivityIndicator size="large" color={colors.primary} style={styles.loading} />;
  return <View style={styles.panel}>
    {error ? <Notice message={error} /> : null}
    {counts && counts.all > 0 ? <View style={styles.filters}>
      {FILTERS.map(item => <Chip key={item.id} label={`${item.label} · ${counts[item.id]}`} active={filter === item.id} onPress={() => { setFilter(item.id); setItems(null); }} />)}
    </View> : null}
    {items && items.length ? <>
      <View style={styles.grid}>
        {items.map(item => {
          const level = item.srsLevel ?? 0;
          return <View key={item.char} style={styles.cell}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${item.char} — ${item.meaning}${item.srsLevel ? `, SRS ${item.srsLevel}-daraja` : ', yangi'}${item.due ? ', takrorlash vaqti' : ''}`} onPress={() => router.push({ pathname: '/kanji/[char]', params: { char: item.char } })}
              style={({ pressed }) => [styles.tile, level >= 5 ? { backgroundColor: k.learned, borderColor: k.learnedBorder } : item.due ? { borderColor: colors.primary, borderWidth: 1.5 } : null, pressed && styles.pressed]}>
              {item.due ? <View style={[styles.dueDot, { backgroundColor: k.err }]} /> : null}
              <Text style={styles.char}>{item.char}</Text>
              <Text numberOfLines={1} style={styles.meaning}>{item.meaning}</Text>
              <View style={styles.bars}>{[1, 2, 3, 4, 5].map(n => <View key={n} style={[styles.bar, { backgroundColor: n <= level ? colors.primary : k.chip }]} />)}</View>
            </Pressable>
          </View>;
        })}
      </View>
      <View style={styles.legend}>
        <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: k.err }]} /><Text style={styles.legendText}>takrorlash vaqti</Text></View>
        <View style={styles.legendItem}><View style={[styles.legendBar, { backgroundColor: colors.primary }]} /><View style={[styles.legendBar, { backgroundColor: k.chip }]} /><Text style={styles.legendText}>SRS darajasi 1–5</Text></View>
      </View>
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/games', params: { source: 'kanji', set: 'saved' } })} style={({ pressed }) => pressed && styles.pressed}>
        <LinearGradient colors={[colors.primary, colors.primaryDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.practice}>
          <Ionicons name="game-controller-outline" size={20} color={colors.onPrimary} />
          <Text style={styles.practiceText}>Saqlangan kanjilar bilan mashq</Text>
        </LinearGradient>
      </Pressable>
    </> : items ? (counts?.all
      ? <CenterState title="Bu filtrda kanji yo‘q" icon="filter-outline" />
      : <CenterState title="Hali saqlangan kanji yo‘q" detail="Kanji kartasidagi belgi tugmasi bilan kanjilarni saqlang." icon="bookmark-outline" action="Kanji markazi" onAction={() => router.push('/kanji')} />) : null}
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  pressed: { opacity: 0.7 },
  loading: { marginTop: 50 },
  panel: { gap: 16 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  cell: { width: '25%', padding: 4 },
  tile: { height: 84, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', gap: 1, paddingHorizontal: 4 },
  dueDot: { position: 'absolute', top: 6, right: 6, width: 8, height: 8, borderRadius: 4 },
  char: { color: colors.text, fontSize: 30, lineHeight: 34, fontWeight: '600' },
  meaning: { color: colors.secondary, fontSize: 10, fontWeight: '700', maxWidth: '100%' },
  bars: { flexDirection: 'row', gap: 2, width: 46, marginTop: 3 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendBar: { width: 7, height: 4, borderRadius: 2 },
  legendText: { color: colors.secondary, fontSize: 11, fontWeight: '700' },
  practice: { minHeight: 52, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  practiceText: { color: colors.onPrimary, fontSize: 15, fontWeight: '800' },
});
