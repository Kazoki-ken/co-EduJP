import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/app-background';
import { BackHeader } from '../../components/back-header';
import { TalkButton } from '../../components/talk-button';
import { CompanionCharacterSheet } from '../../components/companion-character-sheet';
import { CompanionOrb } from '../../components/companion-orb';
import { usePremiumSheet } from '../../components/premium-sheet';
import { ReportSheet } from '../../components/report-sheet';
import { CenterState, Notice } from '../../components/ui';
import { ensureAiSharingConsent } from '../../lib/ai-privacy';
import { useAuth } from '../../lib/auth';
import { companionsApi, shade, topicImageUrl, type AiCompanions } from '../../lib/companions';
import { useSenseiCall, type CallPhase, type VoiceSource } from '../../lib/use-sensei-call';
import { useTheme, type ThemeColors } from '../../lib/theme';
/** Under the call status: who is voicing the replies (helps the admin test the voice settings). */
const VOICE_LABEL: Record<VoiceSource, string> = { live: 'Ovoz: Gemini Live', supertonic: 'Ovoz: telefonda (Supertonic)', phone: 'Ovoz: telefon ovozi', server: 'Ovoz: server' };


export default function CompanionCallScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors, styles } = useTheme(createStyles);
  const { openPremium, handlePremiumError } = usePremiumSheet();
  const [data, setData] = useState<AiCompanions | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const lock = useRef(false);
  const breath = useRef(new Animated.Value(0)).current;
  const still = useRef(new Animated.Value(0)).current;
  const call = useSenseiCall(detail => openPremium('ai', { detail }));

  useEffect(() => { companionsApi.me().then(setData).catch(e => setError(e instanceof Error ? e.message : 'Yuklanmadi.')); }, []);
  useEffect(() => {
    const speaking = call.phase === 'speaking';
    const animation = Animated.loop(Animated.sequence([Animated.timing(breath, { toValue: 1, duration: speaking ? 650 : 1900, useNativeDriver: true }), Animated.timing(breath, { toValue: 0, duration: speaking ? 800 : 1900, useNativeDriver: true })]));
    animation.start(); return () => animation.stop();
  }, [breath, call.phase]);

  const topic = data?.topics.find(t => t.id === id);
  const character = data?.characters.find(c => c.id === data.characterId);
  const color = topic?.color ?? colors.primary;
  const voiceColor = character?.color ?? color;
  const image = topicImageUrl(topic?.imageUrl ?? null);
  const status: Record<CallPhase, string> = { idle: 'Suhbat to‘xtatildi', connecting: 'Mikrofon ulanmoqda', listening: 'Sizni tinglayapman', thinking: 'O‘ylab olay…', speaking: `${character?.name ?? 'AI'} gapiryapti`, ready: 'Navbat sizda', error: 'Suhbat to‘xtab qoldi' };

  async function begin() {
    if (!topic || lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      if (!user || !await ensureAiSharingConsent(user.id)) return;
      const session = await companionsApi.start(topic.id);
      setSessionId(session.id); await call.start(session.id);
    } catch (e) { if (!handlePremiumError(e, 'ai')) setError(e instanceof Error ? e.message : 'Suhbat boshlanmadi.'); }
    finally { lock.current = false; setBusy(false); }
  }
  function end() { call.end(); setSessionId(null); }
  async function toggleFavorite() {
    if (!topic || !data) return;
    const next = !topic.favorite;
    setData({ ...data, topics: data.topics.map(t => t.id === topic.id ? { ...t, favorite: next } : t) });
    try { await companionsApi.favorite(topic.id, next); }
    catch (e) { setData(d => d && { ...d, topics: d.topics.map(t => t.id === topic.id ? { ...t, favorite: !next } : t) }); setError(e instanceof Error ? e.message : 'Saqlanmadi.'); }
  }

  if (!data) return <SafeAreaView edges={['top']} style={styles.root}><AppBackground /><BackHeader title="Suhbat" />{error ? <CenterState title="Yuklanmadi" detail={error} /> : <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>}</SafeAreaView>;
  if (!topic) return <SafeAreaView edges={['top']} style={styles.root}><AppBackground /><BackHeader title="Suhbat" /><CenterState icon="chatbubbles-outline" title="Mavzu topilmadi" detail="Bu mavzu olib tashlangan yoki vaqtincha yopilgan." action="Mavzularga qaytish" onAction={() => router.back()} /></SafeAreaView>;

  return <SafeAreaView edges={['top', 'bottom']} style={styles.root}><AppBackground />
    {!sessionId ? <>
      <BackHeader title={topic.title} action={<Pressable accessibilityRole="button" accessibilityLabel={topic.favorite ? 'Sevimlilardan olib tashlash' : 'Sevimlilarga qo‘shish'} onPress={() => void toggleFavorite()} style={styles.headerButton}><Ionicons name={topic.favorite ? 'heart' : 'heart-outline'} size={22} color={topic.favorite ? colors.danger : colors.text} /></Pressable>} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <LinearGradient colors={[color, shade(color, 0.55)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          {image ? <Image source={{ uri: image }} contentFit="cover" accessible={false} style={StyleSheet.absoluteFill} /> : <View style={styles.heroArt}><Ionicons name="chatbubbles" size={110} color="rgba(255,255,255,0.22)" /></View>}
          <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.75)']} locations={[0.45, 1]} style={StyleSheet.absoluteFill} />
          <View style={styles.heroText}><Text style={styles.heroEyebrow}>{topic.language === 'ja' ? 'YAPONCHA SUHBAT' : topic.language === 'mix' ? 'YAPONCHA + O‘ZBEKCHA' : 'O‘ZBEKCHA SUHBAT'} · OVOZLI</Text><Text style={styles.heroTitle}>{topic.title}</Text>{topic.description ? <Text style={styles.heroDetail}>{topic.description}</Text> : null}</View>
        </View>
        {error ? <Notice message={error} /> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={`Xarakter: ${character?.name ?? 'tanlanmagan'}. O‘zgartirish`} onPress={() => setSheetOpen(true)} style={styles.character}>
          {character ? <CompanionOrb color={character.color} size={42} pulse={still} rings={false} /> : <View style={[styles.characterAvatar, { backgroundColor: `${color}26` }]}><Text style={[styles.characterLetter, { color }]}>?</Text></View>}
          <View style={{ flex: 1 }}><Text style={styles.label}>{character?.name ?? 'Xarakter tanlanmagan'}</Text><Text style={styles.hint}>{character?.description || 'Suhbat ohangini tanlang.'}</Text></View>
          <Text style={styles.change}>O‘zgartirish</Text>
        </Pressable>
        <Text style={[styles.hint, { textAlign: 'center' }]}>Avval AI salom beradi. Navbat sizga kelganda tugmani bosib gapiring, yana bosib yuboring.{data.sessionMinutes ? ` Bitta suhbat ${data.sessionMinutes} daqiqagacha.` : ''}</Text>
      </ScrollView>
      {/* Pinned to the bottom so the thumb reaches it without scrolling. */}
      <View style={styles.startBar}>
        <Pressable disabled={busy || !character} onPress={() => void begin()} style={[styles.primary, (busy || !character) && styles.disabled]}><Ionicons name="mic" size={21} color={colors.onPrimary} /><Text style={styles.primaryText}>{busy ? 'Ulanmoqda…' : 'Gaplashishni boshlash'}</Text></Pressable>
      </View>
    </> : <View style={styles.call}>
      <View style={styles.callHeader}><Pressable accessibilityLabel="Suhbatni tugatib qaytish" onPress={end}><Ionicons name="arrow-back" size={22} color={colors.text} /></Pressable><View style={{ flex: 1 }}><Text style={styles.label} numberOfLines={1}>{topic.title}</Text><Text style={styles.hint}>{character?.name} · ovozli suhbat</Text></View><Text style={[styles.live, { color: voiceColor }]}>LIVE</Text></View>
      <View style={styles.stage}>
        {/* The chosen character is on stage during the call, not the topic picture. */}
        <Pressable onPress={call.interrupt} accessibilityLabel={call.phase === 'speaking' ? 'AI ovozini to‘xtatib gapirish' : character?.name ?? topic.title} style={styles.orbStage}>
          <View style={{ transform: [{ scale: 1 + call.level * 0.04 }] }}><CompanionOrb color={voiceColor} size={180} pulse={breath} /></View>
        </Pressable>
        <View style={styles.wave}>{[0.4, 0.7, 1, 0.6, 0.9, 0.5, 0.8, 0.4, 0.6].map((value, i) => <Animated.View key={i} style={[styles.bar, { backgroundColor: voiceColor, height: call.phase === 'speaking' ? 8 + value * 18 : 4 + value * call.level * 30, opacity: call.phase === 'speaking' ? breath.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) : 0.8 }]} />)}</View>
        <Text accessibilityLiveRegion="polite" style={styles.status}>{status[call.phase]}</Text>
        <Text style={styles.callHint}>{call.phase === 'ready' ? 'Pastdagi tugmani bosing va gapiring.' : call.phase === 'listening' ? (call.listensByItself ? 'Gapiring — to‘xtasangiz o‘zi yuboriladi.' : 'Gapirib bo‘lgach, tugmani yana bosing.') : call.phase === 'speaking' ? 'Gapni bo‘lmoqchi bo‘lsangiz personajni bosing.' : call.phase === 'thinking' ? 'Javob tayyorlanmoqda.' : ''}</Text>{call.voiceSource ? <Text style={[styles.callHint, { opacity: 0.7, fontSize: 12 }]}>{VOICE_LABEL[call.voiceSource]}</Text> : null}
        {call.error ? <View style={{ marginTop: 18, paddingHorizontal: 20, alignSelf: 'stretch' }}><Notice message={call.error} /><Pressable accessibilityRole="button" hitSlop={14} onPress={call.resume}><Text style={styles.link}>Davom etish →</Text></Pressable></View> : null}
        {call.phase === 'idle' ? <Pressable onPress={() => void call.start(sessionId)} style={[styles.primary, { marginTop: 20 }]}><Text style={styles.primaryText}>Suhbatni davom ettirish</Text></Pressable> : null}
      </View>
      <View style={styles.controls}>
        <Pressable accessibilityRole="button" accessibilityLabel="AI javobiga shikoyat qilish" accessibilityState={{ disabled: !call.lastTurnId }} disabled={!call.lastTurnId} onPress={() => setReportOpen(true)} style={[styles.control, { opacity: call.lastTurnId ? 1 : 0.4 }]}><Ionicons name="flag-outline" size={24} color={colors.text} /></Pressable>
        <TalkButton phase={call.phase} level={call.level} onPress={call.talk} />
        <Pressable accessibilityLabel="Suhbatni tugatish" onPress={end} style={[styles.control, { borderColor: 'transparent', backgroundColor: `${colors.danger}20` }]}><Ionicons name="call-outline" size={26} color={colors.danger} style={{ transform: [{ rotate: '135deg' }] }} /></Pressable>
      </View>
      <Text style={styles.footer}>AI javoblari xato bo‘lishi mumkin.</Text>
    </View>}
    <CompanionCharacterSheet visible={sheetOpen} characters={data.characters} selectedId={data.characterId} onClose={() => setSheetOpen(false)} onSelect={async characterId => setData(await companionsApi.chooseCharacter(characterId))} />
    {call.lastTurnId ? <ReportSheet visible={reportOpen} targetType="AI_TURN" targetId={call.lastTurnId} onClose={() => setReportOpen(false)} /> : null}
  </SafeAreaView>;
}

