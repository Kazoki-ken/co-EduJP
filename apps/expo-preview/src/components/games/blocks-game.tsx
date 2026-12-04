import { useTheme, type ThemeColors, themeColor } from '../../lib/theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { isAnswerCorrect } from '../../lib/answer-check';
import { useBlockSounds } from '../../lib/block-sounds';
import type { BlocksRecord } from '../../lib/blocks-record';
import { BLOCK_COLORS, BLOCKS_SIZE, blockFitsAnywhere, blockShapeSize, canPlaceBlock, emptyBlockGrid, newBlockTray, placeBlock, type BlockShape } from '../../lib/blocks-engine';
import { blocksAnswerPayload, type ArcadeSummary, type GameAnswer, type SessionWord } from '../../lib/games';

type Point = { x: number; y: number };
type Target = { row: number; col: number };
type Stats = { score: number; lines: number; placed: number; combo: number; maxCombo: number };
type Phase = 'playing' | 'settling' | 'question' | 'answer-feedback' | 'over';
const STARTING_LIVES = 3;

const webInteractionStyle = Platform.OS === 'web' ? { touchAction: 'none' as const, overscrollBehavior: 'none' as const, userSelect: 'none' as const } as unknown as ViewStyle : undefined; // web-only CSS, not in RN's ViewStyle type

function Piece({ shape, cell, glow = false }: { shape: BlockShape; cell: number; glow?: boolean }) {
  const { styles } = useTheme(createStyles);
  const size = blockShapeSize(shape);
  return <View pointerEvents="none" style={{ width: size.width * cell, height: size.height * cell }}>
    {shape.cells.map(([x, y], i) => <View key={i} style={[styles.block, glow && styles.blockGlow, { left: x * cell + 2, top: y * cell + 2, width: cell - 4, height: cell - 4, backgroundColor: BLOCK_COLORS[shape.color] }]}><View style={styles.blockShine} /></View>)}
  </View>;
}

interface DraggableProps {
  shape: BlockShape; index: number; selected: boolean; hidden: boolean; disabled: boolean; cell: number;
  onStart: (index: number, point: Point) => void; onMove: (point: Point) => void; onEnd: (cancelled: boolean) => void;
}
function DraggableBlock(props: DraggableProps) {
  const { styles } = useTheme(createStyles);
  const latest = useRef(props); latest.current = props;
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !latest.current.disabled,
    onMoveShouldSetPanResponder: () => !latest.current.disabled,
    onPanResponderGrant: (event) => latest.current.onStart(latest.current.index, { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY }),
    onPanResponderMove: (event) => latest.current.onMove({ x: event.nativeEvent.pageX, y: event.nativeEvent.pageY }),
    onPanResponderRelease: () => latest.current.onEnd(false), onPanResponderTerminate: () => latest.current.onEnd(true),
    onPanResponderTerminationRequest: () => false, onShouldBlockNativeResponder: () => true,
  }), []);
  return <View {...pan.panHandlers} testID={`block-piece-${props.index + 1}`} accessibilityLabel={`Blok ${props.index + 1}. Sudrab taxtaga joylang.`} style={[styles.shapeSlot, props.selected && styles.selectedSlot, props.hidden && styles.hiddenSlot, props.disabled && styles.disabledSlot]}>
    <View style={{ opacity: props.hidden ? 0.15 : 1 }}><Piece shape={props.shape} cell={props.cell} /></View><Text style={styles.shapeNumber}>{props.index + 1}</Text>
  </View>;
}

