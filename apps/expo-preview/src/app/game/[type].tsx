import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader } from '../../components/back-header';
import { NeedWordsModal } from '../../components/need-words-modal';
import { usePremiumGate, usePremiumSheet } from '../../components/premium-sheet';
import { FlashcardGame } from '../../components/games/flashcard-game';
import { BlocksGame } from '../../components/games/blocks-game';
import { MatchGame } from '../../components/games/match-game';
import { MixedGame } from '../../components/games/mixed-game';
import { QuizGame } from '../../components/games/quiz-game';
import { ShooterGame } from '../../components/games/shooter-game';
import { Card, CenterState, Notice, PrimaryButton } from '../../components/ui';
import { api, ApiError, jsonBody } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useCourseProgress } from '../../lib/course-progress-provider';
import type { BlocksRecord } from '../../lib/blocks-record';
import { blocksRecordStore } from '../../lib/blocks-record-storage';
import { useGameSounds } from '../../lib/game-sounds';
import type { ArcadeSummary, GameAnswer, GameResult, GameSession, GameType } from '../../lib/games';
import { isGameHidden, isGameLocked, isPremiumGame } from '../../lib/games';
import { FEATURES } from '../../lib/features';
import { useTheme, type ThemeColors, themeColor } from '../../lib/theme';

const labels: Record<GameType, string> = { FLASHCARD: 'Flashcard', TEST: 'Test', MATCH: 'Juftlik moslash', WRITE: 'Yozish mashqi', SHOOTER: 'Space Shooter', BLOCKS: 'Blok jumboq', MIXED: 'Aralash mashq' };
const validTypes = Object.keys(labels) as GameType[];
const directStartLimits: Partial<Record<GameType, number>> = { FLASHCARD: 30, TEST: 20, MATCH: 200, WRITE: 20, BLOCKS: 20 };

