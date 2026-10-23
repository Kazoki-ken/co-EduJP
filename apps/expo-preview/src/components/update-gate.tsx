import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Linking, Platform, Text, View } from 'react-native';
import { apiBaseUrl } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { PrimaryButton } from './ui';

const CURRENT = Constants.expoConfig?.version ?? '0.0.0';
const PLAY_URL = 'https://play.google.com/store/apps/details?id=uz.edujp.app';

/** "1.0.10" > "1.0.9": compares dotted numbers part by part. */
export function isOlderVersion(current: string, minimum: string): boolean {
  const a = current.split('.').map((part) => parseInt(part, 10) || 0);
  const b = minimum.split('.').map((part) => parseInt(part, 10) || 0);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) < (b[i] ?? 0);
  }
  return false;
}

/**
 * Forced update. The admin sets a minimum version per platform; an older app
 * shows only this screen, with a store link, until it is updated. Checked on
 * start, every minute and whenever the app comes back to the foreground. If
 * the server is unreachable the app is not blocked.
 *
 * It also shows the maintenance notice the web app shows: while an admin has
 * the site closed ("texnik ko'rik"), learners see one calm screen instead of
 * an error in every section. Admins keep the whole app.
 */
export function UpdateGate({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [storeUrl, setStoreUrl] = useState<string | null>(null);
  const [outdated, setOutdated] = useState(false);
  const [maintenance, setMaintenance] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkNow, setCheckNow] = useState<() => Promise<void>>(() => async () => {});

  useEffect(() => {
    if (!apiBaseUrl()) return;
    let active = true;
    const check = async () => {
      try {
        const response = await fetch(`${apiBaseUrl()}/config/public`);
        if (!response.ok) return;
        const config = await response.json() as Record<string, string | undefined>;
        if (!active) return;
        setMaintenance(config.maintenance_mode === 'on' ? config.maintenance_message?.trim() || 'Ilovada texnik ko‘rik ketyapti. Birozdan so‘ng qayta urinib ko‘ring.' : null);
        if (Platform.OS === 'web') return;
        const minimum = (Platform.OS === 'ios' ? config.app_min_version_ios : config.app_min_version_android)?.trim();
        setOutdated(!!minimum && isOlderVersion(CURRENT, minimum));
        setStoreUrl(Platform.OS === 'ios' ? config.app_store_url_ios?.trim() || null : config.app_store_url_android?.trim() || PLAY_URL);
      } catch { /* offline: never lock the learner out */ }
    };
    setCheckNow(() => check);
    void check();
    const timer = setInterval(() => { if (AppState.currentState === 'active') void check(); }, 60_000);
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') void check(); });
    return () => { active = false; clearInterval(timer); subscription.remove(); };
  }, []);

  // Signed-out screens stay open so an admin can still sign in during maintenance.
  if (maintenance && user && user.role !== 'ADMIN') {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 16, backgroundColor: colors.background }}>
      <Ionicons name="construct-outline" size={54} color={colors.primary} />
      <Text style={{ fontSize: 22, fontWeight: '900', color: colors.text, textAlign: 'center' }}>Texnik ko‘rik</Text>
      <Text style={{ fontSize: 14, lineHeight: 21, color: colors.secondary, textAlign: 'center' }}>{maintenance}</Text>
      <View style={{ alignSelf: 'stretch' }}><PrimaryButton title="Qayta tekshirish" icon="refresh" busy={checking} onPress={() => { setChecking(true); void checkNow().finally(() => setChecking(false)); }} /></View>
    </View>;
  }
  if (!outdated) return <>{children}</>;
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 16, backgroundColor: colors.background }}>
    <Ionicons name="rocket-outline" size={54} color={colors.primary} />
    <Text style={{ fontSize: 22, fontWeight: '900', color: colors.text, textAlign: 'center' }}>Yangi versiya chiqdi</Text>
    <Text style={{ fontSize: 14, lineHeight: 21, color: colors.secondary, textAlign: 'center' }}>
      Davom etish uchun ilovani yangilang. Yangilanishda muhim tuzatishlar bor. Hisobingiz va natijalaringiz saqlanib qoladi.
    </Text>
    <Text style={{ fontSize: 12, color: colors.muted }}>Sizdagi versiya: {CURRENT}</Text>
    {storeUrl ? <View style={{ alignSelf: 'stretch' }}><PrimaryButton title={Platform.OS === 'ios' ? 'App Store’da yangilash' : 'Google Play’da yangilash'} icon="download-outline" onPress={() => void Linking.openURL(storeUrl)} /></View> : null}
  </View>;
}
