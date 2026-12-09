import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NeedWordsModal } from '../../components/need-words-modal';
import { usePremiumGate, usePremiumSheet } from '../../components/premium-sheet';
import { FlashcardGame } from '../../components/games/flashcard-game';
import { BlocksGame } from '../../components/games/blocks-game';
import { GameResultView, type GameResultItem } from '../../components/games/game-result-view';
import { GameTopBar, type GameTopBarChip } from '../../components/games/game-top-bar';
import { MatchGame } from '../../components/games/match-game';
import { MixedGame } from '../../components/games/mixed-game';
import { QuizGame } from '../../components/games/quiz-game';
import { ShooterGame } from '../../components/games/shooter-game';
import { Card, CenterState, Notice, PrimaryButton } from '../../components/ui';
import { api, ApiError, jsonBody } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import type { BlocksRecord } from '../../lib/blocks-record';
import { blocksRecordStore } from '../../lib/blocks-record-storage';
import { useGameSounds } from '../../lib/game-sounds';
import type { ArcadeSummary, GameAnswer, GameProgress, GameResult, GameSession, GameType, KanjiGameMode, SessionWord } from '../../lib/games';
import { GAME_SHORT_TITLES, GAME_TITLES, isGameHidden, isGameLocked, isPremiumGame, KANJI_GAME_TYPES } from '../../lib/games';
import { FEATURES } from '../../lib/features';
import { useTheme, type ThemeColors, themeColor } from '../../lib/theme';

const validTypes = Object.keys(GAME_TITLES) as GameType[];
const directStartLimits: Partial<Record<GameType, number>> = { FLASHCARD: 30, TEST: 20, MATCH: 200, WRITE: 20, BLOCKS: 20 };
/** Kanji sessions start at once with these sizes (the server caps them too). */
const kanjiLimits: Partial<Record<GameType, number>> = { FLASHCARD: 20, TEST: 10, MATCH: 20 };
const KANJI_SETS = ['saved', 'due', 'level', 'category'] as const;
type KanjiSet = (typeof KANJI_SETS)[number];
const noProgress: GameProgress = { done: 0, total: 0, correct: 0 };

const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/games'));

/** The subtitle under the end-screen score: what was played. */
function setLabel(kanji: boolean, opts: { set: KanjiSet; value?: string; name?: string; mode: KanjiGameMode; type: GameType; dueOnly: boolean; topicId?: string; bookId?: string }): string {
  if (kanji) {
    const base = opts.name || (opts.set === 'saved' ? 'Saqlangan kanjilar' : opts.set === 'due' ? 'Takrorlash' : opts.set === 'level' ? opts.value || 'N5' : 'Bo‘lim');
    return opts.type === 'TEST' ? `${base} · ${opts.mode === 'reading' ? 'o‘qilish' : 'ma’no'}` : base;
  }
  if (opts.dueOnly) return 'Takrorlash';
  if (opts.topicId) return opts.name ? `Mavzu: ${opts.name}` : 'Mavzu';
  if (opts.bookId) return opts.name ? `Kitob: ${opts.name}` : 'Kitob';
  return 'Saqlangan so‘zlar';
}

