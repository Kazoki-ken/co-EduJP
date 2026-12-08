import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { FEATURES } from '../../lib/features';
import { hasKanji, KANJI_STATE_LABEL, kanjiApi, type KanjiBrief } from '../../lib/kanji';
import { useTheme, type ThemeColors } from '../../lib/theme';
import { KanjiRow, RowList } from './kanji-ui';

const openKanji = (char: string) => router.push({ pathname: '/kanji/[char]', params: { char } });

/** The catalog kanji inside a word (GET /kanji/lookup); empty while the section is off. */
export function useWordKanji(text: string | undefined): KanjiBrief[] {
  const [items, setItems] = useState<KanjiBrief[]>([]);
  useEffect(() => {
    if (!FEATURES.kanji || !text || !hasKanji(text)) { setItems([]); return; }
    const controller = new AbortController();
    kanjiApi.lookup(text, controller.signal)
      .then(result => setItems(result.results))
      .catch(() => { /* The word page works without its kanji rows. */ });
    return () => controller.abort();
  }, [text]);
  return items;
}

/** The big word with its catalog kanji tappable (dotted underline). */
export function KanjiWordText({ text, items, style }: { text: string; items: KanjiBrief[]; style: StyleProp<TextStyle> }) {
  const { colors } = useTheme();
  const known = new Set(items.map(item => item.char));
  if (!known.size) return <Text style={style}>{text}</Text>;
  return <Text style={style}>
    {[...text].map((ch, index) => known.has(ch)
      ? <Text key={index} accessibilityRole="link" accessibilityLabel={`${ch} kanjisini ochish`} onPress={() => openKanji(ch)} style={{ textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: colors.primary }}>{ch}</Text>
      : ch)}
  </Text>;
}

/** Word page "Kanjilar": a row per kanji, linking to the kanji card. */
export function WordKanjiSection({ items }: { items: KanjiBrief[] }) {
  const { styles } = useTheme(createStyles);
  if (!items.length) return null;
  return <View style={styles.section}>
    <View style={styles.head}><Text style={styles.title}>Kanjilar</Text><Text style={styles.hint}>bosing va o‘rganing</Text></View>
    <RowList>
      {items.map((item, index) => <KanjiRow key={item.char} item={item} first={index === 0} highlight={item.state !== 'new'}
        meta={`${item.level} · ${item.categoryName} · ${KANJI_STATE_LABEL[item.state]}`} onPress={() => openKanji(item.char)} />)}
    </RowList>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  section: { gap: 10 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  hint: { color: colors.secondary, fontSize: 12 },
});