export function BlocksGame({ words, record, onComplete, onDraggingChange }: { words: SessionWord[]; record?: BlocksRecord | null; onComplete: (answers: GameAnswer[], summary: ArcadeSummary) => void; onDraggingChange?: (dragging: boolean) => void }) {
  const { colors, styles } = useTheme(createStyles);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [width, setWidth] = useState(Math.min(windowWidth - 24, 560));
  const [height, setHeight] = useState(windowHeight - 80);
  const compact = height < 600;
  const trayHeight = compact ? 76 : 96;
  const boardSize = Math.max(128, Math.min(width - (compact ? 16 : 20), 520, height - (compact ? 292 : 346))), cell = boardSize / BLOCKS_SIZE;
  const [grid, setGrid] = useState(emptyBlockGrid);
  const [tray, setTray] = useState(newBlockTray);
  const [selected, setSelected] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>('playing');
  const phaseRef = useRef<Phase>('playing');
  const [lives, setLives] = useState(STARTING_LIVES);
  const livesRef = useRef(STARTING_LIVES);
  const [answerFeedback, setAnswerFeedback] = useState<{ value: string; correct: boolean } | null>(null);
  const [dragging, setDragging] = useState<BlockShape | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [stats, setStats] = useState<Stats>({ score: 0, lines: 0, placed: 0, combo: 0, maxCombo: 0 });
  const [feedback, setFeedback] = useState('Blokni ushlab, taxtaga sudrab olib boring.');
  const [muted, setMuted] = useState(false);
  const [cleared, setCleared] = useState<string[]>([]);
  const [placedCells, setPlacedCells] = useState<string[]>([]);
  const [popup, setPopup] = useState('');
  const playSound = useBlockSounds(muted);
  const rootRef = useRef<View>(null), boardRef = useRef<View>(null);
  const rootPoint = useRef<Point>({ x: 0, y: 0 }), boardPoint = useRef<Point>({ x: 0, y: 0 });
  const dragRef = useRef<{ slot: number; shape: BlockShape; start: Point; current: Point; moved: boolean } | null>(null);
  const targetRef = useRef<Target | null>(null), statsRef = useRef(stats);
  const outcomes = useRef(new Map<string, GameAnswer>());
  const finished = useRef(false), endAfterQuestion = useRef(false), questionStarted = useRef(Date.now());
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const floating = useRef(new Animated.ValueXY()).current, boardPulse = useRef(new Animated.Value(1)).current;
  const flash = useRef(new Animated.Value(0)).current, popupProgress = useRef(new Animated.Value(0)).current;
  const placementGlow = useRef(new Animated.Value(0)).current;
  const questionEntrance = useRef(new Animated.Value(0)).current;
  const heartsPulse = useRef(new Animated.Value(1)).current;
  const heartsShake = useRef(new Animated.Value(0)).current;
  const wordIndex = words.length ? questionIndex % words.length : 0, word = words[wordIndex];
  const choices = useMemo(() => word ? [word.meaning, ...[...new Set(words.filter((item) => item.id !== word.id).map((item) => item.meaning))].filter((meaning) => meaning !== word.meaning).sort(() => Math.random() - 0.5).slice(0, 3)].sort(() => Math.random() - 0.5) : [], [word, words]);

  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
    for (const animation of [floating, boardPulse, flash, popupProgress, placementGlow, questionEntrance, heartsPulse, heartsShake]) animation.stopAnimation();
    onDraggingChange?.(false);
  }, [onDraggingChange, floating, boardPulse, flash, popupProgress, placementGlow, questionEntrance, heartsPulse, heartsShake]);

  function later(action: () => void, ms: number) {
    const timer = setTimeout(() => { timers.current = timers.current.filter((id) => id !== timer); action(); }, ms); timers.current.push(timer);
  }
  function changePhase(next: Phase) { phaseRef.current = next; setPhase(next); }
  function askQuestion() {
    if (finished.current) return;
    questionStarted.current = Date.now(); setSelected(null); setAnswerFeedback(null);
    questionEntrance.stopAnimation(); questionEntrance.setValue(0); changePhase('question');
    Animated.timing(questionEntrance, { toValue: 1, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }
  function finish() {
    if (finished.current) return;
    if (!outcomes.current.size && word) { endAfterQuestion.current = true; askQuestion(); setFeedback('Natijani saqlash uchun bir savolga javob bering.'); return; }
    finished.current = true; changePhase('over'); setSelected(null); setTarget(null); playSound('over');
    const finalStats = statsRef.current, answers = [...outcomes.current.values()];
    later(() => onComplete(answers, { score: finalStats.score, maxCombo: finalStats.maxCombo, detail: `${finalStats.lines} qator · ${finalStats.placed} shakl · ${livesRef.current}/${STARTING_LIVES} jon · ${finalStats.maxCombo}× kombo` }), 1000);
  }
  function celebrate(points: number, clearedCells: string[], newCells: string[]) {
    setPlacedCells(newCells); placementGlow.stopAnimation(); placementGlow.setValue(1);
    Animated.timing(placementGlow, { toValue: 0, duration: 480, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    setPopup(`+${points}`); popupProgress.stopAnimation(); popupProgress.setValue(0);
    Animated.timing(popupProgress, { toValue: 1, duration: 850, useNativeDriver: true }).start();
    boardPulse.stopAnimation(); boardPulse.setValue(1.015);
    Animated.spring(boardPulse, { toValue: 1, tension: 150, friction: 9, useNativeDriver: true }).start();
    if (clearedCells.length) {
      setCleared(clearedCells); flash.stopAnimation(); flash.setValue(1);
      Animated.timing(flash, { toValue: 0, duration: 460, useNativeDriver: true }).start(); later(() => setCleared([]), 470);
    }
  }
  function commit(slot: number, row: number, col: number) {
    const shape = tray[slot];
    if (!shape || phaseRef.current !== 'playing' || finished.current) return;
    if (!canPlaceBlock(grid, shape, row, col)) {
      setFeedback('Bu yer band yoki blok taxtadan tashqarida.'); playSound('denied');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); return;
    }
    const result = placeBlock(grid, shape, row, col, statsRef.current.combo);
    const nextStats = { score: statsRef.current.score + result.points, lines: statsRef.current.lines + result.lines, placed: statsRef.current.placed + 1, combo: result.combo, maxCombo: Math.max(statsRef.current.maxCombo, result.combo) };
    // A move that ends the game must still contribute to the final score.
    statsRef.current = nextStats; setStats(nextStats);
    const rest = tray.map((piece, index) => index === slot ? null : piece);
    setGrid(result.grid); setTray(rest); setSelected(null); setTarget(null);
    celebrate(result.points, result.cleared, shape.cells.map(([x, y]) => `${row + y}:${col + x}`));
    playSound(result.lines ? 'clear' : 'place');
    void Haptics.impactAsync(result.lines ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setFeedback(result.perfect ? 'Toza taxta! +150 bonus' : result.lines ? `${result.lines} qator!${result.combo > 1 ? ` ${result.combo}× kombo` : ''}` : 'Zo‘r! Keyingi blokni joylang.');
    const remaining = rest.filter((piece): piece is BlockShape => piece !== null);
    if (!remaining.length || !remaining.some((piece) => blockFitsAnywhere(result.grid, piece))) {
      changePhase('settling');
      later(() => {
        if (!remaining.length) { askQuestion(); setFeedback('Yangi bloklar uchun bir savol.'); }
        else finish();
      }, result.lines ? 1100 : 900);
    }
  }
  function updateDrag(point: Point) {
    const drag = dragRef.current;
    if (!drag) return;
    drag.current = point;
    if (!drag.moved && Math.abs(point.x - drag.start.x) + Math.abs(point.y - drag.start.y) < 6) return;
    if (!drag.moved) { drag.moved = true; setDragging(drag.shape); }
    const size = blockShapeSize(drag.shape), left = point.x - size.width * cell / 2;
    const top = point.y - size.height * cell / 2 - (Platform.OS === 'web' ? 0 : 64);
    floating.setValue({ x: left - rootPoint.current.x, y: top - rootPoint.current.y });
    const nextTarget = { row: Math.round((top - boardPoint.current.y) / cell), col: Math.round((left - boardPoint.current.x) / cell) };
    if (targetRef.current?.row !== nextTarget.row || targetRef.current?.col !== nextTarget.col) { targetRef.current = nextTarget; setTarget(nextTarget); }
  }
  function startDrag(slot: number, point: Point) {
    const shape = tray[slot]; if (!shape || phaseRef.current !== 'playing' || finished.current) return;
    dragRef.current = { slot, shape, start: point, current: point, moved: false };
    rootRef.current?.measureInWindow((x, y) => { rootPoint.current = { x, y }; });
    boardRef.current?.measureInWindow((x, y) => { boardPoint.current = { x, y }; });
    setSelected(slot); targetRef.current = null; setTarget(null); onDraggingChange?.(true); playSound('pick');
    void Haptics.selectionAsync().catch(() => {});
  }
  function endDrag(cancelled: boolean) {
    const drag = dragRef.current, drop = targetRef.current;
    dragRef.current = null; targetRef.current = null; setDragging(null); setTarget(null); onDraggingChange?.(false);
    if (!drag || cancelled) return;
    if (drag.moved && drop) commit(drag.slot, drop.row, drop.col);
    else setFeedback('Endi taxtadagi joyni bosing yoki blokni sudrang.');
  }
  function answer(value: string) {
    if (!word || phaseRef.current !== 'question' || finished.current || !value.trim()) return;
    changePhase('answer-feedback');
    const correct = isAnswerCorrect(word, value, 'toMeaning');
    setAnswerFeedback({ value, correct });
    outcomes.current.set(word.id, { wordId: word.id, answer: blocksAnswerPayload(word, wordIndex, value, correct), timeMs: Math.max(1, Date.now() - questionStarted.current) });
    playSound(correct ? 'correct' : 'denied');
    void Haptics.notificationAsync(correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
    if (!correct) {
      livesRef.current = Math.max(0, livesRef.current - 1); setLives(livesRef.current);
      heartsPulse.stopAnimation(); heartsPulse.setValue(1.2);
      heartsShake.stopAnimation(); heartsShake.setValue(0);
      Animated.parallel([
        Animated.spring(heartsPulse, { toValue: 1, tension: 180, friction: 6, useNativeDriver: true }),
        Animated.sequence([-5, 5, -3, 3, 0].map((toValue) => Animated.timing(heartsShake, { toValue, duration: 65, useNativeDriver: true }))),
      ]).start();
    }
    setFeedback(correct ? 'To‘g‘ri! Yangi bloklar tayyor.' : livesRef.current ? `To‘g‘ri javob: ${word.meaning}. ${livesRef.current} ta jon qoldi.` : 'Jonlar tugadi. O‘yin yakunlandi.');
    later(() => {
      if (!livesRef.current || endAfterQuestion.current) { finish(); return; }
      setQuestionIndex((index) => index + 1); setAnswerFeedback(null);
      if (correct) {
        const next = newBlockTray(); setTray(next); changePhase('playing');
        if (!next.some((piece) => piece && blockFitsAnywhere(grid, piece))) finish();
      } else askQuestion();
    }, correct ? 550 : 900);
  }

  const activeShape = selected === null ? null : tray[selected];
  const legal = !!activeShape && !!target && canPlaceBlock(grid, activeShape, target.row, target.col);
  const ghost = new Set(activeShape && target ? activeShape.cells.map(([x, y]) => `${target.row + y}:${target.col + x}`) : []);
  const miniCell = Math.min(25, Math.max(15, (width / 3 - 28) / 4));
  return <View ref={rootRef} onLayout={(event) => { setWidth(event.nativeEvent.layout.width); setHeight(event.nativeEvent.layout.height); }} style={[styles.root, compact && { gap: 6 }, webInteractionStyle]}>
    <View style={styles.titleRow}><View><Text testID="blocks-game-record" style={[styles.eyebrow, record && { letterSpacing: 0.5 }]}>{record ? `REKORD: ${record.score} BALL · ${record.maxCombo}× KOMBO` : 'BLOCK PUZZLE'}</Text><Text style={styles.title}>Joyla. Tozala. Yut!</Text></View><Pressable accessibilityRole="button" accessibilityLabel={muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'} onPress={() => setMuted(!muted)} style={styles.soundButton}><Ionicons name={muted ? 'volume-mute-outline' : 'volume-high-outline'} color={colors.text} size={23} /></Pressable></View>
    <View style={[styles.hud, compact && { paddingVertical: 8 }]}>
      <View style={styles.scoreBox}><Ionicons name="sparkles" color={colors.accent} size={18} /><View><Text style={styles.hudLabel}>BALL</Text><Text style={[styles.score, compact && { fontSize: 25 }]}>{stats.score.toLocaleString()}</Text></View></View>
      <View style={styles.smallStat}><Text style={styles.hudLabel}>QATOR</Text><Text style={styles.statValue}>{stats.lines}</Text></View>
      <View style={styles.smallStat}><Text style={styles.hudLabel}>KOMBO</Text><Text style={[styles.statValue, { color: colors.primary }]}>{stats.combo > 1 ? `${stats.combo}×` : '—'}</Text></View>
      <View testID="blocks-lives" accessibilityLabel={`${lives} ta jon qoldi`} style={styles.livesBox}>
        <Text style={styles.hudLabel}>JON</Text>
        <Animated.View style={[styles.hearts, { transform: [{ scale: heartsPulse }, { translateX: heartsShake }] }]}>
          {Array.from({ length: STARTING_LIVES }, (_, i) => <Ionicons key={i} name={i < lives ? 'heart' : 'heart-outline'} size={compact ? 17 : 19} color={i < lives ? '#E75B63' : colors.muted} />)}
        </Animated.View>
      </View>
    </View>
    <LinearGradient colors={[themeColor(colors, '#42342B'), colors.surface]} style={[styles.boardFrame, compact && { padding: 8 }]}><Animated.View style={{ transform: [{ scale: boardPulse }] }}><View ref={boardRef} testID="blocks-board" style={[styles.board, { width: boardSize, height: boardSize }]}>
      {grid.map((line, row) => line.map((value, col) => { const key = `${row}:${col}`, hovered = ghost.has(key); return <Pressable key={key} accessibilityLabel={`Qator ${row + 1}, ustun ${col + 1}`} disabled={phase !== 'playing' || dragging !== null} onPress={() => { if (selected !== null) commit(selected, row, col); }} style={[styles.cell, { left: col * cell + 2, top: row * cell + 2, width: cell - 4, height: cell - 4, backgroundColor: hovered ? legal ? themeColor(colors, '#F2A90044') : themeColor(colors, '#E8392944') : value < 0 ? colors.surfaceSoft : BLOCK_COLORS[value], borderColor: hovered ? legal ? colors.accent : colors.primary : value < 0 ? colors.border : '#FFFFFF35' }]}>{value >= 0 ? <View style={styles.blockShine} /> : null}
        {placedCells.includes(key) ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.placementCell, { opacity: placementGlow, transform: [{ scale: placementGlow.interpolate({ inputRange: [0, 1], outputRange: [1, 0.65] }) }] }]} /> : null}
        {cleared.includes(key) ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clearCell, { opacity: flash, transform: [{ scale: flash.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.1] }) }] }]} /> : null}</Pressable>; }))}
      {popup ? <Animated.View pointerEvents="none" style={[styles.pointsPopup, { opacity: popupProgress.interpolate({ inputRange: [0, 0.12, 0.65, 1], outputRange: [0, 1, 1, 0] }), transform: [{ translateY: popupProgress.interpolate({ inputRange: [0, 1], outputRange: [8, -50] }) }] }]}><Text style={styles.pointsText}>{popup}</Text></Animated.View> : null}
      {(phase === 'question' || phase === 'answer-feedback') && word ? <Animated.View testID="blocks-question" style={[styles.overlay, compact && { padding: 8 }, { opacity: questionEntrance }]}>
        <Animated.View style={[styles.questionCard, compact && { gap: 4 }, { transform: [{ translateY: questionEntrance.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }, { scale: questionEntrance.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }]}>
          <View style={styles.questionBadge}><Ionicons name="key-outline" color={colors.accent} size={18} /><Text style={styles.questionLabel}>{endAfterQuestion.current ? 'YAKUNIY SAVOL' : 'YANGI BLOKLARNI OCHING'}</Text></View>
          <Text style={styles.questionHint}>To‘g‘ri ma’noni tanlang</Text><Text style={[styles.questionText, compact && { fontSize: 22, marginBottom: 0 }]}>{word.japaneseWord}</Text>
          <View style={[styles.choices, compact && { gap: 4 }]}>{choices.map((choice, i) => <Pressable accessibilityRole="button" disabled={phase !== 'question'} key={`${choice}:${i}`} onPress={() => answer(choice)} style={[styles.choice, compact && { minHeight: 28, paddingVertical: 4 }, answerFeedback && choice === word.meaning && styles.correctChoice, answerFeedback && choice === answerFeedback.value && !answerFeedback.correct && styles.wrongChoice]}><Text style={styles.choiceText}>{choice}</Text></Pressable>)}</View>
        </Animated.View>
      </Animated.View> : null}
      {phase === 'over' ? <View testID="blocks-over" style={styles.overlay}><Ionicons name={lives ? 'trophy' : 'heart-dislike-outline'} color={lives ? colors.accent : '#E75B63'} size={52} /><Text style={styles.overTitle}>{lives ? 'O‘yin yakunlandi' : 'Jonlar tugadi'}</Text><Text style={styles.overScore}>{stats.score} ball</Text><Text style={styles.questionHint}>Natija saqlanmoqda…</Text></View> : null}
    </View></Animated.View></LinearGradient>
    <View style={styles.trayHeading}><Text style={styles.trayLabel}>BLOKLARNI SUDRANG</Text><Text style={styles.trayHint}>{stats.placed} ta joylandi</Text></View>
    <View style={[styles.tray, { height: trayHeight }]}>{tray.map((shape, index) => shape ? <DraggableBlock key={shape.id} shape={shape} index={index} selected={selected === index} hidden={dragging?.id === shape.id} disabled={phase !== 'playing'} cell={Math.min(miniCell, (trayHeight - 18) / blockShapeSize(shape).height)} onStart={startDrag} onMove={updateDrag} onEnd={endDrag} /> : <View key={`empty:${index}`} style={[styles.shapeSlot, styles.emptySlot]}><Ionicons name="checkmark" size={26} color={themeColor(colors, "#534D47")} /></View>)}</View>
    <View testID="blocks-help" style={[styles.help, compact && { minHeight: 28 }]}><Ionicons name={phase === 'question' ? 'bulb-outline' : 'hand-left-outline'} size={16} color={colors.secondary} /><Text style={[styles.feedback, compact && { lineHeight: 16 }]}>{feedback}</Text></View>
    {dragging ? <Animated.View pointerEvents="none" style={[styles.floating, { transform: floating.getTranslateTransform() }]}><Piece shape={dragging} cell={cell} glow /></Animated.View> : null}
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', gap: 8, paddingBottom: 4, position: 'relative' },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }, eyebrow: { color: colors.muted, fontSize: 10, letterSpacing: 2, fontWeight: '800' }, title: { color: colors.text, fontSize: 23, fontWeight: '900', marginTop: 3 }, soundButton: { width: 44, height: 44, borderRadius: 15, backgroundColor: colors.surfaceSoft, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  hud: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 12, gap: 6 }, scoreBox: { flex: 1.6, flexDirection: 'row', gap: 6, alignItems: 'center' }, hudLabel: { color: colors.secondary, fontSize: 10, fontWeight: '800', letterSpacing: 1 }, score: { color: colors.accent, fontSize: 29, fontWeight: '900' }, smallStat: { flex: 1, alignItems: 'center' }, statValue: { color: colors.text, fontSize: 22, fontWeight: '900', marginTop: 3 },
  livesBox: { alignItems: 'center', gap: 7 }, hearts: { flexDirection: 'row', gap: 2 }, placementCell: { borderRadius: 6, backgroundColor: '#FFFFFF80', borderWidth: 1, borderColor: '#FFFFFFCC' }, correctChoice: { borderColor: colors.success, backgroundColor: `${colors.success}22` }, wrongChoice: { borderColor: colors.danger, backgroundColor: `${colors.danger}22` },
  boardFrame: { padding: 10, borderRadius: 23, alignSelf: 'center', shadowColor: '#000', shadowOpacity: 0.35, shadowOffset: { width: 0, height: 14 }, shadowRadius: 24, elevation: 8 }, board: { borderRadius: 14, backgroundColor: colors.background, position: 'relative', overflow: 'hidden' }, cell: { position: 'absolute', borderRadius: 6, borderWidth: 1, overflow: 'visible' }, block: { position: 'absolute', borderRadius: 5, borderTopWidth: 2, borderTopColor: '#FFFFFF60', borderBottomWidth: 3, borderBottomColor: '#00000022' }, blockShine: { position: 'absolute', top: 4, left: 5, right: 5, height: 3, borderRadius: 3, backgroundColor: '#FFFFFF32' }, blockGlow: { shadowColor: colors.accent, shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 12 }, clearCell: { backgroundColor: '#E6EBCF', borderRadius: 6 },
  trayHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, paddingTop: 3 }, trayLabel: { color: colors.secondary, fontWeight: '800', fontSize: 10, letterSpacing: 1.2 }, trayHint: { color: colors.muted, fontSize: 11 }, tray: { flexDirection: 'row', gap: 10 }, shapeSlot: { flex: 1, height: '100%', borderRadius: 17, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', position: 'relative' }, selectedSlot: { borderColor: colors.accent, backgroundColor: themeColor(colors, '#3B301F') }, hiddenSlot: { borderStyle: 'dashed', backgroundColor: themeColor(colors, '#1B1918') }, disabledSlot: { opacity: 0.4 }, emptySlot: { backgroundColor: themeColor(colors, '#1B1918'), borderStyle: 'dashed' }, shapeNumber: { position: 'absolute', bottom: 5, fontSize: 9, color: colors.muted, fontWeight: '700' },
  floating: { position: 'absolute', top: 0, left: 0, zIndex: 100, opacity: 0.94 }, pointsPopup: { position: 'absolute', top: '38%', left: 0, right: 0, alignItems: 'center', zIndex: 2 }, pointsText: { color: themeColor(colors, '#FFE1A6'), fontSize: 36, fontWeight: '900', textShadowColor: '#00000088', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 9 },
  help: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, paddingHorizontal: 6 }, feedback: { flex: 1, color: colors.secondary, fontSize: 12, lineHeight: 18 }, finish: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, paddingVertical: 10 }, finishText: { color: colors.secondary, fontWeight: '700', fontSize: 12 },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: themeColor(colors, '#161514F2'), alignItems: 'center', justifyContent: 'center', padding: 16, gap: 10, zIndex: 5 }, questionCard: { width: '100%', maxWidth: 360, gap: 9 }, questionBadge: { flexDirection: 'row', gap: 7, alignSelf: 'center', alignItems: 'center' }, questionLabel: { color: colors.accent, fontSize: 10, fontWeight: '900', letterSpacing: 0.7 }, questionHint: { color: colors.secondary, fontSize: 12, textAlign: 'center' }, questionText: { color: colors.text, fontSize: 25, fontWeight: '900', textAlign: 'center', marginBottom: 3 }, choices: { gap: 6 }, choice: { backgroundColor: colors.surfaceSoft, borderColor: themeColor(colors, '#4A403A'), borderWidth: 1, borderRadius: 11, minHeight: 41, justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 12 }, choiceText: { color: colors.text, fontWeight: '700', textAlign: 'center', fontSize: 13 }, overTitle: { color: colors.text, fontSize: 22, fontWeight: '900' }, overScore: { color: colors.accent, fontSize: 31, fontWeight: '900' },
});
