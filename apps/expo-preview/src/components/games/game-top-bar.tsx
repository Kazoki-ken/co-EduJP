import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme, type ThemeColors } from '../../lib/theme';
import { CloseButton } from '../ui';
import { GameProgressBar } from './game-progress-bar';

export type GameTopBarChip =
  | { kind: 'score'; value: number; label?: string }
  | { kind: 'time'; seconds: number }
  | { kind: 'text'; value: string; label?: string };

export const formatGameTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/**
 * The one top bar of every game (docs/GAMES_UNIFIED.md):
 * [ × ]  ━━━━ progress ━━━━  [ sound ] [ ★ 3 ]
 */
export function GameTopBar({ done, total, chip, sound, onClose, closeLabel = 'O‘yinni yopish' }: {
  done: number; total: number;
  chip?: GameTopBarChip;
  sound?: { muted: boolean; onToggle: () => void };
  onClose?: () => void;
  closeLabel?: string;
}) {
  const { colors, styles } = useTheme(createStyles);
  return <View style={styles.bar}>
    <CloseButton label={closeLabel} onPress={onClose} />
    <View style={styles.progress}><GameProgressBar completed={done} total={total || 1} height={8} /></View>
    {sound ? <Pressable
      accessibilityRole="button"
      accessibilityLabel={sound.muted ? 'Ovoz effektlarini yoqish' : 'Ovoz effektlarini o‘chirish'}
      accessibilityState={{ selected: !sound.muted }}
      hitSlop={6}
      onPress={sound.onToggle}
      style={({ pressed }) => [styles.chip, styles.soundChip, pressed && styles.pressed]}
    ><Ionicons name={sound.muted ? 'volume-mute' : 'volume-high'} size={16} color={sound.muted ? colors.muted : colors.primary} /></Pressable> : null}
    {chip?.kind === 'score' ? <View accessibilityLabel={`${chip.label ?? 'To‘g‘ri javoblar'}: ${chip.value}`} style={styles.chip}>
      <Ionicons name="star" size={14} color={colors.primary} /><Text style={styles.chipText}>{chip.value}</Text>
    </View> : chip?.kind === 'time' ? <View accessibilityLabel={`Vaqt: ${formatGameTime(chip.seconds)}`} style={styles.chip}>
      <Ionicons name="time-outline" size={14} color={colors.secondary} /><Text style={styles.chipText}>{formatGameTime(chip.seconds)}</Text>
    </View> : chip?.kind === 'text' ? <View accessibilityLabel={chip.label} style={styles.chip}><Text style={styles.chipText}>{chip.value}</Text></View> : null}
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  progress: { flex: 1, flexDirection: 'row' },
  chip: { height: 32, minWidth: 32, paddingHorizontal: 10, borderRadius: 17, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  soundChip: { marginRight: -4 },
  chipText: { color: colors.text, fontSize: 13, fontWeight: '800' },
  pressed: { opacity: 0.7 },
});
