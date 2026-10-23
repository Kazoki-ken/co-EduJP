import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Notice, PrimaryButton, Screen } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { readWelcomeAnswers } from '../lib/welcome';
import { radius, useTheme, type ThemeColors, themeColor } from '../lib/theme';

type Key = 'goal'|'level'|'time'|'blocker'|'style'|'source';
interface Option { id: string; icon: keyof typeof Ionicons.glyphMap; label: string; detail?: string }
interface Question { key: Key; title: string; subtitle: string; multi?: boolean; choices: Option[] }
const questions: Question[] = [
  { key: 'goal', title: 'Yapon tilini nima uchun o‘rganyapsiz?', subtitle: 'Maqsadingizga mos yo‘lni tanlaymiz.', choices: [
    { id: 'anime', icon: 'film-outline', label: 'Anime va manga' }, { id: 'jlpt', icon: 'school-outline', label: 'JLPT imtihoni' }, { id: 'work', icon: 'briefcase-outline', label: 'Ish va karyera' }, { id: 'travel', icon: 'airplane-outline', label: 'Sayohat' }, { id: 'fun', icon: 'flower-outline', label: 'Qiziqish' },
  ] },
  { key: 'level', title: 'Hozirgi darajangiz qanday?', subtitle: 'Qaysi bosqichdan boshlashni bilib olamiz.', choices: [
    { id: 'zero', icon: 'leaf-outline', label: 'Mutlaqo noldan' }, { id: 'kana', icon: 'leaf', label: 'Alifboni bilaman' }, { id: 'n5', icon: 'git-branch-outline', label: 'N5–N4 atrofida' }, { id: 'n3', icon: 'trending-up-outline', label: 'N3 yoki undan yuqori' },
  ] },
  { key: 'time', title: 'Kuniga qancha vaqt ajratasiz?', subtitle: 'Muntazamlik eng muhim qadam.', choices: [
    { id: '5', icon: 'timer-outline', label: '5 daqiqa' }, { id: '10', icon: 'alarm-outline', label: '10 daqiqa' }, { id: '20', icon: 'flame-outline', label: '20 daqiqa' }, { id: '30', icon: 'rocket-outline', label: '30 daqiqa' },
  ] },
  { key: 'blocker', title: 'Oldin nima xalaqit bergan?', subtitle: 'Mashqlarni shunga qarab taklif qilamiz.', choices: [
    { id: 'forget', icon: 'bulb-outline', label: 'Tez unutaman' }, { id: 'boring', icon: 'bed-outline', label: 'Zerikarli bo‘lgan' }, { id: 'time', icon: 'hourglass-outline', label: 'Vaqt yetmagan' }, { id: 'start', icon: 'compass-outline', label: 'Qayerdan boshlashni bilmaganman' },
  ] },
  { key: 'style', title: 'Qanday o‘rganishni yoqtirasiz?', subtitle: 'Bir nechtasini tanlashingiz mumkin.', multi: true, choices: [
    { id: 'games', icon: 'game-controller-outline', label: 'O‘yin orqali' }, { id: 'test', icon: 'list-outline', label: 'Test yechib' }, { id: 'write', icon: 'create-outline', label: 'Yozib' }, { id: 'ai', icon: 'chatbubbles-outline', label: 'AI bilan suhbat' }, { id: 'audio', icon: 'headset-outline', label: 'Tinglab' },
  ] },
  { key: 'source', title: 'Biz haqimizda qayerdan bildingiz?', subtitle: 'Sizga foydali kontent tayyorlashimizga yordam beradi.', choices: [
    { id: 'instagram', icon: 'logo-instagram', label: 'Instagram' }, { id: 'telegram', icon: 'paper-plane-outline', label: 'Telegram' }, { id: 'youtube', icon: 'logo-youtube', label: 'YouTube' }, { id: 'google', icon: 'search-outline', label: 'Google' }, { id: 'friend', icon: 'people-outline', label: 'Do‘stlar' },
  ] },
];

