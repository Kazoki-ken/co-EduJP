import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BackHeader } from '../components/back-header';
import { usePremiumGate } from '../components/premium-sheet';
import { Card, CenterState, Screen, Title } from '../components/ui';
import { api } from '../lib/api';
import { radius, useTheme, type ThemeColors, themeColor } from '../lib/theme';

type Level = 'N5'|'N4'|'N3'|'N2'|'N1';
interface Test { id: string; section: string; number: number; title: string; minutes: number; questionCount: number; best: { score: number; maxScore: number }|null }
interface SetSummary { id: string; title: string; tests: { minutes: number }[] }
interface SetInfo { id: string; title: string; totalMinutes: number; totalQuestions: number; best: { score: number; maxScore: number }|null }
interface Catalogue { tests: Test[]; sets: SetInfo[] }
const sections: Record<string,string> = { MOJI_GOI: 'So‘z va ierogliflar', BUNPOU: 'Grammatika', DOKKAI: 'O‘qish', CHOUKAI: 'Tinglash' };

export default function JlptScreen() {
  const { styles } = useTheme(createStyles);
  const [level, setLevel] = useState<Level>('N5');
  const [catalogue, setCatalogue] = useState<Catalogue|null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const result = await api<{ tests: Test[]; sets: SetSummary[] }>(`/jlpt/levels/${level}`);
      const sets = await Promise.all(result.sets.map((set) => api<SetInfo>(`/jlpt/sets/${set.id}/info`)));
      setCatalogue({ tests: result.tests, sets });
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Testlar yuklanmadi.'); }
    finally { setLoading(false); }
  }, [level]);
  useEffect(() => { void load(); }, [load]);
  // JLPT is a Premium section: free learners see it behind the paywall.
  usePremiumGate('jlpt');
  return <Screen decorative><BackHeader title="JLPT" /><Title subtitle="Rasmiy imtihon uslubida tayyorlaning">JLPT sinovlari</Title>
    <View style={styles.levels}>{(['N5','N4','N3','N2','N1'] as Level[]).map((item) => <Pressable key={item} onPress={() => setLevel(item)} style={[styles.level, level === item && styles.levelActive]}><Text style={[styles.levelText, level === item && styles.levelTextActive]}>{item}</Text></Pressable>)}</View>
    {loading ? <CenterState title="Yuklanmoqda" busy /> : error ? <CenterState title="Yuklanmadi" detail={error} action="Qayta urinish" onAction={() => void load()} /> : catalogue ? <>
      {catalogue.sets.length ? <><Text style={styles.heading}>To‘liq imtihonlar</Text>{catalogue.sets.map((set) => <TestCard key={set.id} title={set.title} subtitle={`${set.totalQuestions} savol · ${set.totalMinutes} daqiqa`} best={set.best} onPress={() => router.push({ pathname: '/jlpt-test/[id]', params: { id: set.id, kind: 'set' } })} />)}</> : null}
      <Text style={styles.heading}>Bo‘lim testlari</Text>
      {catalogue.tests.length ? catalogue.tests.map((test) => <TestCard key={test.id} title={test.title || `${sections[test.section] || test.section} ${test.number}`} subtitle={`${sections[test.section] || test.section} · ${test.questionCount} savol · ${test.minutes} daqiqa`} best={test.best} onPress={() => router.push({ pathname: '/jlpt-test/[id]', params: { id: test.id, kind: 'test' } })} />) : <Card><Text style={styles.empty}>Bu daraja uchun testlar tez orada qo‘shiladi.</Text></Card>}
    </> : null}
  </Screen>;
}
function TestCard({ title, subtitle, best, onPress }: { title: string; subtitle: string; best: { score: number; maxScore: number }|null; onPress: () => void }) {
  const { colors, styles } = useTheme(createStyles);
  return <Pressable onPress={onPress} style={styles.card}><View style={styles.icon}><Ionicons name="school-outline" color={colors.primary} size={23} /></View><View style={{ flex: 1 }}><Text style={styles.cardTitle}>{title}</Text><Text style={styles.cardSubtitle}>{subtitle}</Text>{best ? <Text style={styles.best}>Eng yaxshi: {best.score}/{best.maxScore}</Text> : null}</View><Ionicons name="chevron-forward" color={colors.muted} size={19} /></Pressable>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({ levels: { flexDirection: 'row', gap: 6 }, level: { flex: 1, paddingVertical: 11, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', borderRadius: radius.small }, levelActive: { backgroundColor: themeColor(colors, '#3C2421'), borderColor: colors.primary }, levelText: { color: colors.secondary, fontWeight: '800' }, levelTextActive: { color: colors.primary }, heading: { color: colors.text, fontSize: 19, fontWeight: '800' }, card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.card }, icon: { width: 43, height: 43, borderRadius: 12, backgroundColor: themeColor(colors, '#3C2421'), justifyContent: 'center', alignItems: 'center' }, cardTitle: { color: colors.text, fontWeight: '800', fontSize: 15 }, cardSubtitle: { color: colors.secondary, fontSize: 12, marginTop: 3 }, best: { color: colors.primary, fontWeight: '700', fontSize: 11, marginTop: 4 }, empty: { color: colors.secondary } });