/** The one game screen for words and kanji (docs/GAMES_UNIFIED.md). */
export default function GameScreen() {
  const { colors, styles } = useTheme(createStyles);
  const params = useLocalSearchParams<{ type: string; dueOnly?: string; topicId?: string; bookId?: string; source?: string; set?: string; value?: string; name?: string; kanjiMode?: string }>();
  const { type: routeType, dueOnly: routeDueOnly, topicId, bookId } = params;
  const type = validTypes.find((entry) => entry === routeType);
  const kanji = FEATURES.kanji && params.source === 'kanji';
  const kanjiSet: KanjiSet = KANJI_SETS.find((entry) => entry === params.set) ?? 'saved';
  const kanjiValue = params.value || undefined;
  const kanjiMode: KanjiGameMode = params.kanjiMode === 'reading' ? 'reading' : 'meaning';
  const kanjiUnsupported = kanji && !!type && !KANJI_GAME_TYPES.includes(type);
  const usesGestures = type === 'BLOCKS' || type === 'FLASHCARD';
  const directStartLimit = type ? (kanji ? kanjiLimits[type] : directStartLimits[type]) : undefined;
  const startsImmediately = kanji || directStartLimit !== undefined || (type === 'MIXED' && routeDueOnly === 'true');
  const autoStartKey = startsImmediately && !kanjiUnsupported
    ? `${type}:${topicId ?? ''}:${bookId ?? ''}:${routeDueOnly ?? ''}:${kanji ? `kanji:${kanjiSet}:${kanjiValue ?? ''}:${kanjiMode}` : ''}` : null;
  const { refreshUser, user } = useAuth();
  // A game hidden in this build (lib/games isGameHidden) never starts, even from a deep link.
  const hidden = !!type && isGameHidden(type);
  const locked = !!type && (hidden || isGameLocked(type, user?.role));
  const [limit, setLimit] = useState(10);
  const [dueOnly, setDueOnly] = useState(routeDueOnly === 'true');
  const [session, setSession] = useState<GameSession | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  /** The words of the finished session, for the end-screen list. */
  const [playedWords, setPlayedWords] = useState<SessionWord[]>([]);
  const [progress, setProgress] = useState<GameProgress>(noProgress);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** "Save some words first" — shown as a dialog, not as a red error. */
  const [needWords, setNeedWords] = useState<string | null>(null);
  /** A kanji set with too few kanji: a friendly empty state instead of an error. */
  const [noKanji, setNoKanji] = useState<string | null>(null);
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
    // Block the system back gesture; the close button still leaves the game.
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, [usesGestures]));

  // Arcade games are Premium: the screen sits behind the paywall for free learners.
  usePremiumGate('games', !!type && isPremiumGame(type) && !locked);

  // MATCH shows the elapsed time in the top bar while a board is being played.
  const matchRunning = type === 'MATCH' && !!session && !busy && !pendingAnswers && !result;
  useEffect(() => {
    if (!matchRunning) return;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [matchRunning]);

  const start = useCallback(async () => {
    if (!type || locked || kanjiUnsupported || startingRef.current) return;
    startingRef.current = true;
    stopSounds();
    setBusy(true); setError(''); setNoKanji(null); setQuotaExceeded(false); setResult(null); setSession(null); setPendingAnswers(null); setArcade(null); setNewRecord(false); setProgress(noProgress); setSeconds(0); submittingRef.current = false;
    try {
      const requestedLimit = directStartLimit ?? (type === 'SHOOTER' ? Math.min(limit, 12) : limit);
      const query = new URLSearchParams({ type, limit: String(requestedLimit) });
      if (kanji) {
        query.set('source', 'kanji'); query.set('set', kanjiSet);
        if (kanjiValue) query.set('value', kanjiValue);
        if (type === 'TEST') query.set('kanjiMode', kanjiMode);
      } else {
        if (dueOnly) query.set('dueOnly', 'true');
        if (topicId) query.set('topicId', topicId);
        if (bookId) query.set('bookId', bookId);
      }
      const next = await api<GameSession>(`/games/session?${query.toString()}`);
      if (!next.words.length) throw new Error(kanji ? 'Bu to‘plamda kanji topilmadi.' : 'Mashq uchun so‘z topilmadi. Avval so‘zlarni saqlang.');
      setSession(next);
      setProgress({ done: 0, total: type === 'MIXED' ? next.rounds?.length ?? 0 : next.words.length, correct: 0 });
      void refreshUser().catch(() => {});
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 402) {
        setQuotaExceeded(true);
        openPremium('games', { detail: cause.message, onDismiss: () => router.canGoBack() && router.back() });
      }
      else if (cause instanceof ApiError && cause.code === 'NOT_ENOUGH_WORDS') setNeedWords(cause.message);
      else if (cause instanceof ApiError && cause.code === 'NOT_ENOUGH_KANJI') setNoKanji(cause.message);
      else setError(cause instanceof Error ? cause.message : 'Mashq boshlanmadi.');
    }
    finally { startingRef.current = false; setBusy(false); }
  }, [type, locked, kanjiUnsupported, directStartLimit, limit, kanji, kanjiSet, kanjiValue, kanjiMode, dueOnly, topicId, bookId, refreshUser, stopSounds, openPremium]);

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
      const next = await api<GameResult>('/games/submit', jsonBody({ sessionId: session.sessionId, answers }));
      setPlayedWords(session.words);
      setResult(next); setSession(null); setPendingAnswers(null);
      void refreshUser().catch(() => {});
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Natija yuborilmadi.'); submittingRef.current = false; }
    finally { await recordSaving; setBusy(false); }
  }

  // Kanji TEST answer options: the session's kanji plus same-level distractors. Memoised so the
  // shuffled options stay put while the top bar re-renders the screen.
  const distractorPool = useMemo(() => session?.distractors?.length ? [...session.words, ...session.distractors] : undefined, [session]);

  const toggleSound = () => { stopSounds(); setSoundsMuted((value) => !value); };
  const emptyBar = <GameTopBar done={0} total={1} onClose={leave} />;
  if (!type || hidden) return <SafeAreaView edges={['top']} style={styles.root}>{emptyBar}<CenterState title="O‘yin topilmadi" /></SafeAreaView>;
  if (locked) return <SafeAreaView edges={['top']} style={styles.root}>{emptyBar}<CenterState icon="lock-closed-outline" title="Kosmik hozircha yopiq" detail="O‘yin sinov bosqichida." action="O‘yinlarga qaytish" onAction={() => router.replace('/(tabs)/games')} /></SafeAreaView>;
  if (kanjiUnsupported) return <SafeAreaView edges={['top']} style={styles.root}>{emptyBar}<CenterState icon="albums-outline" title="Bu o‘yin kanji bilan ishlamaydi" detail="Kanji uchun Flashcard, Variantli test yoki Mos juftliklarni tanlang." action="O‘yinlarga qaytish" onAction={leave} /></SafeAreaView>;

  const shortName = GAME_SHORT_TITLES[type];
  const subtitle = setLabel(kanji, { set: kanjiSet, value: kanjiValue, name: params.name, mode: kanjiMode, type, dueOnly, topicId, bookId });
  const finished = !!result || !!pendingAnswers;
  const barTotal = progress.total || 1;
  const chip: GameTopBarChip = type === 'MATCH' ? { kind: 'time', seconds } : { kind: 'score', value: result ? (result.answerStats?.correct ?? result.totalCorrect) : progress.correct, label: type === 'FLASHCARD' ? 'Bilaman' : undefined };
  const topBar = <GameTopBar done={finished ? barTotal : progress.done} total={barTotal} chip={chip} sound={{ muted: soundsMuted, onToggle: toggleSound }} onClose={leave} />;

  const resultItems: GameResultItem[] = (result?.srsUpdates ?? []).flatMap((update) => {
    const word = playedWords.find((item) => item.id === update.wordId);
    if (!word) return [];
    return [{
      key: update.wordId, glyph: word.japaneseWord, answer: word.meaning, correct: update.correct,
      srs: update.srs ? { from: update.oldLevel, to: update.newLevel } : undefined,
      onPress: () => kanji ? router.push({ pathname: '/kanji/[char]', params: { char: word.id } }) : router.push({ pathname: '/word/[id]', params: { id: word.id } }),
    }];
  });
  const recordCard = type === 'BLOCKS' && blocksRecord ? <View testID="blocks-record" style={styles.recordCard}>
    <View style={styles.recordHeading}><Ionicons name="trophy-outline" size={18} color={colors.accent} /><Text style={styles.recordTitle}>{newRecord ? 'Yangi rekord!' : 'Eng yuqori natija'}</Text></View>
    <Text style={styles.recordScore}>{blocksRecord.score.toLocaleString()} ball</Text>
    <Text style={styles.arcadeDetail}>Eng yuqori kombo: {blocksRecord.maxCombo}×</Text>
    <Text style={styles.recordHint}>Shu qurilmadagi rekordingiz</Text>
  </View> : null;
  const arcadeCard = arcade || recordCard ? <>
    {arcade ? <><Text style={styles.arcadeScore}>{arcade.score} ball</Text><Text style={styles.arcadeDetail}>{arcade.detail}</Text></> : null}
    {recordCard}
  </> : undefined;
  const resultView = result ? <GameResultView
    gameName={shortName}
    correct={result.answerStats?.correct ?? result.totalCorrect}
    total={result.answerStats?.total ?? result.totalQuestions}
    subtitle={`${subtitle}${result.xpEarned > 0 ? ` · +${result.xpEarned} XP` : ''}`}
    items={resultItems}
    extra={arcadeCard}
    note={result.answerStats ? 'Juftlik moslash natijaga va SRSga ta’sir qilmaydi.' : undefined}
    badges={result.badgesEarned}
    onRestart={() => void start()}
    onClose={leave}
  /> : null;

  const kanjiTest = kanji && type === 'TEST';
  const testMode = session?.kanjiMode === 'reading' || session?.kanjiMode === 'meaning' ? session.kanjiMode : kanjiMode;
  // Audio can buffer again during replay. Keep the game mounted so questions,
  // answers and swipe animations survive those status changes.
  const gameContent = quotaExceeded ? (FEATURES.premium ? <CenterState icon="diamond-outline" title="Premium kerak" detail="Bu o‘yin Premium bilan ochiladi." action="Premiumni ko‘rish" onAction={() => openPremium('games')} /> : <CenterState icon="time-outline" title="Bugungi limit tugadi" detail="Ertaga yana o‘ynashingiz mumkin." action="Orqaga" onAction={leave} />) : noKanji ? <CenterState icon="albums-outline" title="Kanjilar yetarli emas" detail={noKanji} action="O‘yinlarga qaytish" onAction={leave} /> : <>
      {soundError ? <Notice message={soundError} /> : null}
      {error ? <Notice message={error} /> : null}
      <NeedWordsModal message={needWords} onClose={() => setNeedWords(null)} />
      {type === 'BLOCKS' && recordError ? <View><Notice message={recordError} />{arcade ? <Pressable accessibilityRole="button" onPress={() => void persistRecord(arcade)}><Text style={styles.link}>Rekordni qayta saqlash</Text></Pressable> : null}</View> : null}
      {busy || (startsImmediately && autoStartedKey.current !== autoStartKey) ? <CenterState title={session ? 'Natija saqlanmoqda' : 'Mashq tayyorlanmoqda'} busy /> : resultView ? resultView : pendingAnswers ? <View style={styles.pending}><Ionicons name="cloud-upload-outline" size={58} color={colors.primary} /><Text style={styles.pendingTitle}>Natija yuborilmadi</Text><Text style={styles.pendingSub}>Ulanishni tekshirib, qayta yuboring.</Text><PrimaryButton title="Qayta yuborish" icon="refresh-outline" onPress={() => void complete(pendingAnswers)} /></View> : session ?
        type === 'FLASHCARD' ? <FlashcardGame key={session.sessionId} words={session.words} kanji={kanji} onFeedback={feedback} onProgress={setProgress} onComplete={(answers) => void complete(answers)} /> :
        type === 'MATCH' ? <MatchGame key={session.sessionId} words={session.words} kanji={kanji} onFeedback={feedback} onProgress={setProgress} onComplete={(answers) => void complete(answers)} /> :
        type === 'MIXED' ? <MixedGame key={session.sessionId} session={session} onFeedback={feedback} onProgress={setProgress} onComplete={(answers) => void complete(answers)} /> :
        type === 'SHOOTER' ? <ShooterGame key={session.sessionId} words={session.words} onFeedback={feedback} onProgress={setProgress} onComplete={(answers, summary) => void complete(answers, summary)} /> :
        type === 'BLOCKS' ? <BlocksGame key={session.sessionId} words={session.words} record={blocksRecord} muted={soundsMuted} onProgress={setProgress} onComplete={(answers, summary) => void complete(answers, summary)} /> :
        <QuizGame key={session.sessionId} words={session.words} mode={type} onFeedback={feedback} onProgress={setProgress} onComplete={(answers) => void complete(answers)}
          kanji={kanji}
          distractorPool={kanjiTest ? distractorPool : undefined}
          prompt={kanjiTest ? testMode === 'reading' ? 'Bu kanji qanday o‘qiladi?' : 'Bu kanji nimani anglatadi?' : undefined} />
      : startsImmediately ? <View style={styles.autoRetry}><PrimaryButton title="Qayta urinish" icon="refresh-outline" onPress={() => void start()} /></View>
      : <View style={styles.setup}><Ionicons name={type === 'SHOOTER' ? 'rocket-outline' : type === 'BLOCKS' ? 'grid-outline' : 'locate-outline'} size={48} color={colors.primary} /><Text style={styles.setupTitle}>{GAME_TITLES[type]}</Text><Text style={styles.setupDetail}>{topicId ? 'Shu mavzudagi so‘zlar bilan mashq qiling.' : bookId ? 'Shu kitobdagi so‘zlar bilan mashq qiling.' : 'Saqlangan so‘zlaringiz bilan mashqni boshlang.'}</Text><Card style={styles.setupCard}>{type !== 'MIXED' ? <><Text style={styles.optionTitle}>{type === 'SHOOTER' ? 'Sayyoralar soni' : 'Savollar soni'}</Text><View style={styles.options}>{(type === 'SHOOTER' ? [5, 10, 12] : [5, 10, 15, 20]).map((count) => <Pressable key={count} onPress={() => setLimit(count)} style={[styles.option, limit === count && styles.optionSelected]}><Text style={[styles.optionText, limit === count && styles.optionTextSelected]}>{count}</Text></Pressable>)}</View></> : <Text style={styles.optionTitle}>Turli turdagi savollar bir mashqda</Text>}<Pressable onPress={() => setDueOnly(!dueOnly)} style={styles.reviewRow}><Ionicons name={dueOnly ? 'checkbox' : 'square-outline'} color={colors.primary} size={22} /><Text style={styles.reviewText}>Faqat bugun takrorlanadigan so‘zlar</Text></Pressable></Card><PrimaryButton title="Boshlash" icon="play" onPress={() => void start()} /></View>}
    </>;
  return <SafeAreaView edges={usesGestures ? ['top', 'bottom'] : ['top']} style={styles.root}>
    <Stack.Screen options={{ gestureEnabled: !usesGestures, fullScreenGestureEnabled: false }} />
    {topBar}
    {usesGestures && session && !busy && !pendingAnswers ? <View style={styles.gestureContent}>{gameContent}</View> : <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{gameContent}</ScrollView>}
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  recordCard: { alignItems: 'center', gap: 6, marginTop: 16, paddingTop: 16, width: '85%', borderTopWidth: 1, borderTopColor: colors.border }, recordHeading: { flexDirection: 'row', alignItems: 'center', gap: 6 }, recordTitle: { color: colors.accent, fontSize: 14, fontWeight: '800' }, recordScore: { color: colors.text, fontSize: 24, fontWeight: '900' }, recordHint: { color: colors.muted, fontSize: 11 },
  gestureContent: { flex: 1, overflow: 'hidden', paddingHorizontal: 12, paddingTop: 6, paddingBottom: 6 },
  root: { flex: 1, backgroundColor: colors.background }, content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40, flexGrow: 1 }, autoRetry: { paddingTop: 24 }, setup: { gap: 21, alignItems: 'center', paddingTop: 22 }, setupTitle: { color: colors.text, fontSize: 27, fontWeight: '900' }, setupDetail: { color: colors.secondary, textAlign: 'center', fontSize: 14 }, setupCard: { width: '100%', gap: 17 }, optionTitle: { color: colors.text, fontWeight: '800', fontSize: 15 }, options: { flexDirection: 'row', gap: 9 }, option: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceSoft, borderRadius: 9, borderWidth: 1, borderColor: colors.border }, optionSelected: { borderColor: colors.primary, backgroundColor: themeColor(colors, '#3C2421') }, optionText: { color: colors.secondary, fontWeight: '800' }, optionTextSelected: { color: colors.primary }, reviewRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 5 }, reviewText: { color: colors.secondary, flex: 1, fontSize: 13 },
  pending: { alignItems: 'center', paddingTop: 38, gap: 14 }, pendingTitle: { color: colors.text, fontSize: 24, fontWeight: '900' }, pendingSub: { color: colors.secondary, marginBottom: 10 },
  arcadeScore: { color: colors.accent, fontSize: 22, fontWeight: '900' }, arcadeDetail: { color: colors.muted, fontSize: 12, marginTop: 3, textAlign: 'center' }, link: { color: colors.primary, fontWeight: '800', padding: 12 },
});
