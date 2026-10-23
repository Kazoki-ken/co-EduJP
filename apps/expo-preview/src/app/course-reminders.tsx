import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../components/app-background';
import { BackHeader } from '../components/back-header';
import { CenterState, Notice } from '../components/ui';
import { courseApi, type CourseReminder } from '../lib/course-api';
import { radius, useTheme, type ThemeColors } from '../lib/theme';

const localZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Tashkent'; } catch { return 'Asia/Tashkent'; } };
const showTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
function parseTime(value: string) { const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim()); if (!match) return null; const hour = Number(match[1]), minute = Number(match[2]); return hour < 24 && minute < 60 ? hour * 60 + minute : null; }
export default function CourseRemindersScreen() {
  const { colors, styles } = useTheme(createStyles);
  const [preference, setPreference] = useState<CourseReminder | null>(null), [time, setTime] = useState('19:00');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  useFocusEffect(useCallback(() => {
    let alive = true;
    courseApi.reminder().then(value => { if (alive) { setPreference(value); setTime(showTime(value.minuteOfDay)); } }).catch(cause => { if (alive) setError(cause instanceof Error ? cause.message : 'Eslatma sozlamasi yuklanmadi.'); });
    return () => { alive = false; };
  }, []));
  const save = async (enabled: boolean) => {
    const minuteOfDay = parseTime(time);
    if (minuteOfDay === null) { setError('Vaqtni 00:00–23:59 ko‘rinishida yozing.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      let expoToken: string | undefined;
      if (enabled) {
        if (Platform.OS === 'web') throw new Error('Push eslatmani mobil ilovada yoqing.');
        const Notifications = await import('expo-notifications');
        if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('course-reminders', { name: 'Dars eslatmalari', importance: Notifications.AndroidImportance.DEFAULT });
        let permission = await Notifications.getPermissionsAsync();
        if (!permission.granted) permission = await Notifications.requestPermissionsAsync();
        if (!permission.granted) throw new Error('Telefon sozlamalarida bildirishnomalarga ruxsat bering.');
        const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
        if (typeof projectId !== 'string' || !projectId) throw new Error('Expo loyiha IDsi hali sozlanmagan. EAS build tayyor bo‘lgach eslatmalar ishlaydi.');
        expoToken = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      }
      const result = await courseApi.saveReminder({ enabled, minuteOfDay, timeZone: localZone(), ...(expoToken ? { expoToken } : {}) });
      setPreference(result); setNotice(enabled ? `Eslatma har kuni ${showTime(minuteOfDay)} da yuboriladi.` : 'Dars eslatmalari o‘chirildi.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Eslatma saqlanmadi.'); }
    finally { setBusy(false); }
  };
  return <SafeAreaView edges={['top']} style={styles.root}><AppBackground /><BackHeader title="Dars eslatmalari" /><ScrollView contentContainerStyle={styles.content}>
    {!preference && !error ? <CenterState title="Sozlama yuklanmoqda" busy /> : <View style={styles.card}>
      <View style={styles.icon}><Ionicons name="notifications-outline" size={30} color={colors.primary} /></View>
      <Text style={styles.title}>Darsni davom ettiring</Text>
      <Text style={styles.body}>N5 darslari uchun o‘zingiz tanlagan vaqtda eslatma oling. Har kuni ko‘pi bilan bitta eslatma yuboriladi.</Text>
      <Text style={styles.label}>Eslatma vaqti</Text><TextInput accessibilityLabel="Eslatma vaqti" style={styles.input} placeholder="19:00" placeholderTextColor={colors.muted} keyboardType="numbers-and-punctuation" value={time} maxLength={5} onChangeText={setTime} />
      <Text style={styles.hint}>Telefoningiz vaqt mintaqasi: {localZone()}</Text>
      {preference?.needsDeviceRegistration && <Text style={styles.hint}>Yangi qurilmada eslatmani qayta yoqing.</Text>}
      {!preference?.enrolled && <Text style={styles.hint}>Eslatma uchun N5 kursiga faol kirish kerak.</Text>}
      {error ? <Notice message={error} /> : null}{notice ? <Text style={styles.success}>{notice}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy || !preference?.enrolled} onPress={() => void save(true)} style={[styles.button, (busy || !preference?.enrolled) && styles.disabled]}><Text style={styles.buttonText}>{busy ? 'Saqlanmoqda…' : preference?.enabled ? 'Vaqtni saqlash / qayta yoqish' : 'Eslatmani yoqish'}</Text></Pressable>
      {preference?.enabled && <Pressable accessibilityRole="button" disabled={busy} onPress={() => void save(false)} style={styles.off}><Text style={styles.offText}>Eslatmani o‘chirish</Text></Pressable>}
    </View>}
  </ScrollView></SafeAreaView>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background }, content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 20, gap: 12 },
  card: { padding: 22, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.card, gap: 12 },
  icon: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 17, backgroundColor: colors.surfaceSoft },
  title: { color: colors.text, fontSize: 23, fontWeight: '800' }, body: { color: colors.secondary, fontSize: 14, lineHeight: 21 },
  label: { color: colors.text, fontSize: 13, fontWeight: '700', marginTop: 10 }, input: { minHeight: 54, paddingHorizontal: 15, color: colors.text, backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1, borderRadius: radius.small, fontSize: 20, fontWeight: '700' },
  hint: { color: colors.muted, fontSize: 12, lineHeight: 18 }, success: { color: colors.primary, fontWeight: '700' },
  button: { minHeight: 52, backgroundColor: colors.primary, borderRadius: radius.small, alignItems: 'center', justifyContent: 'center', marginTop: 8 }, buttonText: { color: colors.onPrimary, fontWeight: '800' }, disabled: { opacity: .55 },
  off: { minHeight: 48, alignItems: 'center', justifyContent: 'center' }, offText: { color: colors.secondary, fontWeight: '700' },
});
