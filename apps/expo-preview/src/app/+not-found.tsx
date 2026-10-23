import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CenterState } from '../components/ui';
import { useTheme, type ThemeColors } from '../lib/theme';

/**
 * Shown for any link the app does not know — an old notification, a mistyped
 * deep link — instead of Expo Router's English "Unmatched Route" page.
 */
export default function NotFoundScreen() {
  const { styles } = useTheme(createStyles);
  return <SafeAreaView style={styles.root}>
    <View style={styles.center}>
      <CenterState
        icon="compass-outline"
        title="Sahifa topilmadi"
        detail="Bu havola eskirgan yoki noto‘g‘ri. Bosh sahifaga qayting."
        action="Bosh sahifaga"
        onAction={() => router.replace('/')}
      />
    </View>
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, justifyContent: 'center', padding: 24 },
});
