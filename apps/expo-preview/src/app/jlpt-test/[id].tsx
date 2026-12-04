import Ionicons from '@expo/vector-icons/Ionicons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { BackHeader } from '../../components/back-header';
import { usePremiumSheet } from '../../components/premium-sheet';
import { Card, CenterState, Notice, PrimaryButton, Screen, Title } from '../../components/ui';
import { ApiError, api, apiBaseUrl, jsonBody } from '../../lib/api';
import { radius, useTheme, type ThemeColors, themeColor } from '../../lib/theme';
import { FEATURES } from '../../lib/features';

interface Choice { number: number; text: string }
interface Question { id: string; number: number; stem: string; focus: string|null; imageUrl: string|null; audioUrl: string|null; choices: Choice[] }
interface Group { id: string; instruction: string|null; instructionUz: string|null; passage: string|null; imageUrl: string|null; audioUrl: string|null; questions: Question[] }
interface Paper { id: string; title: string; groups?: Group[]; tests?: { section: string; title: string; groups: Group[] }[] }
interface Briefing { title: string; minutes?: number; totalMinutes?: number; questionCount?: number; totalQuestions?: number; description?: string|null }
interface Attempt { id: string; status: string; score: number|null; maxScore: number|null; answers?: { questionId: string; chosen: number|null }[] }
interface Started { attempt: Attempt; timing: { remainingSeconds: number }|null }
interface Item { group: Group; question: Question; section?: string }
const sectionNames: Record<string,string> = { MOJI_GOI: 'So‘z va ierogliflar', BUNPOU: 'Grammatika', DOKKAI: 'O‘qish', CHOUKAI: 'Tinglash' };
const assetUrl = (value: string|null): string|null => value ? value.startsWith('http') ? value : `${apiBaseUrl().replace(/\/api$/, '')}${value.startsWith('/') ? '' : '/'}${value}` : null;

function AudioButton({ source }: { source: string|null }) {
  const { colors, styles } = useTheme(createStyles);
  const player = useAudioPlayer(assetUrl(source));
  const status = useAudioPlayerStatus(player);
  if (!source) return null;
  return <Pressable style={styles.audioButton} onPress={() => { if (status.playing) player.pause(); else { void player.seekTo(0); player.play(); } }}><Ionicons name={status.playing ? 'pause' : 'volume-high-outline'} size={20} color={colors.primary} /><Text style={styles.audioText}>{status.playing ? 'To‘xtatish' : 'Audioni tinglash'}</Text></Pressable>;
}

