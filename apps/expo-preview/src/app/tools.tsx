import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BackHeader } from '../components/back-header';
import { Screen, Title } from '../components/ui';
import { FEATURES } from '../lib/features';
import { radius, useTheme, type ThemeColors, themeColor } from '../lib/theme';

const tools = [
  { title: 'Pomodoro', detail: 'Diqqat bilan o‘rganish uchun taymer', icon: 'timer-outline' as const, href: '/tools/pomodoro' as const },
  { title: 'Kana jadvali', detail: 'Hiragana va katakanani yodlang', icon: 'grid-outline' as const, href: '/tools/kana' as const },
  { title: 'Kanji', detail: 'Yozilish tartibi, o‘qilishi va testlar', icon: 'brush-outline' as const, href: '/kanji' as const },
].filter(tool => tool.href !== '/kanji' || FEATURES.kanji);

export default function ToolsScreen() {
  const { colors, styles } = useTheme(createStyles);
  return <Screen decorative><BackHeader title="Uskunalar" /><Title subtitle="Yapon tilini har kuni qulayroq o‘rganing">O‘rganish vositalari</Title>
    {tools.map((tool) => <Pressable key={tool.href} onPress={() => router.push(tool.href)} style={styles.row}>
      <View style={styles.icon}><Ionicons name={tool.icon} color={colors.primary} size={24} /></View>
      <View style={{ flex: 1 }}><Text style={styles.name}>{tool.title}</Text><Text style={styles.detail}>{tool.detail}</Text></View>
      <Ionicons name="chevron-forward" color={colors.muted} size={20} />
    </Pressable>)}
  </Screen>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border }, icon: { width: 46, height: 46, borderRadius: 14, backgroundColor: themeColor(colors, '#3C2421'), alignItems: 'center', justifyContent: 'center' }, name: { color: colors.text, fontSize: 16, fontWeight: '800' }, detail: { color: colors.secondary, fontSize: 12, marginTop: 3 } });
