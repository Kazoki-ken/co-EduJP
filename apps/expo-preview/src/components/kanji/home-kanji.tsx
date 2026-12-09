import { StyleSheet, Text, View } from 'react-native';
import { kanjiColors } from '../../lib/kanji';
import { useTheme, type ThemeColors } from '../../lib/theme';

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

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  art: { width: '100%', height: 62, alignItems: 'center', justifyContent: 'flex-end' },
  artBox: { width: '85%', maxWidth: 70, height: 54, borderRadius: 15, borderWidth: 2 },
  paper: { position: 'absolute', top: 0, width: 46, height: 52, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }], shadowColor: '#505F31', shadowOpacity: 0.22, shadowOffset: { width: 0, height: 4 }, shadowRadius: 8, elevation: 3 },
  paperChar: { color: colors.text, fontSize: 30, lineHeight: 36, fontWeight: '600' },
  brush: { position: 'absolute', right: '18%', bottom: 6, width: 6, height: 34, borderRadius: 3, transform: [{ rotate: '28deg' }] },
  newBadge: { position: 'absolute', top: -8, right: -2, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 6 },
  newBadgeText: { color: '#FFFFFF', fontSize: 8, fontWeight: '900', letterSpacing: 0.5 },
});