export default function GameScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { type: routeType, dueOnly: routeDueOnly, topicId, bookId, courseLessonId } = useLocalSearchParams<{ type: string; dueOnly?: string; topicId?: string; bookId?: string; courseLessonId?: string }>();
  const { refresh: refreshCourse } = useCourseProgress();
  const type = validTypes.find((entry) => entry === routeType);
  const usesGestures = type === 'BLOCKS' || type === 'FLASHCARD';
  const directStartLimit = type ? directStartLimits[type] : undefined;
  const startsImmediately = directStartLimit !== undefined || (type === 'MIXED' && (routeDueOnly === 'true' || !!courseLessonId));
  const autoStartKey = startsImmediately ? `${type}:${topicId ?? ''}:${bookId ?? ''}:${routeDueOnly ?? ''}:${courseLessonId ?? ''}` : null;
  const { refreshUser, user } = useAuth();
  // A game hidden in this build (lib/games isGameHidden) never starts, even from a deep link.
  const hidden = !!type && isGameHidden(type);
  const locked = !!type && (hidden || isGameLocked(type, user?.role));
  const [limit, setLimit] = useState(10);
  const [dueOnly, setDueOnly] = useState(routeDueOnly === 'true');
  const [session, setSession] = useState<GameSession | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** "Save some words first" — shown as a dialog, not as a red error. */
  const [needWords, setNeedWords] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const { openPremium } = usePremiumSheet();
  const [pendingAnswers, setPendingAnswers] = useState<GameAnswer[] | null>(null);
  const [arcade, setArcade] = useState<ArcadeSummary | null>(null);
  const [blocksRecord, setBlocksRecord] = useState<BlocksRecord | null>(null);
  const [newRecord, setNewRecord] = useState(false);
  const [recordError, setRecordError] = useState('');
  const recordRevision = useRef(0);
  const [soundsMuted, setSoundsMuted] = useState(false);
  const { play: playSound, stop: stopSounds, error: soundError } = useGameSounds(soundsMuted, !!type && type !== 'BLOCKS' && !locked);
  const feedback = useCallback((correct: boolean) => playSound(correct ? 'correct' : 'wrong'), [playSound]);
  const completedSoundSession = useRef<string | null>(null);
  const submittingRef = useRef(false);
  const startingRef = useRef(false);
  const autoStartedKey = useRef<string | null>(null);

  useEffect(() => {
    const revision = ++recordRevision.current;
    setBlocksRecord(null); setRecordError(''); setNewRecord(false);
    if (type !== 'BLOCKS' || !user?.id) return;
    let active = true;
    void blocksRecordStore.read(user.id).then(record => {
      if (active && revision === recordRevision.current) setBlocksRecord(record);
    }).catch(() => {
      if (active && revision === recordRevision.current) setRecordError('Rekordni o‘qib bo‘lmadi.');
    });
    return () => { active = false; };
  }, [type, user?.id]);

  async function persistRecord(summary: ArcadeSummary) {
    if (!user?.id) return;
    const revision = ++recordRevision.current;
    try {
      const saved = await blocksRecordStore.save(user.id, { score: summary.score, maxCombo: summary.maxCombo ?? 0 });
      if (revision !== recordRevision.current) return;
      setBlocksRecord(saved.record); setNewRecord(saved.newScore || saved.newCombo); setRecordError('');
    } catch {
      if (revision === recordRevision.current) setRecordError('Rekord saqlanmadi. Qayta urinib ko‘ring.');
    }
  }

  useFocusEffect(useCallback(() => {
    if (!usesGestures || Platform.OS !== 'android') return;
    // Block the system back gesture; the header button still calls router.back().
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, [usesGestures]));

  // Arcade games are Premium: the screen sits behind the paywall for free learners.
  usePremiumGate('games', !!type && isPremiumGame(type) && !locked);

  const start = useCallback(async () => {
    if (!type || locked || startingRef.current) return;
    startingRef.current = true;
    stopSounds();
    setBusy(true); setError(''); setQuotaExceeded(false); setResult(null); setSession(null); setPendingAnswers(null); setArcade(null); setNewRecord(false); submittingRef.current = false;
    try {
      const requestedLimit = directStartLimit ?? (type === 'SHOOTER' ? Math.min(limit, 12) : limit);
      const query = new URLSearchParams({ type, limit: String(requestedLimit) });
      if (dueOnly) query.set('dueOnly', 'true');
      if (topicId) query.set('topicId', topicId);
      if (bookId) query.set('bookId', bookId);
      if (courseLessonId && type !== 'MIXED') throw new Error('Kurs uchun Aralashma mashqi kerak.');
      const next = courseLessonId ? await api<GameSession>(`/courses/n5/lessons/${courseLessonId}/mixed/start`, jsonBody({})) : await api<GameSession>(`/games/session?${query.toString()}`);
      if (!next.words.length) throw new Error('Mashq uchun so‘z topilmadi. Avval so‘zlarni saqlang.');
      setSession(next);
      void refreshUser().catch(() => {});
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 402) {
        setQuotaExceeded(true);
        openPremium('games', { detail: cause.message, onDismiss: () => router.canGoBack() && router.back() });
      }
      else if (cause instanceof ApiError && cause.code === 'NOT_ENOUGH_WORDS') setNeedWords(cause.message);
      else setError(cause instanceof Error ? cause.message : 'Mashq boshlanmadi.');
    }
    finally { startingRef.current = false; setBusy(false); }
  }, [type, locked, directStartLimit, limit, dueOnly, topicId, bookId, courseLessonId, refreshUser, stopSounds, openPremium]);

  useEffect(() => {
    if (!autoStartKey || autoStartedKey.current === autoStartKey) return;
    autoStartedKey.current = autoStartKey;
    void start();
  }, [autoStartKey, start]);

  async function complete(answers: GameAnswer[], summary?: ArcadeSummary) {
    if (!session || submittingRef.current) return;
    submittingRef.current = true;
    if (completedSoundSession.current !== session.sessionId) {
      completedSoundSession.current = session.sessionId;
      playSound('complete');
    }
    if (summary) setArcade(summary);
    const recordSaving = summary && type === 'BLOCKS' ? persistRecord(summary) : Promise.resolve();
    setPendingAnswers(answers);
    setBusy(true); setError('');
    try {
      const next = courseLessonId ? await api<GameResult>('/courses/mixed/finish', jsonBody({ sessionId: session.sessionId, answers: answers.map(({ wordId, answer, roundIndex }) => ({ wordId, answer, roundIndex })) })) : await api<GameResult>('/games/submit', jsonBody({ sessionId: session.sessionId, answers }));
      setResult(next); setSession(null); setPendingAnswers(null);
      void refreshUser().catch(() => {});
      if (courseLessonId) void refreshCourse();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Natija yuborilmadi.'); submittingRef.current = false; }
    finally { await recordSaving; setBusy(false); }
  }

  if (!type || hidden) return <SafeAreaView edges={['top']} style={styles.root}><BackHeader title="O‘yin" /><CenterState title="O‘yin topilmadi" /></SafeAreaView>;
  if (locked) return <SafeAreaView edges={['top']} style={styles.root}><BackHeader title="Kosmik" /><CenterState icon="lock-closed-outline" title="Kosmik hozircha yopiq" detail="O‘yin sinov bosqichida." action="O‘yinlarga qaytish" onAction={() => router.replace('/(tabs)/games')} /></SafeAreaView>;
  const resultAccuracy = result?.answerStats?.accuracy ?? result?.accuracy ?? 0;
  const recordCard = type === 'BLOCKS' && blocksRecord ? <View testID="blocks-record" style={styles.recordCard}>
    <View style={styles.recordHeading}><Ionicons name="trophy-outline" size={18} color={colors.accent} /><Text style={styles.recordTitle}>{newRecord ? 'Yangi rekord!' : 'Eng yuqori natija'}</Text></View>
    <Text style={styles.recordScore}>{blocksRecord.score.toLocaleString()} ball</Text>
    <Text style={styles.arcadeDetail}>Eng yuqori kombo: {blocksRecord.maxCombo}×</Text>
    <Text style={styles.recordHint}>Shu qurilmadagi rekordingiz</Text>
  </View> : null;
  // Audio can buffer again during replay. Keep the game mounted so questions,
  // answers and swipe animations survive those status changes.
  const gameContent = quotaExceeded ? (FEATURES.premium ? <CenterState icon="diamond-outline" title="Premium kerak" detail="Bu o‘yin Premium bilan ochiladi." action="Premiumni ko‘rish" onAction={() => openPremium('games')} /> : <CenterState icon="time-outline" title="Bugungi limit tugadi" detail="Ertaga yana o‘ynashingiz mumkin." action="Orqaga" onAction={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/games')} />) : <>
      {soundError ? <Notice message={soundError} /> : null}
      {courseLessonId && result ? <Text style={{ color: result.coursePassed ? colors.success : colors.danger, textAlign: 'center', fontWeight: '800', marginVertical: 12 }}>{result.coursePassed ? 'Vokabulyar bo‘limi tugallandi · +25%' : 'O‘tish uchun kamida 60% kerak. Qayta mashq qiling.'}</Text> : null}
      {error ? <Notice message={error} /> : null}
      <NeedWordsModal message={needWords} onClose={() => setNeedWords(null)} />
      {type === 'BLOCKS' && recordError ? <View><Notice message={recordError} />{arcade ? <Pressable accessibilityRole="button" onPress={() => void persistRecord(arcade)}><Text style={styles.backToGames}>Rekordni qayta saqlash</Text></Pressable> : null}</View> : null}
      {busy || (startsImmediately && autoStartedKey.current !== autoStartKey) ? <CenterState title={session ? 'Natija saqlanmoqda' : 'Mashq tayyorlanmoqda'} busy /> : result ? <View style={styles.result}><Ionicons name={resultAccuracy >= 70 ? 'trophy' : 'locate-outline'} size={58} color={colors.primary} /><Text style={styles.resultTitle}>{resultAccuracy >= 70 ? 'Ajoyib ish!' : 'Mashq yakunlandi'}</Text><Text style={styles.resultSub}>{labels[type]} yakunlandi</Text><Card style={styles.resultCard}><Text style={styles.accuracy}>{Math.round(resultAccuracy)}%</Text><Text style={styles.accuracyLabel}>{result.answerStats ? 'Test va yozish natijasi' : 'To‘g‘ri javoblar'}</Text><View style={styles.resultDivider} /><Text style={styles.resultInfo}>{result.answerStats ? `${result.answerStats.correct} ta to‘g‘ri · ${result.answerStats.wrong} ta noto‘g‘ri` : `${result.totalCorrect}/${result.totalQuestions} ta`}</Text>{result.answerStats ? <Text style={styles.resultSub}>Juftlik moslash natijaga va SRSga ta’sir qilmaydi.</Text> : null}{result.xpEarned > 0 ? <Text style={styles.resultInfo}>+{result.xpEarned} XP</Text> : null}{arcade ? <><Text style={styles.arcadeScore}>{arcade.score} ball</Text><Text style={styles.arcadeDetail}>{arcade.detail}</Text></> : null}{recordCard}</Card><PrimaryButton title="Yana o‘ynash" onPress={() => void start()} /><Pressable onPress={() => router.back()}><Text style={styles.backToGames}>O‘yinlarga qaytish</Text></Pressable></View> : pendingAnswers ? <View style={styles.result}><Ionicons name="cloud-upload-outline" size={58} color={colors.primary} /><Text style={styles.resultTitle}>Natija yuborilmadi</Text><Text style={styles.resultSub}>Ulanishni tekshirib, qayta yuboring.</Text><PrimaryButton title="Qayta yuborish" icon="refresh-outline" onPress={() => void complete(pendingAnswers)} /></View> : session ?
        type === 'FLASHCARD' ? <FlashcardGame key={session.sessionId} words={session.words} onFeedback={feedback} onComplete={(answers) => void complete(answers)} /> :
        type === 'MATCH' ? <MatchGame key={session.sessionId} words={session.words} onFeedback={feedback} onComplete={(answers) => void complete(answers)} /> :
        type === 'MIXED' ? <MixedGame key={session.sessionId} session={session} onFeedback={feedback} onComplete={(answers) => void complete(answers)} /> :
        type === 'SHOOTER' ? <ShooterGame key={session.sessionId} words={session.words} onFeedback={feedback} onComplete={(answers, summary) => void complete(answers, summary)} /> :
        type === 'BLOCKS' ? <BlocksGame key={session.sessionId} words={session.words} record={blocksRecord} onComplete={(answers, summary) => void complete(answers, summary)} /> :
        <QuizGame key={session.sessionId} words={session.words} mode={type} onFeedback={feedback} onComplete={(answers) => void complete(answers)} />
      : startsImmediately ? <View style={styles.autoRetry}><PrimaryButton title="Qayta urinish" icon="refresh-outline" onPress={() => void start()} /></View>
      : <View style={styles.setup}><Ionicons name={type === 'SHOOTER' ? 'rocket-outline' : type === 'BLOCKS' ? 'grid-outline' : 'locate-outline'} size={48} color={colors.primary} /><Text style={styles.setupTitle}>{labels[type]}</Text><Text style={styles.setupDetail}>{topicId ? 'Shu mavzudagi so‘zlar bilan mashq qiling.' : bookId ? 'Shu kitobdagi so‘zlar bilan mashq qiling.' : 'Saqlangan so‘zlaringiz bilan mashqni boshlang.'}</Text><Card style={styles.setupCard}>{type !== 'MIXED' ? <><Text style={styles.optionTitle}>{type === 'SHOOTER' ? 'Sayyoralar soni' : 'Savollar soni'}</Text><View style={styles.options}>{(type === 'SHOOTER' ? [5, 10, 12] : [5, 10, 15, 20]).map((count) => <Pressable key={count} onPress={() => setLimit(count)} style={[styles.option, limit === count && styles.optionSelected]}><Text style={[styles.optionText, limit === count && styles.optionTextSelected]}>{count}</Text></Pressable>)}</View></> : <Text style={styles.optionTitle}>Turli turdagi savollar bir mashqda</Text>}<Pressable onPress={() => setDueOnly(!dueOnly)} style={styles.reviewRow}><Ionicons name={dueOnly ? 'checkbox' : 'square-outline'} color={colors.primary} size={22} /><Text style={styles.reviewText}>Faqat bugun takrorlanadigan so‘zlar</Text></Pressable></Card><PrimaryButton title="Boshlash" icon="play" onPress={() => void start()} /></View>}
    </>;
  return <SafeAreaView edges={usesGestures ? ['top', 'bottom'] : ['top']} style={styles.root}>
    <Stack.Screen options={{ gestureEnabled: !usesGestures, fullScreenGestureEnabled: false }} />
    <BackHeader title={labels[type]} action={type !== 'BLOCKS' ? <Pressable
      accessibilityRole="button"
      accessibilityLabel={soundsMuted ? 'Ovoz effektlarini yoqish' : 'Ovoz effektlarini o‘chirish'}
      onPress={() => { stopSounds(); setSoundsMuted((value) => !value); }}
      style={styles.soundButton}
    ><Ionicons name={soundsMuted ? 'volume-mute-outline' : 'volume-high-outline'} size={22} color={soundsMuted ? colors.muted : colors.primary} /></Pressable> : undefined} />
    {usesGestures && session && !busy && !pendingAnswers ? <View style={styles.gestureContent}>{gameContent}</View> : <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{gameContent}</ScrollView>}
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  soundButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  recordCard: { alignItems: 'center', gap: 6, marginTop: 16, paddingTop: 16, width: '85%', borderTopWidth: 1, borderTopColor: colors.border }, recordHeading: { flexDirection: 'row', alignItems: 'center', gap: 6 }, recordTitle: { color: colors.accent, fontSize: 14, fontWeight: '800' }, recordScore: { color: colors.text, fontSize: 24, fontWeight: '900' }, recordHint: { color: colors.muted, fontSize: 11 },
  gestureContent: { flex: 1, overflow: 'hidden', paddingHorizontal: 12, paddingTop: 6, paddingBottom: 6 },
  root: { flex: 1, backgroundColor: colors.background }, content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40, flexGrow: 1 }, autoRetry: { paddingTop: 24 }, setup: { gap: 21, alignItems: 'center', paddingTop: 22 }, setupEmoji: { fontSize: 48 }, setupTitle: { color: colors.text, fontSize: 27, fontWeight: '900' }, setupDetail: { color: colors.secondary, textAlign: 'center', fontSize: 14 }, setupCard: { width: '100%', gap: 17 }, optionTitle: { color: colors.text, fontWeight: '800', fontSize: 15 }, options: { flexDirection: 'row', gap: 9 }, option: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceSoft, borderRadius: 9, borderWidth: 1, borderColor: colors.border }, optionSelected: { borderColor: colors.primary, backgroundColor: themeColor(colors, '#3C2421') }, optionText: { color: colors.secondary, fontWeight: '800' }, optionTextSelected: { color: colors.primary }, reviewRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 5 }, reviewText: { color: colors.secondary, flex: 1, fontSize: 13 },
  result: { alignItems: 'center', paddingTop: 38, gap: 14 }, trophy: { fontSize: 58 }, resultTitle: { color: colors.text, fontSize: 27, fontWeight: '900' }, resultSub: { color: colors.secondary, marginBottom: 10 }, resultCard: { width: '100%', alignItems: 'center', paddingVertical: 28, marginBottom: 16 }, accuracy: { color: colors.primary, fontSize: 48, fontWeight: '900' }, accuracyLabel: { color: colors.muted, marginTop: 3 }, resultDivider: { width: '85%', height: 1, backgroundColor: colors.border, marginVertical: 18 }, resultInfo: { color: colors.text, fontSize: 16, fontWeight: '800' }, arcadeScore: { color: colors.accent, fontSize: 22, fontWeight: '900', marginTop: 13 }, arcadeDetail: { color: colors.muted, fontSize: 12, marginTop: 3 }, backToGames: { color: colors.primary, fontWeight: '800', padding: 12 },
});
