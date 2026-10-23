import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../components/app-background';
import { BackHeader } from '../components/back-header';
import { GhostButton } from '../components/ui';
import { COMING_SOON } from '../lib/companions';
import { useTheme, type ThemeColors } from '../lib/theme';

/** Placeholder for the "Suhbat" tab's fixed buttons until each feature ships. */
export default function ComingSoonScreen() {
  const { styles } = useTheme(createStyles);
  const { key } = useLocalSearchParams<{ key?: string }>();
  const item = COMING_SOON.find(entry => entry.key === key) ?? COMING_SOON[0];
  return <SafeAreaView edges={['top', 'bottom']} style={styles.root}><AppBackground /><BackHeader title={item.title} />
    <View style={styles.body}>
      <LinearGradient colors={item.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.badge}><Ionicons name={item.icon} size={46} color="#fff" /></LinearGradient>
      <View style={styles.pill}><Ionicons name="time-outline" size={13} color="#fff" /><Text style={styles.pillText}>TEZ ORADA</Text></View>
      <Text style={styles.title}>{item.title}</Text>
      <Text style={styles.detail}>{item.detail}</Text>
      <Text style={styles.note}>Bu bo‘lim ustida ishlayapmiz. Tayyor bo‘lishi bilan shu yerda ochiladi.</Text>
      <GhostButton title="Suhbatga qaytish" icon="arrow-back" onPress={() => router.back()} />
    </View>
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14, maxWidth: 480, width: '100%', alignSelf: 'center' },
  badge: { width: 104, height: 104, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 6, shadowColor: '#000', shadowOpacity: 0.2, shadowOffset: { width: 0, height: 10 }, shadowRadius: 20, elevation: 6 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.primaryDark },
  pillText: { color: '#fff', fontSize: 10, fontWeight: '900', letterSpacing: 1.5 },
  title: { color: colors.text, fontSize: 26, fontWeight: '900', textAlign: 'center' },
  detail: { color: colors.secondary, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  note: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginBottom: 8 },
});
