import { AppBackground } from '../components/app-background';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader } from '../components/back-header';
import { Notice } from '../components/ui';
import { AppleAuthButton } from '../components/apple-auth-button';
import { getAppleProof } from '../lib/apple-signin';
import { api, apiBaseUrl, jsonBody } from '../lib/api';
import { useAuth } from '../lib/auth';
import { radius, useTheme, type ThemeColors } from '../lib/theme';

const SUPPORT_EMAIL = 'kazokiken@gmail.com';

type IconName = ComponentProps<typeof Ionicons>['name'];

export default function SettingsScreen() {
  const { colors, styles, mode, setMode, storageError } = useTheme(createStyles);
  const { user, refreshUser } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Help contact from the admin settings; the default until the server answers.
  const [telegram, setTelegram] = useState('kzk_exe');
  useEffect(() => {
    if (!apiBaseUrl()) return;
    fetch(`${apiBaseUrl()}/config/public`).then((r) => r.json()).then((cfg: { support_telegram?: string }) => {
      const handle = (cfg.support_telegram ?? '').trim().replace(/^https?:\/\//, '').replace(/^t\.me\//, '').replace(/^@/, '').replace(/[^A-Za-z0-9_]/g, '');
      if (handle) setTelegram(handle);
    }).catch(() => {});
  }, []);

  async function connectApple() {
    if (busy) return; setBusy(true); setError('');
    try {
      const proof = await getAppleProof('LINK'); if (!proof) return;
      await api('/auth/apple/link', { ...jsonBody(proof), timeoutMs: 60000 }); await refreshUser();
      Alert.alert('Apple hisobi ulandi', 'Endi shu Apple hisobi orqali ham KitsuGO’ga kirishingiz mumkin.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Apple hisobini ulab bo‘lmadi.'); }
    finally { setBusy(false); }
  }

  const link = (icon: IconName, title: string, url: string, testID?: string) => <Row testID={testID} icon={icon} title={title} trailing="open-outline" role="link" onPress={() => void Linking.openURL(url)} />;

  function Row({ icon, title, onPress, trailing = 'chevron-forward', role = 'button', danger, testID }: { icon: IconName; title: string; onPress: () => void; trailing?: IconName; role?: 'button' | 'link'; danger?: boolean; testID?: string }) {
    return <Pressable testID={testID} accessibilityRole={role} onPress={onPress} style={({ pressed }) => [styles.row, danger && styles.dangerRow, pressed && { opacity: 0.75 }]}>
      <Ionicons name={icon} size={21} color={danger ? colors.danger : colors.primary} />
      <Text style={[styles.rowText, danger && { color: colors.danger }]}>{title}</Text>
      <Ionicons name={trailing} size={18} color={danger ? colors.danger : colors.muted} />
    </Pressable>;
  }

  return <SafeAreaView edges={['top']} style={styles.root}><AppBackground /><BackHeader title="Sozlamalar" /><ScrollView contentContainerStyle={styles.content}>
    {error ? <Notice message={error} /> : null}

    <Section title="Ko‘rinish" styles={styles}>
      <View testID="appearance-control" style={styles.appearance}>
        <View style={styles.appearanceLabel}><Ionicons name={mode === 'light' ? 'sunny-outline' : 'moon-outline'} size={22} color={colors.primary} /><Text style={styles.rowText}>Rejim</Text></View>
        <View accessibilityRole="radiogroup" accessibilityLabel="Kun va tun rejimi" style={styles.modeOptions}>
          {([{ value: 'light', label: 'Kun', icon: 'sunny-outline' }, { value: 'dark', label: 'Tun', icon: 'moon-outline' }] as const).map(option => <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={`${option.label} rejimi`} aria-checked={mode === option.value} accessibilityState={{ checked: mode === option.value }} onPress={() => setMode(option.value)} style={({ pressed }) => [styles.modeButton, mode === option.value && styles.modeActive, pressed && { opacity: 0.75 }]}><Ionicons name={option.icon} size={17} color={mode === option.value ? colors.onPrimary : colors.secondary} /><Text style={[styles.modeText, mode === option.value && styles.modeActiveText]}>{option.label}</Text></Pressable>)}
        </View>
      </View>
      {storageError ? <Notice message={storageError} /> : null}
    </Section>

    <Section title="Hisob" styles={styles}>
      {!user?.hasAppleLogin
        ? <AppleAuthButton busy={busy} onPress={() => void connectApple()} />
        : <View style={styles.row}><Ionicons name="logo-apple" size={21} color={colors.primary} /><Text style={styles.rowText}>Apple hisobi ulangan</Text><Ionicons name="checkmark-circle" size={18} color={colors.primary} /></View>}
    </Section>

    <Section title="Yordam va ma’lumot" styles={styles}>
      {link('paper-plane-outline', `Yordam: Telegram @${telegram}`, `https://t.me/${telegram}`)}
      {/* Published support contact (Apple 1.2 / 1.5): the same address as edujp.uz/support.html. */}
      {link('mail-outline', `Yordam: ${SUPPORT_EMAIL}`, `mailto:${SUPPORT_EMAIL}`)}
      {link('document-text-outline', 'Foydalanish shartlari', 'https://edujp.uz/terms.html')}
      {link('shield-checkmark-outline', 'Maxfiylik siyosati', 'https://edujp.uz/privacy.html')}
    </Section>

    <Section title="Xavfli hudud" styles={styles} danger>
      <Row testID="settings-delete-account" icon="trash-outline" title="Hisobni o‘chirish" danger onPress={() => router.push('/delete-account')} />
    </Section>
  </ScrollView></SafeAreaView>;
}

function Section({ title, children, styles, danger }: { title: string; children: ReactNode; styles: ReturnType<typeof createStyles>; danger?: boolean }) {
  return <View style={styles.section}><Text style={[styles.heading, danger && styles.dangerHeading]}>{title}</Text>{children}</View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background }, content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 20, paddingTop: 10, paddingBottom: 36, gap: 18 },
  section: { gap: 10 },
  heading: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8, marginLeft: 4 }, dangerHeading: { color: colors.danger },
  appearance: { minHeight: 68, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.card, padding: 12, paddingLeft: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  appearanceLabel: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  modeOptions: { flexDirection: 'row', padding: 4, borderRadius: 16, backgroundColor: colors.surfaceSoft, gap: 3 },
  modeButton: { minHeight: 38, paddingHorizontal: 13, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  modeActive: { backgroundColor: colors.primary }, modeText: { color: colors.secondary, fontSize: 13, fontWeight: '700' }, modeActiveText: { color: colors.onPrimary },
  row: { minHeight: 56, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.small, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dangerRow: { borderColor: colors.danger + '66' },
  rowText: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '700' },
});
