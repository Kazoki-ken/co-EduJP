import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BackHeader } from '../components/back-header';
import { usePremiumGate } from '../components/premium-sheet';
import { CenterState, Screen, Title } from '../components/ui';
import { api } from '../lib/api';
import { radius, useTheme, type ThemeColors, themeColor } from '../lib/theme';

type Level = 'N5'|'N4'|'N3'|'N2'|'N1';
const LEVELS: Level[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
interface Test { id: string; section: string; number: number; title: string; minutes: number; questionCount: number; best: { score: number; maxScore: number }|null }
interface SetSummary { id: string; title: string; tests: { minutes: number }[] }
interface SetInfo { id: string; title: string; totalMinutes: number; totalQuestions: number; best: { score: number; maxScore: number }|null }
interface Catalogue { tests: Test[]; sets: SetInfo[] }
const sections: Record<string,string> = { MOJI_GOI: 'So‘z va ierogliflar', BUNPOU: 'Grammatika', DOKKAI: 'O‘qish', CHOUKAI: 'Tinglash' };

export default function JlptScreen() {
  const { styles } = useTheme(createStyles);
  const [level, setLevel] = useState<Level | null>(null);
  // The level the learner picked; load() reads it without re-running on its own setLevel.
  const picked = useRef<Level | null>(null);
  // Levels that have at least one test. Empty levels are not shown at all:
  // a level that only says "tests are coming" is a placeholder (Apple 2.1).
  const [available, setAvailable] = useState<Level[] | null>(null);
  const [catalogue, setCatalogue] = useState<Catalogue|null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const all = await Promise.all(LEVELS.map((item) => api<{ tests: Test[]; sets: SetSummary[] }>(`/jlpt/levels/${item}`)));
      const filled = LEVELS.filter((_, i) => all[i].tests.length > 0 || all[i].sets.length > 0);
      const current = picked.current && filled.includes(picked.current) ? picked.current : filled[0] ?? null;
      setAvailable(filled); setLevel(current);
      const result = current ? all[LEVELS.indexOf(current)] : { tests: [], sets: [] };
      const sets = await Promise.all(result.sets.map((set) => api<SetInfo>(`/jlpt/sets/${set.id}/info`)));
      setCatalogue({ tests: result.tests, sets });
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Testlar yuklanmadi.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const pick = (item: Level) => { if (item === level) return; picked.current = item; void load(); };
  // Locked only when the server keeps JLPT Premium-only (see premiumFeaturesOpen).
  usePremiumGate('jlpt');
  return <Screen decorative><BackHeader title="JLPT" /><Title subtitle="Rasmiy imtihon uslubida tayyorlaning">JLPT sinovlari</Title>
    {available && available.length > 1 ? <View style={styles.levels}>{available.map((item) => <Pressable key={item} onPress={() => pick(item)} style={[styles.level, level === item && styles.levelActive]}><Text style={[styles.levelText, level === item && styles.levelTextActive]}>{item}</Text></Pressable>)}</View> : null}
    {loading ? <CenterState title="Yuklanmoqda" busy /> : error ? <CenterState title="Yuklanmadi" detail={error} action="Qayta urinish" onAction={() => void load()} /> : !level ? <CenterState title="Testlar topilmadi" detail="Hozircha JLPT testlari yo‘q." action="Qayta urinish" onAction={() => void load()} /> : catalogue ? <>
      {available && available.length === 1 ? <Text style={styles.heading}>JLPT {level}</Text> : null}
      {catalogue.sets.length ? <><Text style={styles.heading}>To‘liq imtihonlar</Text>{catalogue.sets.map((set) => <TestCard key={set.id} title={set.title} subtitle={`${set.totalQuestions} savol · ${set.totalMinutes} daqiqa`} best={set.best} onPress={() => router.push({ pathname: '/jlpt-test/[id]', params: { id: set.id, kind: 'set' } })} />)}</> : null}
      {catalogue.tests.length ? <><Text style={styles.heading}>Bo‘lim testlari</Text>{catalogue.tests.map((test) => <TestCard key={test.id} title={test.title || `${sections[test.section] || test.section} ${test.number}`} subtitle={`${sections[test.section] || test.section} · ${test.questionCount} savol · ${test.minutes} daqiqa`} best={test.best} onPress={() => router.push({ pathname: '/jlpt-test/[id]', params: { id: test.id, kind: 'test' } })} />)}</> : null}
    </> : null}
  </Screen>;
}
function TestCard({ title, subtitle, best, onPress }: { title: string; subtitle: string; best: { score: number; maxScore: number }|null; onPress: () => void }) {
  const { colors, styles } = useTheme(createStyles);
  return <Pressable onPress={onPress} style={styles.card}><View style={styles.icon}><Ionicons name="school-outline" color={colors.primary} size={23} /></View><View style={{ flex: 1 }}><Text style={styles.cardTitle}>{title}</Text><Text style={styles.cardSubtitle}>{subtitle}</Text>{best ? <Text style={styles.best}>Eng yaxshi: {best.score}/{best.maxScore}</Text> : null}</View><Ionicons name="chevron-forward" color={colors.muted} size={19} /></Pressable>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({ levels: { flexDirection: 'row', gap: 6 }, level: { flex: 1, paddingVertical: 11, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', borderRadius: radius.small }, levelActive: { backgroundColor: themeColor(colors, '#3C2421'), borderColor: colors.primary }, levelText: { color: colors.secondary, fontWeight: '800' }, levelTextActive: { color: colors.primary }, heading: { color: colors.text, fontSize: 19, fontWeight: '800' }, card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.card }, icon: { width: 43, height: 43, borderRadius: 12, backgroundColor: themeColor(colors, '#3C2421'), justifyContent: 'center', alignItems: 'center' }, cardTitle: { color: colors.text, fontWeight: '800', fontSize: 15 }, cardSubtitle: { color: colors.secondary, fontSize: 12, marginTop: 3 }, best: { color: colors.primary, fontWeight: '700', fontSize: 11, marginTop: 4 }, empty: { color: colors.secondary } });
