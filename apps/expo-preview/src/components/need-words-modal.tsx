import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme, type ThemeColors } from '../lib/theme';
import { PrimaryButton } from './ui';

/**
 * Shown when a game cannot start because too few words are saved — the first
 * thing most new learners run into. A friendly explanation with a way to the
 * dictionary instead of a red error line.
 */
export function NeedWordsModal({ message, onClose }: { message: string | null; onClose: () => void }) {
  const { colors, styles } = useTheme(createStyles);
  return <Modal visible={!!message} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <Pressable accessibilityLabel="Yopish" style={styles.backdrop} onPress={onClose} />
    <View style={styles.center} pointerEvents="box-none">
      <View style={styles.card}>
        <View style={styles.icon}><Ionicons name="book-outline" size={28} color={colors.primary} /></View>
        <Text style={styles.title}>Avval so‘z saqlang</Text>
        <Text style={styles.text}>{message}</Text>
        <PrimaryButton title="Lug‘atga o‘tish" icon="arrow-forward" onPress={() => { onClose(); router.push('/(tabs)/dictionary'); }} />
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.later}><Text style={styles.laterText}>Keyinroq</Text></Pressable>
      </View>
    </View>
  </Modal>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.45)' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 380, backgroundColor: colors.surface, borderRadius: 24, borderWidth: 1, borderColor: colors.border, padding: 22, gap: 12, alignItems: 'stretch' },
  icon: { alignSelf: 'center', width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceSoft },
  title: { color: colors.text, fontSize: 20, fontWeight: '900', textAlign: 'center' },
  text: { color: colors.secondary, fontSize: 14, lineHeight: 21, textAlign: 'center', marginBottom: 6 },
  later: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 14 },
  laterText: { color: colors.muted, fontSize: 14, fontWeight: '700' },
});