export default function JlptTestScreen() {
  const { colors, styles } = useTheme(createStyles);
  const params = useLocalSearchParams<{ id: string; kind?: string }>();
  const id = String(params.id || '');
  const kind = params.kind === 'set' ? 'set' : 'test';
  const [briefing, setBriefing] = useState<Briefing|null>(null);
  const [paper, setPaper] = useState<Paper|null>(null);
  const [attempt, setAttempt] = useState<Attempt|null>(null);
  const [answers, setAnswers] = useState<Record<string,number|null>>({});
  const answerRef = useRef<Record<string,number|null>>({});
  const saveTimer = useRef<ReturnType<typeof setTimeout>|null>(null);
  const saveChain = useRef<Promise<unknown>>(Promise.resolve());
  const [saveWarning, setSaveWarning] = useState('');
  const [index, setIndex] = useState(0);
  const [deadline, setDeadline] = useState<number|null>(null);
  const [remaining, setRemaining] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [upgradeNeeded, setUpgradeNeeded] = useState(false);
  const { openPremium } = usePremiumSheet();
  const finishing = useRef(false);
  const items = useMemo<Item[]>(() => paper?.groups
    ? paper.groups.flatMap((group) => group.questions.map((question) => ({ group, question })))
    : paper?.tests?.flatMap((test) => test.groups.flatMap((group) => group.questions.map((question) => ({ group, question, section: test.section })))) ?? [], [paper]);
  const item = items[index];
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setBriefing(await api<Briefing>(`/jlpt/${kind === 'set' ? 'sets' : 'tests'}/${id}/info`)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Test yuklanmadi.'); }
    finally { setLoading(false); }
  }, [id, kind]);
  useEffect(() => { void load(); }, [load]);

  async function start() {
    if (busy) return;
    setBusy(true); setError(''); setUpgradeNeeded(false);
    try {
      const nextPaper = await api<Paper>(`/jlpt/${kind === 'set' ? 'sets' : 'tests'}/${id}`);
      const started = await api<Started>('/jlpt/attempts', jsonBody(kind === 'set' ? { setId: id } : { testId: id }));
      if (started.attempt.status === 'COMPLETED') { setAttempt(started.attempt); setPaper(nextPaper); return; }
      const state = await api<Started>(`/jlpt/attempts/${started.attempt.id}`);
      setPaper(nextPaper); setAttempt(state.attempt);
      const restored = Object.fromEntries((state.attempt.answers ?? []).map((answer) => [answer.questionId, answer.chosen]));
      answerRef.current = restored;
      setAnswers(restored);
      const seconds = state.timing?.remainingSeconds ?? started.timing?.remainingSeconds ?? 0;
      setRemaining(seconds); setDeadline(Date.now() + seconds * 1000);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 402) {
        setUpgradeNeeded(true);
        openPremium('jlpt', { detail: cause.message });
        return;
      }
      setError(cause instanceof Error ? cause.message : 'Test boshlanmadi.');
      if (cause instanceof ApiError && cause.status === 403) setUpgradeNeeded(true);
    } finally { setBusy(false); }
  }
  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current); }, []);
  function chooseAnswer(questionId: string, chosen: number) {
    const next = { ...answerRef.current, [questionId]: chosen };
    answerRef.current = next;
    setAnswers(next);
    setSaveWarning('');
    if (saveTimer.current) clearTimeout(saveTimer.current);
    if (!attempt) return;
    const attemptId = attempt.id;
    saveTimer.current = setTimeout(() => {
      const payload = { answers: Object.entries(answerRef.current).map(([id, value]) => ({ questionId: id, chosen: value })) };
      saveChain.current = saveChain.current.catch(() => {}).then(() => api(`/jlpt/attempts/${attemptId}/answers`, { method: 'PATCH', body: JSON.stringify(payload) }))
        .catch(() => { setSaveWarning('Javoblar vaqtincha saqlanmadi. Test yakunida yana yuboriladi.'); });
    }, 800);
  }
  const finish = useCallback(async () => {
    if (!attempt || !paper || finishing.current) return;
    finishing.current = true; setBusy(true); setError('');
    if (saveTimer.current) clearTimeout(saveTimer.current);
    try {
      const questions = paper.groups ? paper.groups.flatMap((group) => group.questions) : paper.tests?.flatMap((test) => test.groups.flatMap((group) => group.questions)) ?? [];
      const payload = { answers: questions.map((question) => ({ questionId: question.id, chosen: answers[question.id] ?? null })) };
      const completed = await api<Attempt>(`/jlpt/attempts/${attempt.id}/finish`, jsonBody(payload));
      setAttempt(completed); setDeadline(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Natija saqlanmadi.'); finishing.current = false; }
    finally { setBusy(false); }
  }, [answers, attempt, paper]);
  useEffect(() => {
    if (!deadline || attempt?.status === 'COMPLETED') return;
    const tick = () => { const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000)); setRemaining(seconds); if (seconds === 0) void finish(); };
    tick(); const interval = setInterval(tick, 1000); return () => clearInterval(interval);
  }, [deadline, finish, attempt?.status]);
  const confirmFinish = () => Alert.alert('Testni yakunlash', 'Javoblaringiz yuboriladi va natija hisoblanadi.', [{ text: 'Davom etish', style: 'cancel' }, { text: 'Yakunlash', onPress: () => void finish() }]);

  if (loading) return <Screen><BackHeader title="JLPT test" /><CenterState title="Yuklanmoqda" busy /></Screen>;
  if (!briefing) return <Screen><BackHeader title="JLPT test" /><CenterState title="Test yuklanmadi" detail={error} action="Qayta urinish" onAction={() => void load()} /></Screen>;
  if (attempt?.status === 'COMPLETED') return <Screen><BackHeader title="JLPT natija" /><Title subtitle={briefing.title}>Sinov yakunlandi</Title><Card style={styles.result}><Ionicons name="trophy" color={colors.primary} size={49} /><Text style={styles.score}>{attempt.score ?? 0} / {attempt.maxScore ?? 0}</Text><Text style={styles.muted}>To‘plagan ballaringiz</Text></Card><PrimaryButton title="Javoblarni ko‘rish" icon="document-text-outline" onPress={() => router.push({ pathname: '/jlpt-review/[id]', params: { id: attempt.id } })} /><PrimaryButton title="JLPT ro‘yxatiga qaytish" onPress={() => router.replace('/jlpt')} /></Screen>;
  if (!paper) return <Screen><BackHeader title="JLPT test" /><Title subtitle="Sinovdan oldin ma’lumotlarni ko‘rib chiqing">{briefing.title}</Title><Card><Text style={styles.info}>{briefing.totalQuestions ?? briefing.questionCount ?? 0} savol</Text><Text style={styles.info}>{briefing.totalMinutes ?? briefing.minutes ?? 0} daqiqa</Text>{briefing.description ? <Text style={styles.muted}>{briefing.description}</Text> : null}</Card>{error ? <Notice message={error} /> : null}{upgradeNeeded ? <PrimaryButton title={FEATURES.premium ? "Premium bilan ochish" : "Batafsil"} icon="premium" onPress={() => openPremium('jlpt')} /> : <PrimaryButton title="Testni boshlash" icon="play-outline" busy={busy} onPress={() => void start()} />}</Screen>;
  if (!item) return <Screen><BackHeader title="JLPT test" /><CenterState title="Bu testda savollar topilmadi" icon="document-outline" /></Screen>;
  return <Screen><BackHeader title="JLPT test" /><View style={styles.progressRow}><Text style={styles.progress}>Savol {index + 1} / {items.length}</Text><Text style={styles.timer}>{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</Text></View><View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${((index + 1) / items.length) * 100}%` }]} /></View>
    {item.section ? <Text style={styles.section}>{sectionNames[item.section] ?? item.section}</Text> : null}
    {item.group.instructionUz || item.group.instruction ? <Text style={styles.instruction}>{item.group.instructionUz || item.group.instruction}</Text> : null}
    {item.group.passage ? <Card><Text style={styles.passage}>{item.group.passage}</Text></Card> : null}
    {assetUrl(item.group.imageUrl) ? <Image source={{ uri: assetUrl(item.group.imageUrl)! }} style={styles.image} resizeMode="contain" /> : null}
    <AudioButton key={`group-${item.group.id}`} source={item.group.audioUrl} />
    <Card><Text style={styles.questionNo}>SAVOL {index + 1}</Text><Text style={styles.stem}>{item.question.stem}</Text>{item.question.focus ? <Text style={styles.focus}>{item.question.focus}</Text> : null}{assetUrl(item.question.imageUrl) ? <Image source={{ uri: assetUrl(item.question.imageUrl)! }} style={styles.image} resizeMode="contain" /> : null}<AudioButton key={`question-${item.question.id}`} source={item.question.audioUrl} /></Card>
    <View style={styles.choices}>{item.question.choices.map((choice) => <Pressable key={choice.number} onPress={() => chooseAnswer(item.question.id, choice.number)} style={[styles.choice, answers[item.question.id] === choice.number && styles.choiceSelected]}><Text style={[styles.choiceNumber, answers[item.question.id] === choice.number && styles.choiceNumberSelected]}>{choice.number}</Text><Text style={styles.choiceText}>{choice.text}</Text></Pressable>)}</View>
    {saveWarning ? <Notice tone="info" message={saveWarning} /> : null}
    {error ? <Notice message={error} /> : null}
    <View style={styles.nav}><Pressable disabled={index === 0} onPress={() => setIndex(index - 1)} style={[styles.navButton, index === 0 && { opacity: 0.4 }]}><Ionicons name="arrow-back" color={colors.primary} size={19} /><Text style={styles.navText}>Oldingi</Text></Pressable><Pressable onPress={() => index === items.length - 1 ? confirmFinish() : setIndex(index + 1)} style={styles.navButton}><Text style={styles.navText}>{index === items.length - 1 ? 'Yakunlash' : 'Keyingi'}</Text><Ionicons name="arrow-forward" color={colors.primary} size={19} /></Pressable></View>
    {busy ? <Text style={styles.muted}>Natija hisoblanmoqda...</Text> : null}
  </Screen>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({ info: { color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: 10 }, muted: { color: colors.secondary, fontSize: 13, textAlign: 'center' }, progressRow: { flexDirection: 'row', justifyContent: 'space-between' }, progress: { color: colors.secondary, fontWeight: '800' }, timer: { color: colors.primary, fontWeight: '900', fontVariant: ['tabular-nums'] }, progressTrack: { height: 7, backgroundColor: colors.border, borderRadius: 5, overflow: 'hidden' }, progressFill: { backgroundColor: colors.primary, height: 7 }, section: { color: colors.primary, fontWeight: '800' }, instruction: { color: colors.secondary, lineHeight: 22 }, passage: { color: colors.text, lineHeight: 25, fontSize: 15 }, questionNo: { color: colors.primary, fontWeight: '900', fontSize: 12, marginBottom: 9 }, stem: { color: colors.text, fontSize: 18, fontWeight: '700', lineHeight: 27 }, focus: { color: colors.primary, fontSize: 19, marginTop: 10 }, image: { width: '100%', height: 170, borderRadius: radius.small }, audioButton: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.small, padding: 11, marginTop: 10 }, audioText: { color: colors.primary, fontWeight: '700' }, choices: { gap: 9 }, choice: { flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, borderColor: colors.border, borderRadius: radius.small, padding: 12, backgroundColor: colors.surface }, choiceSelected: { borderColor: colors.primary, backgroundColor: themeColor(colors, '#3C2421') }, choiceNumber: { width: 27, height: 27, borderRadius: 14, borderWidth: 1, borderColor: colors.border, textAlign: 'center', textAlignVertical: 'center', color: colors.secondary, fontWeight: '800' }, choiceNumberSelected: { borderColor: colors.primary, backgroundColor: colors.primary, color: colors.onPrimary }, choiceText: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 22 }, nav: { flexDirection: 'row', justifyContent: 'space-between' }, navButton: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 12 }, navText: { color: colors.primary, fontWeight: '800' }, result: { alignItems: 'center', gap: 9, paddingVertical: 30 }, score: { color: colors.text, fontWeight: '900', fontSize: 38 } });
