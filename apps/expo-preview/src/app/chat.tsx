import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../components/app-background';
import { BackHeader } from '../components/back-header';
import { Notice } from '../components/ui';
import { aiApi, type AiMe, type AiSession } from '../lib/ai';
import { useSenseiCall, type CallPhase, type VoiceSource } from '../lib/use-sensei-call';
import { useTheme, type ThemeColors } from '../lib/theme';
import { useAuth } from '../lib/auth';
import { ensureAiSharingConsent, revokeAiSharingConsent } from '../lib/ai-privacy';
import { usePremiumGate, usePremiumSheet } from '../components/premium-sheet';
import { ReportSheet } from '../components/report-sheet';
import { TalkButton } from '../components/talk-button';
import { prepareSupertonic } from '../lib/supertonic/speak';
import { FEATURES } from '../lib/features';
/** Under the call status: who is voicing the replies (helps the admin test the voice settings). */
const VOICE_LABEL: Record<VoiceSource, string> = { live: 'Ovoz: Gemini Live', supertonic: 'Ovoz: telefonda (Supertonic)', phone: 'Ovoz: telefon ovozi', server: 'Ovoz: server' };


const FOXES: Record<string, number> = {
  angry: require('../../assets/ai/angry.png'), strict: require('../../assets/ai/strict.png'),
  classic: require('../../assets/ai/classic.png'), friendly: require('../../assets/ai/friendly.png'),
};
const STATUS: Record<CallPhase, string> = { idle: 'Suhbat to‘xtatildi', connecting: 'Mikrofon ulanmoqda', listening: 'Sizni tinglayapman', thinking: 'Bir oz o‘ylab olay…', speaking: 'Sensei gapiryapti', ready: 'Navbat sizda', error: 'Suhbat to‘xtab qoldi' };

