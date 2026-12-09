import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { errorText, isAbort, kanjiApi, kanjiColors, kanjiTextOf, type KanjiBrief } from '../../lib/kanji';
import { useTheme, type ThemeColors } from '../../lib/theme';
import { CenterState, Notice } from '../ui';
import { KanjiRow, RowList } from './kanji-ui';

const openKanji = (char: string) => router.push({ pathname: '/kanji/[char]', params: { char } });

/**
 * Kanji for a dictionary search: the ones the query names (kanji, reading,
 * romaji, Uzbek meaning) plus the kanji inside the found words, so "yasumi"
 * (休み) also brings up 休.
 */
export function useSearchKanji(term: string, words: string[], enabled: boolean): KanjiBrief[] {
  const [items, setItems] = useState<KanjiBrief[]>([]);
  const text = kanjiTextOf(words);
  useEffect(() => {
    if (!enabled || !term) { setItems([]); return; }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void Promise.allSettled([
        kanjiApi.search(term, 12, controller.signal),
        text ? kanjiApi.lookup(text, controller.signal) : Promise.resolve({ results: [] as KanjiBrief[] }),
      ]).then(([searched, looked]) => {
        if (controller.signal.aborted) return;
        const seen = new Set<string>(), merged: KanjiBrief[] = [];
        for (const result of [searched, looked]) {
          if (result.status !== 'fulfilled') continue;
          for (const item of result.value.results) if (!seen.has(item.char)) { seen.add(item.char); merged.push(item); }
        }
        setItems(merged);
      });
    }, 150);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term, text, enabled]);
  return items;
}

/** "Kanji · N" above the word results. */
export function KanjiSearchStrip({ items, onAll }: { items: KanjiBrief[]; onAll: () => void }) {
  const { colors, styles } = useTheme(createStyles);
  const k = kanjiColors(colors);
  if (!items.length) return null;
  return <View style={styles.strip}>
    <View style={styles.stripHead}><Text style={styles.heading}>Kanji · {items.length}</Text><Pressable accessibilityRole="button" onPress={onAll} hitSlop={6}><Text style={[styles.all, { color: k.link }]}>Barchasi →</Text></Pressable></View>
    <View style={styles.tiles}>
      {items.slice(0, 6).map(item => {
        const active = item.state !== 'new' || item.saved;
        return <View key={item.char} style={styles.tileCell}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${item.char} — ${item.meaning}`} onPress={() => openKanji(item.char)} style={({ pressed }) => [styles.tile, active && { backgroundColor: k.soft, borderColor: colors.primary, borderWidth: 1.5 }, pressed && styles.pressed]}>
            <Text style={styles.tileChar}>{item.char}</Text>
            <Text numberOfLines={1} style={styles.tileMeaning}>{item.meaning}</Text>
            <Text style={styles.tileLevel}>{item.level}</Text>
          </Pressable>
        </View>;
      })}
    </View>
    <Text style={[styles.heading, styles.wordsHeading]}>So‘zlar</Text>
  </View>;
}

/** The "漢 Kanji" chip of Lug‘at: GET /kanji/search results. */
export function KanjiSearchResults({ term }: { term: string }) {
  const { colors, styles } = useTheme(createStyles);
  const [items, setItems] = useState<KanjiBrief[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    setError('');
    if (!term) { setItems([]); setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true);
    kanjiApi.search(term, 60, controller.signal)
      .then(result => setItems(result.results))
      .catch(cause => { if (!isAbort(cause)) setError(errorText(cause, 'Kanji qidiruvi ishlamadi.')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [term]);

  return <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
    {error ? <Notice message={error} /> : null}
    {loading ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : term && items.length ? <>
      <Text style={styles.count}>{items.length} ta kanji · “{term}”</Text>
      <RowList>{items.map((item, index) => <KanjiRow key={item.char} item={item} first={index === 0} boxSize={54} highlight={item.state !== 'new' || item.saved} meta={`${item.level} · ${item.categoryName}`} onPress={() => openKanji(item.char)} />)}</RowList>
    </> : term && !error ? <CenterState title="Kanji topilmadi" detail="Boshqa so‘z bilan qidirib ko‘ring." icon="search-outline" /> : null}
    <Text style={styles.help}>Kanji, o‘qilishi (yama, やま) yoki o‘zbekcha ma’nosi (tog‘) bo‘yicha qidiring.</Text>
  </ScrollView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  pressed: { opacity: 0.7 },
  strip: { gap: 10, marginBottom: 3 },
  stripHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heading: { color: colors.text, fontSize: 15, fontWeight: '800' },
  wordsHeading: { marginTop: 6 },
  all: { fontSize: 12, fontWeight: '800', paddingVertical: 6 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, rowGap: 8 },
  tileCell: { width: '33.333%', paddingHorizontal: 4 },
  tile: { borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingVertical: 8, paddingHorizontal: 6, alignItems: 'center', gap: 2 },
  tileChar: { color: colors.text, fontSize: 30, lineHeight: 34, fontWeight: '600' },
  tileMeaning: { color: colors.text, fontSize: 11, fontWeight: '800', maxWidth: '100%' },
  tileLevel: { color: colors.secondary, fontSize: 10 },
  list: { paddingHorizontal: 20, paddingBottom: 120, gap: 9, flexGrow: 1 },
  loading: { marginTop: 40 },
  count: { color: colors.secondary, fontSize: 13 },
  help: { color: colors.secondary, fontSize: 12, lineHeight: 18, marginTop: 6 },
});
