import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CrumbHeader, KanjiRow, LevelBadge, RowList } from '../../../components/kanji/kanji-ui';
import { CenterState, Notice } from '../../../components/ui';
import { errorText, isAbort, kanjiApi, kanjiColors, type KanjiCategoryDetail } from '../../../lib/kanji';
import { useTheme, type ThemeColors } from '../../../lib/theme';

export default function KanjiCategoryScreen() {
  const { colors, styles } = useTheme(createStyles);
  const k = kanjiColors(colors);
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<KanjiCategoryDetail | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  useFocusEffect(useCallback(() => {
    if (!id) return;
    const controller = new AbortController();
    setError('');
    kanjiApi.category(id, controller.signal)
      .then(setData)
      .catch(cause => { if (!isAbort(cause)) setError(errorText(cause, 'Bo‘lim yuklanmadi.')); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [id]));

  const kanji = data?.kanji ?? [];
  const learned = kanji.filter(item => item.state === 'learned').length;
  const current = kanji.find(item => item.state !== 'learned')?.char;
  const term = query.trim().toLocaleLowerCase();
  const shown = term ? kanji.filter(item => `${item.char} ${item.meaning} ${item.romaji}`.toLocaleLowerCase().includes(term)) : kanji;
  const shortName = data ? data.category.name.split(' ').slice(-1)[0].replace(/^./, ch => ch.toUpperCase()) : '';

  return <SafeAreaView edges={['top']} style={styles.root}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <CrumbHeader crumb={data ? `Kanji › ${data.category.level} › ${shortName}` : 'Kanji'} />
      {loading && !data ? <CenterState title="Yuklanmoqda" busy /> : !data ? <CenterState title="Bo‘lim ochilmadi" detail={error} /> : <>
        <View style={styles.titleBlock}>
          <View style={styles.titleRow}><Text style={styles.title}>{data.category.name}</Text><LevelBadge level={data.category.level} /></View>
          <Text style={styles.subtitle}>{kanji.length} ta kanji · {learned} tasi o‘rganildi. O‘rganish uchun kanjini bosing.</Text>
        </View>
        {error ? <Notice message={error} /> : null}
        <View style={styles.search}>
          <Ionicons name="search-outline" size={20} color={colors.secondary} />
          <TextInput accessibilityLabel="Bo‘lim ichidan qidirish" value={query} onChangeText={setQuery} placeholder={`“${data.category.name}” ichidan…`} placeholderTextColor={colors.muted} autoCapitalize="none" autoCorrect={false} style={styles.searchInput} selectionColor={colors.primary} />
        </View>
        {shown.length ? <RowList>
          {shown.map((item, index) => {
            const done = item.state === 'learned', isCurrent = item.char === current;
            return <KanjiRow key={item.char} item={item} first={index === 0} boxSize={40} highlight={isCurrent} onPress={() => router.push({ pathname: '/kanji/[char]', params: { char: item.char } })}
              trailing={done ? <View accessibilityLabel="o‘rganilgan" style={[styles.doneMark, { backgroundColor: k.learned }]}><Ionicons name="checkmark" size={15} color={k.link} /></View>
                : isCurrent ? <View style={styles.continue}><Text style={styles.continueText}>Davom etish</Text></View> : undefined} />;
          })}
        </RowList> : <CenterState title="Kanji topilmadi" icon="search-outline" />}
      </>}
    </ScrollView>
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 36, gap: 16, flexGrow: 1 },
  titleBlock: { gap: 5 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  title: { color: colors.text, fontSize: 26, fontWeight: '800', letterSpacing: -0.5, flexShrink: 1 },
  subtitle: { color: colors.secondary, fontSize: 14, lineHeight: 21 },
  search: { height: 48, paddingHorizontal: 14, borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchInput: { flex: 1, minWidth: 0, height: '100%', color: colors.text, fontSize: 15, paddingVertical: 0 },
  doneMark: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  continue: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 9, backgroundColor: colors.primary },
  continueText: { color: colors.onPrimary, fontSize: 11, fontWeight: '900' },
});