export default function ChatScreen() {
  const { user } = useAuth();
  const { colors, styles } = useTheme(createStyles);
  const { width } = useWindowDimensions();
  const cardWidth = width - 36;
  const [me, setMe] = useState<AiMe | null>(null), [session, setSession] = useState<AiSession | null>(null);
  const [index, setIndex] = useState(0), [adult, setAdult] = useState(false), [busy, setBusy] = useState(false);
  const [error, setError] = useState(''), [termsOpen, setTermsOpen] = useState(false), [agree, setAgree] = useState(false), [age, setAge] = useState(false);
  const rail = useRef<ScrollView>(null), lock = useRef(false);
  const breath = useRef(new Animated.Value(0)).current;
  // Closed only when the free tier has no daily AI allowance (see lib/premium.ts aiOpen).
  usePremiumGate('ai');
  // dailyReplies 0 means no daily cap.
  const repliesLeft = me && me.dailyReplies > 0 ? Math.max(0, me.dailyReplies - me.usage.repliesToday) : null;
  const [reportOpen, setReportOpen] = useState(false);
  const { openPremium } = usePremiumSheet();
  const call = useSenseiCall((detail) => openPremium('ai', { detail }));
  const persona = me?.personas[index], current = me?.personas.find(p => p.id === session?.personaId) || persona;
  async function load() { try { const value = await aiApi.me(); setMe(value); setIndex(i => Math.min(i, value.personas.length - 1)); } catch (e) { setError(message(e)); } }
  useEffect(() => { void load(); }, []);
  // The phone-side voice model (admin «Supertonic»): downloaded on Wi-Fi and warmed up before the call.
  useEffect(() => { prepareSupertonic(); }, []);
  useEffect(() => {
    const animation = Animated.loop(Animated.sequence([Animated.timing(breath, { toValue: 1, duration: call.phase === 'speaking' ? 650 : 1900, useNativeDriver: true }), Animated.timing(breath, { toValue: 0, duration: call.phase === 'speaking' ? 800 : 1900, useNativeDriver: true })]));
    animation.start(); return () => animation.stop();
  }, [breath, call.phase]);
  async function begin(accepted = false) {
    if (!me || !persona || lock.current) return;
    if (adult && !me.adultAccepted && !accepted) { setAgree(false); setAge(false); setTermsOpen(true); return; }
    lock.current = true; setBusy(true); setError('');
    try { if (!user || !await ensureAiSharingConsent(user.id)) return; const s = await aiApi.start(persona.id, FEATURES.adultAi && adult); setSession({ ...s, turns: [] }); await call.start(s.id); }
    catch (e) { setError(message(e)); } finally { lock.current = false; setBusy(false); }
  }
  async function accept() {
    if (!me || !age || !agree || lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try { if (!user || !await ensureAiSharingConsent(user.id)) return; setMe(await aiApi.consent(me.termsVersion, true)); setTermsOpen(false); const s = await aiApi.start(persona!.id, true); setSession({ ...s, turns: [] }); await call.start(s.id); }
    catch (e) { setError(message(e)); } finally { lock.current = false; setBusy(false); }
  }
  function end() { call.end(); setSession(null); void load(); }
  function choose(i: number) { setIndex(i); setAdult(false); rail.current?.scrollTo({ x: cardWidth * i, animated: true }); }
  return <SafeAreaView edges={['top', 'bottom']} style={styles.root}><AppBackground />{!session && <BackHeader title="Sensei AI" />}
    {!session ? <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.top}><Text style={styles.eyebrow}>KITSUGO · OVOZLI SUHBAT</Text><Ionicons name="headset-outline" size={22} color={colors.muted} /></View>
      {error ? <Notice message={error} /> : null}
      {!me ? <View style={styles.center}><ActivityIndicator color={colors.primary} /><Text style={styles.detail}>Xarakterlar yuklanmoqda…</Text><Pressable onPress={() => void load()}><Text style={styles.link}>Qayta yuklash</Text></Pressable></View> : !me.enabled ? <Text style={styles.detail}>AI vaqtincha o‘chirilgan. Keyinroq qayting.</Text> : <>
        <Text style={styles.heading}>Suhbatdoshingizni{ '\n' }tanlang.</Text><Text style={styles.detail}>Har bir tulkining o‘z fe’li bor. Surib tanlang va gap boshlang.</Text>
        {repliesLeft !== null ? <Text testID="ai-replies-left" style={styles.hint}>{repliesLeft > 0 ? `Bugun yana ${repliesLeft} ta javob olishingiz mumkin.` : 'Bugungi javoblar tugadi. Ertaga yangilanadi.'}</Text> : null}
        <ScrollView ref={rail} horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ width: cardWidth, marginTop: 16 }} onMomentumScrollEnd={event => { setIndex(Math.round(event.nativeEvent.contentOffset.x / cardWidth)); setAdult(false); }}>
          {me.personas.map(p => <View key={p.id} style={[styles.card, { width: cardWidth, backgroundColor: `${p.color}0E`, borderColor: `${p.color}40` }]}><Image source={FOXES[p.id] || FOXES.classic} contentFit="contain" accessibilityLabel={p.name} style={styles.characterImage} /><View style={styles.tag}><View style={[styles.tagDot, { backgroundColor: p.color }]} /><Text style={[styles.tagText, { color: p.color }]}>YAPONCHA SUHBAT</Text></View><Text style={styles.personaName}>{p.name}</Text><Text style={[styles.detail, styles.cardDescription]}>{p.description}</Text></View>)}
        </ScrollView>
        <View style={styles.dots}><Pressable accessibilityLabel="Oldingi xarakter" disabled={index === 0} onPress={() => choose(index - 1)}><Ionicons name="chevron-back" size={21} color={index ? colors.secondary : colors.border} /></Pressable>{me.personas.map((p, i) => <Pressable accessibilityRole="radio" accessibilityLabel={p.name} accessibilityState={{ checked: index === i }} key={p.id} onPress={() => choose(i)} style={[styles.dot, { width: i === index ? 24 : 6, backgroundColor: i === index ? p.color : colors.border }]} />)}<Pressable accessibilityLabel="Keyingi xarakter" disabled={index === me.personas.length - 1} onPress={() => choose(index + 1)}><Ionicons name="chevron-forward" size={21} color={index < me.personas.length - 1 ? colors.secondary : colors.border} /></Pressable></View>
        {FEATURES.adultAi && persona?.adultAllowed && me.adultAvailable && <Pressable accessibilityRole="switch" accessibilityState={{ checked: adult }} onPress={() => setAdult(v => !v)} style={styles.adult}><View style={{ flex: 1 }}><Text style={styles.label}>18+ hazil</Text><Text style={styles.hint}>Keskinroq kinoya. Faqat rozilik bilan.</Text></View><Ionicons name={adult ? 'toggle' : 'toggle-outline'} size={34} color={adult ? colors.primary : colors.muted} /></Pressable>}
        <Pressable disabled={busy} onPress={() => void begin()} style={[styles.primary, busy && styles.disabled]}><Ionicons name="mic" size={21} color={colors.onPrimary} /><Text style={styles.primaryText}>{busy ? 'Ulanmoqda…' : 'Gaplashishni boshlash'}</Text></Pressable><Text style={[styles.hint, { textAlign: 'center' }]}>Avval Sensei salom beradi. Keyin tugmani bosib gapiring va yana bosib yuboring.</Text>
        {FEATURES.adultAi && me.adultAccepted && <Pressable disabled={busy} onPress={async () => { try { setMe(await aiApi.consent(me.termsVersion, false)); setAdult(false); } catch (e) { setError(message(e)); } }}><Text style={[styles.link, { textAlign: 'center' }]}>18+ roziligini bekor qilish</Text></Pressable>}
        <Pressable onPress={() => router.push('/ai-terms')}><Text style={[styles.link, { textAlign: 'center' }]}>AI shartlari va maxfiylik</Text></Pressable>
        <Pressable disabled={busy} onPress={async () => { try { if (user) await revokeAiSharingConsent(user.id); } catch (e) { setError(message(e)); } }}><Text style={[styles.link, { textAlign: 'center' }]}>AI’ga ma’lumot yuborish roziligini bekor qilish</Text></Pressable>
      </>}
    </ScrollView> : <View style={styles.call}>
      <View style={styles.callHeader}><Pressable accessibilityLabel="Suhbatni tugatib qaytish" onPress={end}><Ionicons name="arrow-back" size={22} color={colors.text} /></Pressable><View style={{ flex: 1 }}><Text style={styles.label}>{current?.name || 'Sensei'}</Text><Text style={styles.hint}>{session.adult ? '18+ hazil · ' : ''}Ovozli suhbat</Text></View><Text style={styles.eyebrow}>LIVE</Text></View>
      <View style={styles.stage}>
        <Pressable onPress={call.interrupt} accessibilityLabel={call.phase === 'speaking' ? 'Sensei ovozini to‘xtatib gapirish' : 'KitsuGO oq tulkisi'} style={styles.foxStage}>
          <Animated.View pointerEvents="none" style={[styles.halo, { backgroundColor: `${current?.color || colors.primary}18`, opacity: breath.interpolate({ inputRange: [0, 1], outputRange: [.4, 1] }), transform: [{ scale: breath.interpolate({ inputRange: [0, 1], outputRange: [.8, 1.15] }) }] }]} />
          <Animated.View style={{ transform: [{ translateY: breath.interpolate({ inputRange: [0, 1], outputRange: [3, -5] }) }, { scale: 1 + call.level * .035 }] }}><Image source={require('../../assets/mascot/fox-v1/fox-welcome-v1.png')} contentFit="contain" accessible={false} style={styles.callFox} /></Animated.View>
        </Pressable>
        <View style={styles.wave}>{[.4, .7, 1, .6, .9, .5, .8, .4, .6].map((value, i) => <Animated.View key={i} style={[styles.bar, { backgroundColor: current?.color || colors.primary, height: call.phase === 'speaking' ? 8 + value * 18 : 4 + value * call.level * 30, opacity: call.phase === 'speaking' ? breath.interpolate({ inputRange: [0, 1], outputRange: [.35, 1] }) : .8 }]} />)}</View>
        <Text accessibilityLiveRegion="polite" style={styles.status}>{STATUS[call.phase]}</Text><Text style={styles.callHint}>{call.phase === 'ready' ? 'Pastdagi tugmani bosing va gapiring.' : call.phase === 'listening' ? (call.listensByItself ? 'Gapiring — to‘xtasangiz o‘zi yuboriladi.' : 'Gapirib bo‘lgach, tugmani yana bosing.') : call.phase === 'speaking' ? 'Gapni bo‘lmoqchi bo‘lsangiz tulkini bosing.' : call.phase === 'thinking' ? 'Yaponcha suhbatimiz davom etadi.' : ''}</Text>{call.voiceSource ? <Text style={[styles.callHint, { opacity: 0.7, fontSize: 12 }]}>{VOICE_LABEL[call.voiceSource]}</Text> : null}
        {call.error ? <View style={{ marginTop: 18, paddingHorizontal: 20 }}><Notice message={call.error} /><Pressable accessibilityRole="button" hitSlop={14} onPress={call.resume}><Text style={[styles.link, { textAlign: 'center' }]}>Davom etish →</Text></Pressable></View> : null}
        {call.phase === 'idle' && <Pressable onPress={() => void call.start(session.id)} style={[styles.primary, { marginTop: 20 }]}><Text style={styles.primaryText}>Suhbatni davom ettirish</Text></Pressable>}
      </View>
      <View style={styles.controls}><Pressable accessibilityRole="button" accessibilityLabel="Sensei javobiga shikoyat qilish" accessibilityState={{ disabled: !call.lastTurnId }} disabled={!call.lastTurnId} onPress={() => setReportOpen(true)} style={[styles.control, { borderColor: colors.border, backgroundColor: colors.surface, opacity: call.lastTurnId ? 1 : 0.4 }]}><Ionicons name="flag-outline" size={24} color={colors.text} /></Pressable><TalkButton phase={call.phase} level={call.level} onPress={call.talk} /><Pressable accessibilityLabel="Suhbatni tugatish" onPress={end} style={[styles.control, { borderColor: 'transparent', backgroundColor: `${colors.danger}20` }]}><Ionicons name="call-outline" size={26} color={colors.danger} style={{ transform: [{ rotate: '135deg' }] }} /></Pressable></View><Text style={styles.footer}>AI javoblari xato bo‘lishi mumkin.</Text>
    </View>}
    {call.lastTurnId ? <ReportSheet visible={reportOpen} targetType="AI_TURN" targetId={call.lastTurnId} onClose={() => setReportOpen(false)} /> : null}
    <Modal visible={termsOpen} transparent animationType="fade" onRequestClose={() => setTermsOpen(false)}><View style={styles.overlay}><View style={styles.modal}><View style={styles.top}><Text style={styles.modalTitle}>18+ hazilga tayyormisiz?</Text><Pressable accessibilityLabel="Yopish" onPress={() => setTermsOpen(false)}><Ionicons name="close" size={23} color={colors.text} /></Pressable></View><Text style={styles.detail}>Bu rejimda Sensei keskinroq hazil va qo‘pol iboralar ishlatishi mumkin. Istalgan payt chiqishingiz mumkin.</Text><Pressable onPress={() => router.push('/ai-terms')}><Text style={styles.link}>18+ rejim shartlarini o‘qish ↗</Text></Pressable><Check checked={agree} title="Shartlarga roziman." onPress={() => setAgree(v => !v)} /><Check checked={age} title="Men 18 yoshdaman yoki undan kattaman." onPress={() => setAge(v => !v)} /><Pressable disabled={busy || !agree || !age} onPress={() => void accept()} style={[styles.primary, (busy || !agree || !age) && styles.disabled]}><Text style={styles.primaryText}>{busy ? 'Ulanmoqda…' : 'Roziman, suhbatni boshlash'}</Text></Pressable></View></View></Modal>
  </SafeAreaView>;
}
function message(error: unknown) { return error instanceof Error ? error.message : 'Ovozli aloqa uzildi. Qayta urinib ko‘ring.'; }
function Check({ checked, title, onPress }: { checked: boolean; title: string; onPress: () => void }) { const { colors, styles } = useTheme(createStyles); return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={onPress} style={styles.check}><Ionicons name={checked ? 'checkbox' : 'square-outline'} size={24} color={checked ? colors.primary : colors.muted} /><Text style={[styles.label, { flex: 1, fontWeight: '400' }]}>{title}</Text></Pressable>; }
const createStyles = (c: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.background }, content: { padding: 18, paddingBottom: 36, gap: 14 }, top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, eyebrow: { color: c.primary, fontSize: 10, letterSpacing: 2, fontWeight: '800' }, heading: { color: c.text, fontSize: 32, lineHeight: 37, fontWeight: '900', letterSpacing: -1 }, detail: { color: c.secondary, fontSize: 14, lineHeight: 22 }, hint: { color: c.muted, fontSize: 11, lineHeight: 18 }, center: { alignItems: 'center', paddingVertical: 60, gap: 14 }, card: { borderWidth: 1, borderRadius: 30, padding: 24, alignItems: 'center', gap: 12 }, characterImage: { width: 250, height: 250 }, tag: { flexDirection: 'row', alignItems: 'center', gap: 6 }, tagDot: { width: 5, height: 5, borderRadius: 3 }, tagText: { fontSize: 9, fontWeight: '800', letterSpacing: 2 }, personaName: { color: c.text, fontSize: 25, fontWeight: '800', textAlign: 'center' }, cardDescription: { textAlign: 'center', minHeight: 44 }, dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 13, paddingVertical: 4 }, dot: { height: 6, borderRadius: 4 }, adult: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15, borderWidth: 1, borderColor: c.border, borderRadius: 18 }, label: { color: c.text, fontSize: 14, fontWeight: '700', lineHeight: 21 }, primary: { backgroundColor: c.primary, borderRadius: 18, padding: 17, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 }, primaryText: { color: c.onPrimary, fontSize: 16, fontWeight: '800' }, disabled: { opacity: .4 }, link: { color: c.accent, textDecorationLine: 'underline', fontSize: 13, paddingVertical: 9 }, call: { flex: 1, padding: 20 }, callHeader: { flexDirection: 'row', alignItems: 'center', gap: 14 }, stage: { flex: 1, alignItems: 'center', justifyContent: 'center' }, foxStage: { width: 300, height: 300, alignItems: 'center', justifyContent: 'center' }, halo: { position: 'absolute', width: 230, height: 230, borderRadius: 115 }, callFox: { width: 270, height: 270 }, wave: { height: 38, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4, marginBottom: 19 }, bar: { width: 4, borderRadius: 4 }, status: { color: c.text, fontSize: 19, fontWeight: '600', textAlign: 'center' }, callHint: { color: c.muted, fontSize: 12, lineHeight: 20, textAlign: 'center', maxWidth: 240, marginTop: 11, minHeight: 40 }, controls: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: 26, paddingBottom: 13 }, control: { width: 66, height: 66, borderRadius: 33, marginTop: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1 }, footer: { color: c.muted, fontSize: 10, textAlign: 'center', marginTop: 15, marginBottom: 8 }, overlay: { flex: 1, backgroundColor: '#0009', justifyContent: 'center', padding: 22 }, modal: { backgroundColor: c.surface, borderRadius: 26, padding: 23, gap: 17, borderWidth: 1, borderColor: c.border }, modalTitle: { color: c.text, fontSize: 20, fontWeight: '800', flex: 1 }, check: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
});
