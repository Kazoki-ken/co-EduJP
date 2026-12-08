import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { kanjiColors, type KanjiSummary } from '../../lib/kanji';
import { useTheme, type ThemeColors } from '../../lib/theme';
import { ProgressLine } from './kanji-ui';

/** Home "Tezkor kirish" art for Kanji: a drawn paper card with 漢 and a brush (no PNG yet). */
export function KanjiLinkArt() {
  const { colors, styles } = useTheme(createStyles);
  const k = kanjiColors(colors);
  return <View pointerEvents="none" style={styles.art}>
    <View style={[styles.artBox, { backgroundColor: k.artBox, borderColor: colors.primary }]} />
    <View style={[styles.paper, { backgroundColor: k.paper, borderColor: k.paperBorder }]}><Text style={styles.paperChar}>漢</Text></View>
    <View style={[styles.brush, { backgroundColor: k.brush }]} />
    <View style={[styles.newBadge, { backgroundColor: k.err }]}><Text style={styles.newBadgeText}>YANGI</Text></View>
  </View>;
}

/** "+ 3 ta kanji" on the review card: kanji due for review alongside the words. */
export function KanjiDueChip({ due }: { due: number }) {
  const { colors, styles } = useTheme(createStyles);
  const k = kanjiColors(colors);
  if (due <= 0) return null;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${due} ta kanji takrorlash vaqti. Kanji testini boshlash`} onPress={() => router.push({ pathname: '/game/[type]', params: { type: 'TEST', source: 'kanji', set: 'due', kanjiMode: 'meaning' } })} style={({ pressed }) => [styles.dueChip, { borderColor: k.line }, pressed && styles.pressed]}>
    <View style={styles.dueGlyph}><Text style={styles.dueGlyphText}>漢</Text></View>
    <Text style={styles.dueText}>+ {due} ta kanji</Text>
  </Pressable>;
}

/** Home "Bugungi kanji" widget: today's new kanji of the current level and the review count. */
export function TodayKanjiCard({ summary }: { summary: KanjiSummary }) {
  const { colors, styles } = useTheme(createStyles);
  const k = kanjiColors(colors);
  const { today } = summary;
  const level = summary.levels.find(item => item.level === today.level);
  const count = today.newChars.length + today.reviewDue;
  const detail = [today.newChars.length ? `${today.newChars.length} ta yangi` : null, today.reviewDue ? `${today.reviewDue} ta takrorlash` : null].filter(Boolean).join(' · ') || `${today.level} kanjilari o‘rganildi`;
  const start = () => today.newChars[0]
    ? router.push({ pathname: '/kanji/[char]', params: { char: today.newChars[0].char } })
    : today.reviewDue ? router.push({ pathname: '/game/[type]', params: { type: 'TEST', source: 'kanji', set: 'due', kanjiMode: 'meaning' } }) : router.push('/kanji');
  return <View style={styles.section}>
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>Bugungi kanji <Text style={[styles.sectionKanji, { color: k.link }]}>漢字</Text></Text>
      <Pressable accessibilityRole="button" onPress={() => router.push('/kanji')} hitSlop={6}><Text style={styles.sectionAction}>Kanji markazi →</Text></Pressable>
    </View>
    <LinearGradient colors={[k.soft, colors.surface, k.heroEnd]} locations={[0, 0.55, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.card, { borderColor: k.line }]}>
      <View style={styles.head}>
        <View style={styles.countBox}><Text style={[styles.count, { color: k.link }]}>{count}</Text><Text style={styles.countLabel}>KANJI</Text></View>
        <View style={styles.headText}><Text style={styles.title}>Bugungi dars · {today.level}</Text><Text style={styles.detail}>{detail}</Text></View>
      </View>
      {today.newChars.length ? <View style={styles.tiles}>
        {today.newChars.slice(0, 5).map(item => <View key={item.char} style={styles.tileCell}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${item.char} — ${item.meaning}`} onPress={() => router.push({ pathname: '/kanji/[char]', params: { char: item.char } })} style={({ pressed }) => [styles.tile, { borderColor: k.line }, pressed && styles.pressed]}>
            <Text style={styles.tileChar}>{item.char}</Text>
            <Text numberOfLines={1} style={styles.tileMeaning}>{item.meaning}</Text>
          </Pressable>
        </View>)}
      </View> : null}
      {level ? <View style={styles.progressRow}><View style={styles.progressTrack}><ProgressLine value={level.learned} total={level.total} /></View><Text style={[styles.progressText, { color: k.link }]}>{level.learned} / {level.total}</Text></View> : null}
      <Pressable accessibilityRole="button" onPress={start} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Text style={styles.buttonText}>{today.newChars.length ? 'Darsni boshlash' : today.reviewDue ? 'Takrorlashni boshlash' : 'Kanji markazi'}</Text>
        <Ionicons name="arrow-forward" size={17} color={colors.onPrimary} />
      </Pressable>
    </LinearGradient>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  pressed: { opacity: 0.7 },
  art: { width: '100%', height: 62, alignItems: 'center', justifyContent: 'flex-end' },
  artBox: { width: '85%', maxWidth: 70, height: 54, borderRadius: 15, borderWidth: 2 },
  paper: { position: 'absolute', top: 0, width: 46, height: 52, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }], shadowColor: '#505F31', shadowOpacity: 0.22, shadowOffset: { width: 0, height: 4 }, shadowRadius: 8, elevation: 3 },
  paperChar: { color: colors.text, fontSize: 30, lineHeight: 36, fontWeight: '600' },
  brush: { position: 'absolute', right: '18%', bottom: 6, width: 6, height: 34, borderRadius: 3, transform: [{ rotate: '28deg' }] },
  newBadge: { position: 'absolute', top: -8, right: -2, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 6 },
  newBadgeText: { color: '#FFFFFF', fontSize: 8, fontWeight: '900', letterSpacing: 0.5 },
  dueChip: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingLeft: 6, paddingRight: 9, borderRadius: 9, borderWidth: 1, backgroundColor: colors.surface, marginTop: 3 },
  dueGlyph: { width: 20, height: 20, borderRadius: 6, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  dueGlyphText: { color: colors.onPrimary, fontSize: 13, fontWeight: '600' },
  dueText: { color: colors.text, fontSize: 12, fontWeight: '800' },
  section: { gap: 12 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '900' },
  sectionKanji: { fontSize: 15, fontWeight: '600' },
  sectionAction: { color: colors.primary, fontSize: 11, fontWeight: '800' },
  card: { borderRadius: 22, borderWidth: 1, padding: 16, gap: 13 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  countBox: { paddingRight: 14, borderRightWidth: 1, borderRightColor: colors.border, alignItems: 'center', minWidth: 39 },
  count: { fontSize: 28, lineHeight: 31, fontWeight: '900' },
  countLabel: { color: colors.muted, fontSize: 10, letterSpacing: 1, fontWeight: '700' },
  headText: { flex: 1, gap: 3 },
  title: { color: colors.text, fontSize: 16, fontWeight: '900' },
  detail: { color: colors.secondary, fontSize: 12, lineHeight: 17 },
  tiles: { flexDirection: 'row', marginHorizontal: -3.5 },
  tileCell: { width: '20%', paddingHorizontal: 3.5 },
  tile: { height: 52, borderRadius: 13, borderWidth: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  tileChar: { color: colors.text, fontSize: 24, lineHeight: 27, fontWeight: '600' },
  tileMeaning: { color: colors.secondary, fontSize: 9, fontWeight: '700', maxWidth: '100%' },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progressTrack: { flex: 1 },
  progressText: { fontSize: 11, fontWeight: '800' },
  button: { minHeight: 44, borderRadius: 12, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonText: { color: colors.onPrimary, fontSize: 14, fontWeight: '800' },
});