const createStyles = (c: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 18, paddingBottom: 24, gap: 14, width: '100%', maxWidth: 560, alignSelf: 'center' },
  startBar: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
  hero: { height: 340, borderRadius: 30, overflow: 'hidden', justifyContent: 'flex-end' },
  heroArt: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', paddingBottom: 70 },
  heroText: { padding: 20, gap: 6 },
  heroEyebrow: { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '800', letterSpacing: 1.6 },
  heroTitle: { color: '#fff', fontSize: 28, lineHeight: 33, fontWeight: '900' },
  heroDetail: { color: 'rgba(255,255,255,0.88)', fontSize: 13, lineHeight: 19 },
  character: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
  characterAvatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  characterLetter: { fontSize: 18, fontWeight: '900' },
  change: { color: c.accent, fontSize: 12, fontWeight: '800' },
  label: { color: c.text, fontSize: 14, fontWeight: '700', lineHeight: 21 },
  hint: { color: c.muted, fontSize: 11, lineHeight: 18 },
  primary: { backgroundColor: c.primary, borderRadius: 18, padding: 17, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 },
  primaryText: { color: c.onPrimary, fontSize: 16, fontWeight: '800' },
  disabled: { opacity: 0.4 },
  link: { color: c.accent, textDecorationLine: 'underline', fontSize: 13, paddingVertical: 9, textAlign: 'center' },
  call: { flex: 1, padding: 20 },
  callHeader: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  live: { fontSize: 10, letterSpacing: 2, fontWeight: '800' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  orbStage: { width: 300, height: 300, alignItems: 'center', justifyContent: 'center' },
  wave: { height: 38, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4, marginBottom: 19 },
  bar: { width: 4, borderRadius: 4 },
  status: { color: c.text, fontSize: 19, fontWeight: '600', textAlign: 'center' },
  callHint: { color: c.muted, fontSize: 12, lineHeight: 20, textAlign: 'center', maxWidth: 240, marginTop: 11, minHeight: 40 },
  controls: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: 26, paddingBottom: 13 },
  control: { width: 66, height: 66, borderRadius: 33, marginTop: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
  footer: { color: c.muted, fontSize: 10, textAlign: 'center', marginTop: 15, marginBottom: 8 },
});
