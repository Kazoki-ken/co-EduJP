import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, Tabs } from 'expo-router';
import { ActivityIndicator, Easing, StyleSheet, View } from 'react-native';
import IslandTabBar, { useReducedMotion } from '../../components/island-tab-bar';
import { useAuth } from '../../lib/auth';
import { FEATURES } from '../../lib/features';
import { useTheme, type ThemeColors } from '../../lib/theme';

export default function AppTabs() {
  const { colors, styles } = useTheme(createStyles);
  const { user, loading } = useAuth();
  const reducedMotion = useReducedMotion();
  if (loading) return <View style={styles.loading}><ActivityIndicator color={colors.primary} size="large" /></View>;
  if (!user) return <Redirect href="/" />;
  return <Tabs tabBar={props => <IslandTabBar {...props} reducedMotion={reducedMotion} />} screenOptions={{
    headerShown: false,
    tabBarActiveTintColor: colors.primaryDark,
    tabBarInactiveTintColor: colors.muted,
    animation: reducedMotion ? 'none' : 'shift',
    transitionSpec: { animation: 'timing', config: { duration: 240, easing: Easing.out(Easing.cubic) } },
    tabBarHideOnKeyboard: true,
  }}>
    <Tabs.Screen name="index" options={{ title: 'Bosh', tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'grid' : 'grid-outline'} size={22} color={color} /> }} />
    <Tabs.Screen name="dictionary" options={{ title: 'Lug‘at', tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'book' : 'book-outline'} size={22} color={color} /> }} />
    {/* Off: metro.config.js leaves lessons.tsx out of the bundle, so the screen is not declared. */}
    {FEATURES.studyMap && !FEATURES.darslar ? <Tabs.Screen name="lessons" options={{ title: 'Xarita', tabBarAccessibilityLabel: 'Topshiriqlar xaritasi' }} /> : null}
    {/* Darslar (Shorts and videos) takes the centre slot; metro.config.js drops it when off. */}
    {FEATURES.darslar ? <Tabs.Screen name="darslar" options={{ title: 'Video', tabBarAccessibilityLabel: 'Video: shorts va videolar' }} /> : null}
    <Tabs.Screen name="games" options={{ title: 'O‘yinlar', tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'game-controller' : 'game-controller-outline'} size={23} color={color} /> }} />
    <Tabs.Screen name="library" options={{ title: 'Lug‘atlarim', tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'library' : 'library-outline'} size={22} color={color} /> }} />
    <Tabs.Screen name="actions" options={{ href: null }} />
  </Tabs>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
});
