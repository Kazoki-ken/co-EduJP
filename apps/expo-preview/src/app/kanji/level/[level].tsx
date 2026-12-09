import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CrumbHeader, KanjiRow, ProgressLine, RowList } from '../../../components/kanji/kanji-ui';
import { CenterState, Notice } from '../../../components/ui';
import { errorText, isAbort, KANJI_STATE_LABEL, kanjiApi, kanjiColors, type KanjiBrief, type KanjiLevelDetail } from '../../../lib/kanji';
import { radius, useTheme, type ThemeColors } from '../../../lib/theme';

export default function KanjiLevelScreen() {
  const { colors, styles } = useTheme(createStyles);
  const k = kanjiColors(colors);
  const { level: rawLevel } = useLocalSearchParams<{ level: string }>();
  const level = (rawLevel ?? 'N5').toUpperCase();
  const [detail, setDetail] = useState<KanjiLevelDetail | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<KanjiBrief[] | null>(null);
  const [searching, setSearching] = useState(false);

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    setError('');
    kanjiApi.level(level, controller.signal)
      .then(setDetail)
      .catch(cause => { if (!isAbort(cause)) setError(errorText(cause, 'Daraja yuklanmadi.')); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [level]));

  useEffect(() => {
    const term = query.trim();
    if (!term) { setResults(null); setSearching(false); return; }
    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(() => {
      kanjiApi.search(term, 60, controller.signal)
        .then(result => setResults(result.results.filter(item => item.level === level)))
        .catch(cause => { if (!isAbort(cause)) setError(errorText(cause, 'Qidiruv ishlamadi.')); })
        .finally(() => { if (!controller.signal.aborted) setSearching(false); });
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, level]);

  const open = (char: string) => router.push({ pathname: '/kanji/[char]', params: { char } });

  return <SafeAreaView edges={['top']} style={styles.root}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <CrumbHeader crumb={`Kanji › ${level}`} />
      {loading && !detail ? <CenterState title="Yuklanmoqda" busy /> : !detail ? <CenterState title="Daraja ochilmadi" detail={error} /> : <>
        <View style={styles.titleBlock}>
          <Text style={styles.title}>{detail.level} · {detail.title.replace(/ daraja$/, '')}</Text>
          <Text style={styles.subtitle}>{detail.categories.length} ta bo‘lim · {detail.total} ta kanji · {detail.learned} tasi o‘rganildi</Text>
        </View>
        {error ? <Notice message={error} /> : null}
        <View style={styles.search}>
          <Ionicons name="search-outline" size={20} color={colors.secondary} />
          <TextInput accessibilityLabel={`${level} ichidan qidirish`} value={query} onChangeText={setQuery} placeholder={`${level} ichidan: kanji, o‘qilishi, ma’nosi…`} placeholderTextColor={colors.muted} autoCapitalize="none" autoCorrect={false} maxLength={60} style={styles.searchInput} selectionColor={colors.primary} />
          {searching ? <ActivityIndicator color={colors.primary} /> : null}
        </View>
        {results ? (results.length ? <RowList>{results.map((item, index) => <KanjiRow key={item.char} item={item} first={index === 0} boxSize={44} meta={`${item.categoryName} · ${KANJI_STATE_LABEL[item.state]}`} onPress={() => open(item.char)} />)}</RowList>
          : searching ? null : <CenterState title="Kanji topilmadi" detail="Boshqa so‘z, o‘qilish yoki ma’no bilan qidiring." icon="search-outline" />) :
          <View style={styles.grid}>
            {detail.categories.map(category => {
              const complete = category.total > 0 && category.learned >= category.total;
              const active = category.learned > 0 && !complete;
              const preview = [...category.preview].slice(0, 6).join('') + (category.total > 6 ? '…' : '');
              return <View key={category.id} style={styles.cell}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${category.name}, ${category.learned} / ${category.total} o‘rganildi`} onPress={() => router.push({ pathname: '/kanji/category/[id]', params: { id: category.id } })} style={({ pressed }) => [styles.card, active && { backgroundColor: k.soft, borderColor: colors.primary, borderWidth: 1.5 }, pressed && styles.pressed]}>
                  <View style={styles.cardHead}>
                    <View style={[styles.badge, complete ? { backgroundColor: k.learned } : active ? { backgroundColor: colors.surface, borderWidth: 1, borderColor: k.line } : { backgroundColor: k.soft }]}><Text style={[styles.badgeText, !complete && !active && { color: k.link }]}>{category.icon}</Text></View>
                    {complete ? <View style={[styles.done, { backgroundColor: k.okBg }]}><Text style={[styles.doneText, { color: k.ok }]}>Tugallandi</Text></View> : null}
                  </View>
                  <Text numberOfLines={2} style={styles.cardName}>{category.name}</Text>
                  <Text numberOfLines={1} style={styles.preview}>{preview}</Text>
                  <View style={styles.cardFoot}><ProgressLine value={category.learned} total={category.total} height={6} /><Text style={styles.meta}>{category.learned} / {category.total} o‘rganildi</Text></View>
                </Pressable>
              </View>;
            })}
          </View>}
      </>}
    </ScrollView>
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 36, gap: 16, flexGrow: 1 },
  pressed: { opacity: 0.7 },
  titleBlock: { gap: 5 },
  title: { color: colors.text, fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { color: colors.secondary, fontSize: 14, lineHeight: 21 },
  search: { height: 48, paddingHorizontal: 14, borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchInput: { flex: 1, minWidth: 0, height: '100%', color: colors.text, fontSize: 15, paddingVertical: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  cell: { width: '50%', padding: 5 },
  card: { flex: 1, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 14, gap: 8 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  badge: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: colors.text, fontSize: 26, fontWeight: '600' },
  done: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  doneText: { fontSize: 10, fontWeight: '900' },
  cardName: { color: colors.text, fontSize: 15, lineHeight: 19, fontWeight: '800', minHeight: 38 },
  preview: { color: colors.secondary, fontSize: 15, letterSpacing: 2 },
  cardFoot: { gap: 5 },
  meta: { color: colors.secondary, fontSize: 11, fontWeight: '700' },
});
