import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { feedbackColors, useTheme, type ThemeColors } from '../../lib/theme';
import { GhostButton, PrimaryButton } from '../ui';

const foxGood = require('../../../assets/mascot/fox-v1/fox-encourage-v1.png');
const foxCelebrate = require('../../../assets/mascot/fox-v1/fox-celebrate-v1.png');

export interface GameResultItem {
  key: string;
  /** The kanji or the word shown in the coloured tile. */
  glyph: string;
  /** The expected answer. */
  answer: string;
  correct: boolean;
  /** Set when this answer moved the SRS level. */
  srs?: { from: number; to: number };
  onPress?: () => void;
}

/** The one end screen of every game (docs/GAMES_UNIFIED.md); the screen keeps its top bar above it. */
export function GameResultView({ gameName, correct, total, subtitle, items, extra, note, badges, onRestart, onClose }: {
  gameName: string; correct: number; total: number; subtitle: string;
  items: GameResultItem[];
  /** Arcade games: score/combo and record card. */
  extra?: ReactNode;
  note?: string;
  badges?: { id: string; name: string }[];
  onRestart: () => void;
  onClose: () => void;
}) {
  const { colors, styles } = useTheme(createStyles);
  const f = feedbackColors(colors);
  const perfect = total > 0 && correct >= total;
  return <View style={styles.root} testID="game-result">
    <View style={styles.summary}>
      <Image source={perfect ? foxCelebrate : foxGood} contentFit="contain" style={styles.fox} accessible={false} />
      <Text accessibilityRole="header" style={styles.title}>{perfect ? 'Barakalla!' : `${gameName} tugadi`}</Text>
      <Text style={styles.score}>{correct} / {total} to‘g‘ri</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
    {extra ? <View style={styles.card}>{extra}</View> : null}
    {items.length ? <View style={styles.list}>
      {items.map((item, index) => <Pressable key={item.key} accessibilityRole={item.onPress ? 'button' : undefined} accessibilityLabel={`${item.glyph} — ${item.answer}, ${item.correct ? 'to‘g‘ri' : 'xato'}`} disabled={!item.onPress} onPress={item.onPress}
        style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}>
        <View style={[styles.tile, { backgroundColor: item.correct ? f.okBg : f.errBg }]}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.glyph, [...item.glyph].length > 1 && styles.glyphWord]}>{item.glyph}</Text>
        </View>
        <View style={styles.rowText}>
          <Text numberOfLines={2} style={styles.answer}>{item.answer}</Text>
          <Text style={styles.meta}>{item.correct ? 'to‘g‘ri' : 'xato'}{item.srs ? ` · SRS ${item.srs.from} → ${item.srs.to}` : ''}</Text>
        </View>
        <Ionicons name={item.correct ? 'checkmark-circle' : 'close-circle'} size={22} color={item.correct ? f.ok : f.err} />
      </Pressable>)}
    </View> : null}
    {note ? <Text style={styles.note}>{note}</Text> : null}
    {badges?.length ? <View style={styles.badges}>{badges.map(badge => <View key={badge.id} style={styles.badge}>
      <Ionicons name="ribbon-outline" size={14} color={colors.primary} /><Text style={styles.badgeText}>{badge.name}</Text>
    </View>)}</View> : null}
    <PrimaryButton title="Yana bir marta" icon="refresh" onPress={onRestart} />
    <GhostButton title="Yopish" onPress={onClose} />
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { gap: 18, paddingTop: 4 },
  summary: { alignItems: 'center', gap: 6, paddingVertical: 6 },
  fox: { width: 120, height: 120 },
  title: { color: colors.text, fontSize: 20, fontWeight: '900', textAlign: 'center' },
  score: { color: colors.primary, fontSize: 26, fontWeight: '900' },
  subtitle: { color: colors.secondary, fontSize: 12, textAlign: 'center' },
  card: { borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingVertical: 18, paddingHorizontal: 14, alignItems: 'center' },
  list: { borderRadius: 20, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', backgroundColor: colors.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  pressed: { opacity: 0.7 },
  tile: { minWidth: 44, maxWidth: 104, height: 44, paddingHorizontal: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  glyph: { color: colors.text, fontSize: 26, fontWeight: '600' },
  glyphWord: { fontSize: 16, fontWeight: '700' },
  rowText: { flex: 1, minWidth: 0, gap: 3 },
  answer: { color: colors.text, fontSize: 15, fontWeight: '800' },
  meta: { color: colors.secondary, fontSize: 12 },
  note: { color: colors.secondary, fontSize: 12, textAlign: 'center', marginTop: -8 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  badge: { minHeight: 32, paddingHorizontal: 12, borderRadius: 17, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 6 },
  badgeText: { color: colors.text, fontSize: 12, fontWeight: '800' },
});
