import { Linking, StyleSheet, Text } from 'react-native';
import { useTheme, type ThemeColors } from '../lib/theme';

const PRIVACY_URL = 'https://edujp.uz/privacy.html';
const TERMS_URL = 'https://edujp.uz/terms.html';

/** Continuing signs the learner up, so the notice states the agreement instead of asking for a tick. */
export function ConsentNotice() {
  const { styles } = useTheme(createStyles);

  return <Text style={styles.notice}>
    Davom etsangiz,{' '}
    <Text accessibilityRole="link" onPress={() => void Linking.openURL(TERMS_URL)} style={styles.link}>Foydalanish shartlari</Text>
    {' '}va{' '}
    <Text accessibilityRole="link" onPress={() => void Linking.openURL(PRIVACY_URL)} style={styles.link}>Maxfiylik siyosati</Text>
    ga rozi bo‘lasiz.
  </Text>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  notice: { color: colors.muted, fontSize: 11, lineHeight: 17, textAlign: 'center' },
  link: { color: colors.secondary, fontWeight: '600', textDecorationLine: 'underline' },
});
