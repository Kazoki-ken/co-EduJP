import { Stack, ThemeProvider as NavigationThemeProvider, DarkTheme, DefaultTheme, router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../lib/auth';
import { ThemeProvider } from '../lib/theme-provider';
import { useTheme } from '../lib/theme';
import { CourseProgressProvider } from '../lib/course-progress-provider';
import { FEATURES } from '../lib/features';
import { installAppErrorReporter, reportAppError } from '../lib/error-reporter';
import { UpdateGate } from '../components/update-gate';
import { PremiumSheetProvider } from '../components/premium-sheet';

installAppErrorReporter();

/**
 * Shown instead of a white screen when a screen crashes while rendering; the
 * crash goes to the admin "Xatolar" page.
 */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  useEffect(() => { reportAppError(error, 'screen'); }, [error]);
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14, backgroundColor: '#FFFFFF' }}>
    <Text style={{ fontSize: 20, fontWeight: '800', color: '#20251A' }}>Xatolik yuz berdi</Text>
    <Text style={{ fontSize: 14, color: '#4B5563', textAlign: 'center' }}>Biz bu haqda xabar oldik. Qayta urinib ko‘ring.</Text>
    <Pressable accessibilityRole="button" onPress={() => void retry()} style={{ paddingHorizontal: 22, paddingVertical: 12, borderRadius: 22, backgroundColor: '#9AAE47' }}>
      <Text style={{ fontWeight: '800', color: '#202817' }}>Qayta urinish</Text>
    </Pressable>
  </View>;
}

function RootNavigator() {
  const { colors, mode } = useTheme();
  const { user, loading } = useAuth();
  const userId = user?.id;
  const navigationTheme = useMemo(() => ({ ...(mode === 'dark' ? DarkTheme : DefaultTheme), colors: { ...(mode === 'dark' ? DarkTheme.colors : DefaultTheme.colors), background: colors.background, card: colors.surface, text: colors.text, border: colors.border, primary: colors.primary, notification: colors.primary } }), [mode, colors]);
  useEffect(() => {
    if (!userId || Platform.OS === 'web') return;
    let mounted = true, remove = () => {};
    import('expo-notifications').then(Notifications => {
      if (!mounted) return;
      Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
      const open = (response: { notification: { request: { content: { data?: Record<string, unknown> } } } }) => {
        if (FEATURES.videoLessons && response.notification.request.content.data?.route === '/lessons') router.push('/(tabs)/lessons');
      };
      const previous = Notifications.getLastNotificationResponse(); if (previous) open(previous);
      const listener = Notifications.addNotificationResponseReceivedListener(open);
      remove = () => listener.remove();
    }).catch(() => {});
    return () => { mounted = false; remove(); };
  }, [userId]);
  // Restore the account before evaluating protected routes on a reload/deep link.
  if (loading) return <><StatusBar style={mode === 'dark' ? 'light' : 'dark'} /><View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.primary} /></View></>;
  return <NavigationThemeProvider value={navigationTheme}><StatusBar animated style={mode === 'dark' ? 'light' : 'dark'} /><Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: colors.background } }}>
    <Stack.Screen name="index" />
    <Stack.Protected guard={!user}>
      <Stack.Screen name="welcome" />
      <Stack.Screen name="register-phone" />
    </Stack.Protected>
    <Stack.Protected guard={!!user && !!user.googleProfilePending}>
      <Stack.Screen name="complete-google-profile" />
    </Stack.Protected>
    <Stack.Protected guard={!!user && !user.googleProfilePending}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="search" options={{ animation: 'fade', animationDuration: 220 }} />
      <Stack.Screen name="chat" />
      <Stack.Screen name="companion/[id]" />
      <Stack.Screen name="companion-favorites" />
      {/* Sections switched off in features.ts are also left out of the bundle by
          metro.config.js (Apple 2.5.19), so their screens are not declared at all. */}
      {FEATURES.comingSoon ? <Stack.Screen name="coming-soon" /> : null}
      <Stack.Screen name="ai-terms" />
      <Stack.Screen name="change-password" />
      <Stack.Screen name="delete-account" />
      <Stack.Screen name="jlpt" />
      <Stack.Screen name="jlpt-test/[id]" />
      <Stack.Screen name="jlpt-review/[id]" />
      <Stack.Screen name="leaderboard" />
      {FEATURES.premium ? <Stack.Screen name="premium" /> : null}
      {FEATURES.videoLessons ? <Stack.Screen name="video-course" /> : null}
      {FEATURES.videoLessons ? <Stack.Screen name="video-lesson/[id]" /> : null}
      {FEATURES.videoLessons ? <Stack.Screen name="lesson-section/[id]/[section]" /> : null}
      {FEATURES.videoLessons ? <Stack.Screen name="course-reminders" /> : null}
      <Stack.Screen name="profile" />
      <Stack.Screen name="profile-appearance" />
      <Stack.Screen name="saved-words" />
      <Stack.Screen name="blocked-users" />
      <Stack.Screen name="tools" />
      <Stack.Screen name="tools/kana" />
      <Stack.Screen name="tools/pomodoro" />
      <Stack.Screen name="study-plan" />
      <Stack.Screen name="study-notes" />
      <Stack.Screen name="word/[id]" />
      <Stack.Screen name="book/[id]" />
      <Stack.Screen name="topic/[id]" />
      <Stack.Screen name="community-user/[username]" />
      <Stack.Screen name="community-topic/[id]" />
      <Stack.Screen name="community-book/[id]" />
      <Stack.Screen name="my-book/[id]" />
      <Stack.Screen name="my-topic/[id]" />
      <Stack.Screen name="new-topic" />
      <Stack.Screen name="edit-topic" />
      <Stack.Screen name="game/[type]" />
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="first-lesson" />
    </Stack.Protected>
    <Stack.Protected guard={user?.role === 'ADMIN' && !user.googleProfilePending}><Stack.Screen name="admin-profile-gif" /></Stack.Protected>
  </Stack></NavigationThemeProvider>;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
      <AuthProvider>
        <UpdateGate><CourseProgressProvider><PremiumSheetProvider><RootNavigator /></PremiumSheetProvider></CourseProgressProvider></UpdateGate>
      </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