export default function OnboardingScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { refreshUser } = useAuth();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<Record<Key,string[]>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Goal and daily time already answered on the welcome screen are not asked again.
  const [answered, setAnswered] = useState<Key[] | null>(null);
  useEffect(() => {
    void readWelcomeAnswers().then((welcome) => {
      const known = (id: string | undefined, key: Key) => !!id && questions.find((q) => q.key === key)?.choices.some((c) => c.id === id);
      const prefill: Partial<Record<Key, string[]>> = {};
      if (known(welcome.goal, 'goal')) prefill.goal = [welcome.goal!];
      if (known(welcome.time, 'time')) prefill.time = [welcome.time!];
      setAnswers((current) => ({ ...prefill, ...current }));
      setAnswered(Object.keys(prefill) as Key[]);
    });
  }, []);
  const visible = questions.filter((q) => !answered?.includes(q.key));
  const question = visible[Math.min(step, visible.length - 1)];
  const chosen = answers[question.key] ?? [];
  function choose(id: string) {
    const next = question.multi ? chosen.includes(id) ? chosen.filter((item) => item !== id) : [...chosen, id] : [id];
    setAnswers((current) => ({ ...current, [question.key]: next }));
    setError('');
  }
  async function next() {
    if (!chosen.length) { setError('Kamida bitta javob tanlang.'); return; }
    if (step < visible.length - 1) { setStep(step + 1); setError(''); return; }
    setBusy(true); setError('');
    try {
      await api('/auth/onboarding', { method: 'PUT', body: JSON.stringify({
        goal: answers.goal?.[0], level: answers.level?.[0], dailyMinutes: Number(answers.time?.[0]), blocker: answers.blocker?.[0], learningStyles: answers.style, referralSource: answers.source?.[0],
      }) });
      await refreshUser();
      router.replace('/first-lesson');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Javoblar saqlanmadi.'); }
    finally { setBusy(false); }
  }
  return <Screen><View style={styles.top}><Pressable onPress={() => step ? setStep(step - 1) : router.replace('/(tabs)')} style={styles.back}><Ionicons name="arrow-back" size={21} color={colors.text} /></Pressable><Text style={styles.step}>{step + 1} / {visible.length}</Text><Pressable onPress={() => router.replace('/(tabs)')}><Text style={styles.skip}>Keyinroq</Text></Pressable></View>
    <View style={styles.track}><View style={[styles.fill, { width: `${((step + 1) / visible.length) * 100}%` }]} /></View>
    <Text style={styles.title}>{question.title}</Text><Text style={styles.subtitle}>{question.subtitle}</Text>
    {error ? <Notice message={error} /> : null}
    <View style={styles.choices}>{question.choices.map((option) => <Pressable key={option.id} accessibilityRole="button" onPress={() => choose(option.id)} style={[styles.choice, chosen.includes(option.id) && styles.selected]}><View style={styles.iconBox}><Ionicons name={option.icon} size={21} color={chosen.includes(option.id) ? colors.primary : colors.secondary} /></View><Text style={[styles.label, chosen.includes(option.id) && styles.selectedLabel]}>{option.label}</Text><Ionicons name={chosen.includes(option.id) ? 'checkmark-circle' : 'ellipse-outline'} size={23} color={chosen.includes(option.id) ? colors.primary : colors.muted} /></Pressable>)}</View>
    <PrimaryButton title={step === visible.length - 1 ? 'Davom etish' : 'Keyingi'} icon="arrow-forward" busy={busy} onPress={() => void next()} />
  </Screen>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({ top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, back: { width: 35, height: 35, justifyContent: 'center' }, step: { color: colors.muted, fontSize: 13, fontWeight: '800' }, skip: { color: colors.primary, fontSize: 13, fontWeight: '800' }, track: { backgroundColor: colors.border, height: 7, borderRadius: 4, overflow: 'hidden' }, fill: { height: 7, backgroundColor: colors.primary }, title: { fontSize: 25, lineHeight: 31, color: colors.text, fontWeight: '900', marginTop: 13 }, subtitle: { color: colors.secondary, fontSize: 14, lineHeight: 21 }, choices: { gap: 9 }, choice: { flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 63, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.small, padding: 12 }, selected: { backgroundColor: themeColor(colors, '#3C2421'), borderColor: colors.primary }, iconBox: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceSoft }, label: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '700' }, selectedLabel: { color: colors.primary } });
