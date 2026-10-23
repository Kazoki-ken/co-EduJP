import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme, type ThemeColors } from '../lib/theme';

export function BackHeader({ title, action }: { title: string; action?: ReactNode }) {
  const { colors, styles } = useTheme(createStyles);
  return <View style={styles.row}>
    <Pressable accessibilityRole="button" accessibilityLabel="Orqaga" onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={22} color={colors.text} /></Pressable>
    <Text style={styles.title} numberOfLines={1}>{title}</Text>
    {action}
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 8 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, color: colors.text, fontWeight: '800', fontSize: 18 },
});
