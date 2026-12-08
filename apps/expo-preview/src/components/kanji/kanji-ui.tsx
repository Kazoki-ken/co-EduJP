import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { KANJI_CREDIT, KANJI_STATE_LABEL, kanjiColors, type KanjiBrief, type KanjiColors } from '../../lib/kanji';
import { radius, useTheme, type ThemeColors } from '../../lib/theme';
import { BackButton as AppBackButton, CloseButton, RoundIconButton } from '../ui';

/** A kanji drawn from its KanjiVG strokes (viewBox 0 0 109 109 unless cropped to a part). */
export function KanjiGlyph({ paths, size, color, strokeWidth = 4.2, viewBox = '0 0 109 109', grid, label }: {
  paths: string[]; size: number; color: string; strokeWidth?: number; viewBox?: string; grid?: string; label?: string;
}) {
  // The label sits on a View: react-native-svg passes `accessible` to the DOM on web, which React rejects.
  return <View accessible={!!label} accessibilityLabel={label} accessibilityRole={label ? 'image' : undefined} style={{ width: size, height: size }}>
    <Svg width={size} height={size} viewBox={viewBox}>
      {grid ? <Path d="M54.5 6V103M6 54.5H103" stroke={grid} strokeWidth={0.8} strokeDasharray="3 3" fill="none" /> : null}
      <G fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
        {paths.map((d, index) => <Path key={index} d={d} />)}
      </G>
    </Svg>
  </View>;
}

/** Round 44 pt header button (back, close, bookmark…). */
export function RoundButton({ icon, label, onPress, active = false, color }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; active?: boolean; color?: string }) {
  return <RoundIconButton icon={icon} label={label} onPress={onPress} active={active} color={color} />;
}

/** The app-wide round back/close button (components/ui). */
export const BackButton = ({ label = 'Orqaga', icon = 'arrow-back' }: { label?: string; icon?: 'arrow-back' | 'close' }) =>
  icon === 'close' ? <CloseButton label={label} /> : <AppBackButton label={label} />;

/** Back button and a breadcrumb line, as on the category and list screens. */
export function CrumbHeader({ crumb, right }: { crumb: string; right?: ReactNode }) {
  const { styles } = useTheme(createStyles);
  return <View style={styles.crumbRow}><BackButton /><Text numberOfLines={1} style={styles.crumb}>{crumb}</Text>{right}</View>;
}

export function LevelBadge({ level, style }: { level: string; style?: StyleProp<ViewStyle> }) {
  const { styles } = useTheme(createStyles);
  return <View style={[styles.levelBadge, style]}><Text style={styles.levelBadgeText}>{level}</Text></View>;
}

export function Chip({ label, active, onPress, glyph }: { label: string; active: boolean; onPress: () => void; glyph?: string }) {
  const { styles } = useTheme(createStyles);
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}>
    {glyph ? <Text style={[styles.chipGlyph, active && styles.chipTextActive]}>{glyph}</Text> : null}
    <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
  </Pressable>;
}

export function ProgressLine({ value, total, height = 7 }: { value: number; total: number; height?: number }) {
  const { colors } = useTheme();
  const k = kanjiColors(colors);
  const pct = total > 0 ? Math.min(100, Math.max(0, (value / total) * 100)) : 0;
  return <View style={{ height, borderRadius: height / 2, backgroundColor: k.chip, overflow: 'hidden' }}>
    <View style={{ height, width: `${pct}%`, borderRadius: height / 2, backgroundColor: colors.primary }} />
  </View>;
}

export type MessageTone = 'info' | 'ok' | 'err';
export function StatusMessage({ message, tone }: { message: string; tone: MessageTone }) {
  const { colors, styles } = useTheme(createStyles);
  const k = kanjiColors(colors);
  const look = tone === 'ok' ? [k.okBg, k.okBorder, k.ok, colors.text] : tone === 'err' ? [k.errBg, k.errBorder, k.err, k.errText] : [k.soft, k.softBorder, colors.primary, colors.text];
  return <View accessibilityLiveRegion="polite" style={[styles.message, { backgroundColor: look[0], borderColor: look[1] }]}>
    <View style={[styles.messageDot, { backgroundColor: look[2] }]} />
    <Text style={[styles.messageText, { color: look[3] }]}>{message}</Text>
  </View>;
}

export function KanjiCredit() {
  const { styles } = useTheme(createStyles);
  return <Text style={styles.credit}>{KANJI_CREDIT}</Text>;
}

export function tileLook(k: KanjiColors, colors: ThemeColors, state: KanjiBrief['state']): ViewStyle {
  if (state === 'learned') return { backgroundColor: k.learned, borderColor: k.learnedBorder };
  if (state === 'learning') return { backgroundColor: k.soft, borderColor: k.learningBorder };
  return { backgroundColor: colors.surface, borderColor: k.divider };
}

