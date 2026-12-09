import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme, type ThemeColors } from '../lib/theme';
import { BackButton } from './ui';

export function BackHeader({ title, action }: { title: string; action?: ReactNode }) {
  const { styles } = useTheme(createStyles);
  return <View style={styles.row}>
    <BackButton />
    <Text style={styles.title} numberOfLines={1}>{title}</Text>
    {action}
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  title: { flex: 1, color: colors.text, fontWeight: '800', fontSize: 18 },
});
