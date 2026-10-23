import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { AuthEntry } from '../components/auth-entry';
import { CenterState } from '../components/ui';
import { useAuth } from '../lib/auth';
import { accountEntryRoute } from '../lib/account-entry';
import { useTheme } from '../lib/theme';
import { hasSeenWelcome } from '../lib/welcome';

export default function EntryScreen() {
  const { colors } = useTheme();
  const { user, loading, connectionError, retryRestore } = useAuth();
  const [seenWelcome, setSeenWelcome] = useState<boolean | null>(null);
  useEffect(() => { let active = true; void hasSeenWelcome().then(seen => { if (active) setSeenWelcome(seen); }); return () => { active = false; }; }, []);
  if (loading || (!user && seenWelcome === null)) return <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.primary} size="large" /></View>;
  if (connectionError) return <View style={{ flex: 1, backgroundColor: colors.background }}><CenterState title="Serverga ulanib bo‘lmadi" detail={connectionError} action="Qayta urinish" onAction={() => void retryRestore()} /></View>;
  if (user) return <Redirect href={accountEntryRoute(user)} />;
  if (!seenWelcome) return <Redirect href="/welcome" />;
  return <AuthEntry />;
}