/** A kanji square with its meaning, coloured by learning state (hub grid). */
export function KanjiTile({ item, onPress, height = 66, fontSize = 28 }: { item: Pick<KanjiBrief, 'char' | 'meaning' | 'state'>; onPress: () => void; height?: number; fontSize?: number }) {
  const { colors, styles } = useTheme(createStyles);
  const k = kanjiColors(colors);
  return <Pressable accessibilityRole="button" accessibilityLabel={`${item.char} — ${item.meaning}, ${KANJI_STATE_LABEL[item.state]}`} onPress={onPress} style={({ pressed }) => [styles.tile, { height }, tileLook(k, colors, item.state), pressed && styles.pressed]}>
    {item.state === 'learned' ? <View style={styles.tileCheck}><Ionicons name="checkmark" size={11} color={k.link} /></View> : null}
    {item.state === 'learning' ? <View style={[styles.tileDot, { backgroundColor: colors.primary }]} /> : null}
    <Text style={[styles.tileChar, { fontSize, lineHeight: fontSize + 4 }]}>{item.char}</Text>
    <Text numberOfLines={1} style={styles.tileMeaning}>{item.meaning}</Text>
  </Pressable>;
}

/** A row with a kanji box, meaning, romaji and an optional meta line (lists, search, word page). */
export function KanjiRow({ item, onPress, meta, highlight = false, first = false, trailing, boxSize = 52 }: {
  item: Pick<KanjiBrief, 'char' | 'meaning' | 'romaji'>; onPress: () => void; meta?: string; highlight?: boolean; first?: boolean; trailing?: ReactNode; boxSize?: number;
}) {
  const { colors, styles } = useTheme(createStyles);
  const k = kanjiColors(colors);
  return <Pressable accessibilityRole="button" accessibilityLabel={`${item.char} — ${item.meaning}`} onPress={onPress} style={({ pressed }) => [styles.row, !first && { borderTopWidth: 1, borderTopColor: k.divider }, highlight && { backgroundColor: k.soft }, pressed && styles.pressed]}>
    <View style={[styles.rowBox, { width: boxSize, height: boxSize }, highlight ? { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.primary } : { backgroundColor: k.soft }]}>
      <Text style={[styles.rowChar, { fontSize: Math.round(boxSize * 0.62) }]}>{item.char}</Text>
    </View>
    <View style={styles.rowText}>
      <Text numberOfLines={1} style={styles.rowMeaning}>{item.meaning}</Text>
      <Text numberOfLines={1} style={styles.rowRomaji}>{item.romaji}</Text>
      {meta ? <Text numberOfLines={1} style={[styles.rowMeta, highlight && { color: k.link }]}>{meta}</Text> : null}
    </View>
    {trailing ?? <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
  </Pressable>;
}

const createStyles = (colors: ThemeColors) => {
  const k = kanjiColors(colors);
  return StyleSheet.create({
    pressed: { opacity: 0.7 },
    
    crumbRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    crumb: { flex: 1, color: colors.secondary, fontSize: 13, fontWeight: '700' },
    levelBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: colors.primary },
    levelBadgeText: { color: colors.onPrimary, fontSize: 12, fontWeight: '900' },
    chip: { minHeight: 32, paddingHorizontal: 11, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 5 },
    chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { color: colors.secondary, fontSize: 11, fontWeight: '800' },
    chipGlyph: { color: colors.secondary, fontSize: 13, fontWeight: '700' },
    chipTextActive: { color: colors.onPrimary },
    message: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, borderWidth: 1 },
    messageDot: { width: 8, height: 8, borderRadius: 4 },
    messageText: { flex: 1, fontSize: 14, lineHeight: 19, fontWeight: '700' },
    credit: { color: colors.muted, fontSize: 10, lineHeight: 14, textAlign: 'center' },
    tile: { position: 'relative', borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 3 },
    tileCheck: { position: 'absolute', top: 4, right: 4, width: 15, height: 15, borderRadius: 8, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
    tileDot: { position: 'absolute', top: 7, right: 7, width: 7, height: 7, borderRadius: 4 },
    tileChar: { color: colors.text, fontWeight: '600' },
    tileMeaning: { color: colors.secondary, fontSize: 10, lineHeight: 12, fontWeight: '700', maxWidth: '100%' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: colors.surface },
    rowBox: { borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    rowChar: { color: colors.text, fontWeight: '600' },
    rowText: { flex: 1, minWidth: 0, gap: 2 },
    rowMeaning: { color: colors.text, fontSize: 15, fontWeight: '800' },
    rowRomaji: { color: colors.secondary, fontSize: 12 },
    rowMeta: { color: colors.muted, fontSize: 11, fontWeight: '700' },
    listBox: { borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
    soft: { backgroundColor: k.soft },
  });
};

/** Bordered rounded container for KanjiRow lists. */
export function RowList({ children }: { children: ReactNode }) {
  const { styles } = useTheme(createStyles);
  return <View style={styles.listBox}>{children}</View>;
}
