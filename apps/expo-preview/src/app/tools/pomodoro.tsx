import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { BackHeader } from '../../components/back-header';
import { Card, GhostButton, PrimaryButton, Screen, Title } from '../../components/ui';
import { radius, useTheme, type ThemeColors, themeColor } from '../../lib/theme';

const periods = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };
const labels = { focus: 'Diqqat', short: 'Qisqa tanaffus', long: 'Uzun tanaffus' };
type Period = keyof typeof periods;

export default function PomodoroScreen() {
  const { styles } = useTheme(createStyles);
  const [period, setPeriod] = useState<Period>('focus');
  const [remaining, setRemaining] = useState(periods.focus);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [rounds, setRounds] = useState(0);
  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(next);
      if (next === 0) { setDeadline(null); if (period === 'focus') setRounds((count) => count + 1); }
    };
    tick();
    const id = setInterval(tick, 500);
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') tick(); });
    return () => { clearInterval(id); subscription.remove(); };
  }, [deadline, period]);
  const select = (next: Period) => { setPeriod(next); setRemaining(periods[next]); setDeadline(null); };
  const toggle = () => { if (deadline) { setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))); setDeadline(null); } else setDeadline(Date.now() + remaining * 1000); };
  const clock = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
  return <Screen><BackHeader title="Pomodoro" /><Title subtitle="Vaqtni bo‘lib, chalg‘imasdan o‘rganing">Diqqat taymeri</Title>
    <View style={styles.tabs}>{(Object.keys(periods) as Period[]).map((item) => <Pressable key={item} onPress={() => select(item)} style={[styles.tab, item === period && styles.active]}><Text style={[styles.tabText, item === period && styles.activeText]}>{labels[item]}</Text></Pressable>)}</View>
    <Card style={styles.card}><Text style={styles.clock}>{clock}</Text><Text style={styles.label}>{labels[period]}</Text><Text style={styles.rounds}>Bugungi sikl: {rounds}</Text></Card>
    <PrimaryButton title={deadline ? 'Pauza' : 'Boshlash'} icon={deadline ? 'pause' : 'play'} onPress={toggle} />
    <GhostButton title="Qayta boshlash" icon="refresh-outline" onPress={() => { setDeadline(null); setRemaining(periods[period]); }} />
  </Screen>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({ tabs: { flexDirection: 'row', gap: 6 }, tab: { flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: 10, borderRadius: radius.small, alignItems: 'center' }, active: { backgroundColor: themeColor(colors, '#3C2421'), borderColor: colors.primary }, tabText: { color: colors.secondary, fontSize: 11, fontWeight: '700', textAlign: 'center' }, activeText: { color: colors.primary }, card: { alignItems: 'center', paddingVertical: 38 }, clock: { color: colors.primary, fontSize: 64, fontWeight: '900', fontVariant: ['tabular-nums'] }, label: { color: colors.text, fontSize: 19, fontWeight: '800', marginTop: 4 }, rounds: { color: colors.secondary, fontSize: 13, marginTop: 15 } });
