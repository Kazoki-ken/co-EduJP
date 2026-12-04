import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import type { GameAnswer, SessionWord } from '../../lib/games';
import { useTheme, type ThemeColors, themeColor } from '../../lib/theme';
import { GameProgressBar } from './game-progress-bar';

const webInteractionStyle = Platform.OS === 'web' ? { touchAction: 'none' as const, overscrollBehavior: 'none' as const, userSelect: 'none' as const } as unknown as ViewStyle : undefined; // web-only CSS, not in RN's ViewStyle type
const nativeAnimation = Platform.OS !== 'web';

export function FlashcardGame({ words, onComplete, onFeedback }: { words: SessionWord[]; onComplete: (answers: GameAnswer[]) => void; onFeedback: (correct: boolean) => void }) {
  const { colors, styles } = useTheme(createStyles);
  const { width: windowWidth } = useWindowDimensions();
  const [cardWidth, setCardWidth] = useState(Math.min(windowWidth - 48, 480));
  const [cardHeight, setCardHeight] = useState(400);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [locked, setLocked] = useState(false);
  const [knownCount, setKnownCount] = useState(0);
  const position = useRef(new Animated.ValueXY()).current;
  const flip = useRef(new Animated.Value(0)).current;
  const entrance = useRef(new Animated.Value(1)).current;
  const lockedRef = useRef(false), flippingRef = useRef(false), mounted = useRef(true), completed = useRef(false);
  const answersRef = useRef<GameAnswer[]>([]), startedAt = useRef(Date.now());
  const current = words[index];
  const threshold = Math.min(120, Math.max(70, cardWidth * 0.25));

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; position.stopAnimation(); flip.stopAnimation(); entrance.stopAnimation(); };
  }, [position, flip, entrance]);

  useLayoutEffect(() => {
    position.setValue({ x: 0, y: 0 }); flip.setValue(0);
    setFlipped(false); setLocked(false); lockedRef.current = false; flippingRef.current = false;
    startedAt.current = Date.now();
    if (index > 0) {
      entrance.setValue(0);
      Animated.timing(entrance, { toValue: 1, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: nativeAnimation }).start();
    }
  }, [index, position, flip, entrance]);

  function toggleFlip() {
    if (lockedRef.current || flippingRef.current || completed.current) return;
    flippingRef.current = true;
    const next = !flipped; setFlipped(next);
    void Haptics.selectionAsync().catch(() => {});
    Animated.timing(flip, { toValue: next ? 1 : 0, duration: 280, easing: Easing.inOut(Easing.quad), useNativeDriver: nativeAnimation }).start(() => { flippingRef.current = false; });
  }

  function returnCard() {
    lockedRef.current = true; setLocked(true);
    Animated.spring(position, { toValue: { x: 0, y: 0 }, tension: 180, friction: 22, useNativeDriver: nativeAnimation }).start(({ finished }) => {
      if (finished && mounted.current && !completed.current) { lockedRef.current = false; setLocked(false); }
    });
  }

  function choose(known: boolean) {
    if (!current || lockedRef.current || flippingRef.current || completed.current) return;
    lockedRef.current = true; setLocked(true);
    const next = [...answersRef.current, { wordId: current.id, answer: known ? current.meaning : '__FLASHCARD_UNKNOWN__', timeMs: Math.max(1, Date.now() - startedAt.current) }];
    onFeedback(known);
    answersRef.current = next;
    if (known) setKnownCount((count) => count + 1);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Animated.timing(position, {
      toValue: { x: (known ? 1 : -1) * (windowWidth + cardWidth), y: 20 }, duration: 240,
      easing: Easing.out(Easing.cubic), useNativeDriver: nativeAnimation,
    }).start(({ finished }) => {
      if (!finished || !mounted.current) return;
      if (index === words.length - 1) { completed.current = true; onComplete(next); }
      else setIndex((value) => value + 1);
    });
  }

  // Keep the responder stable while callbacks read the current card and lock state.
  const handlers = useRef({ choose, returnCard, threshold }); handlers.current = { choose, returnCard, threshold };
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_, gesture) => !lockedRef.current && !flippingRef.current && !completed.current && gesture.numberActiveTouches === 1 && Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.2,
    onPanResponderGrant: () => position.stopAnimation(),
    onPanResponderMove: (_, gesture) => { if (gesture.numberActiveTouches === 1) position.setValue({ x: gesture.dx, y: Math.max(-24, Math.min(24, gesture.dy * 0.12)) }); },
    onPanResponderRelease: (_, gesture) => {
      const horizontal = Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.2;
      const farEnough = Math.abs(gesture.dx) >= handlers.current.threshold;
      const flick = Math.abs(gesture.dx) >= 28 && Math.abs(gesture.vx) >= 0.7 && Math.sign(gesture.dx) === Math.sign(gesture.vx);
      if (horizontal && (farEnough || flick)) handlers.current.choose(gesture.dx > 0);
      else handlers.current.returnCard();
    },
    onPanResponderTerminate: () => handlers.current.returnCard(),
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
  }), [position]);

  if (!current) return null;
  const unknownCount = answersRef.current.length - knownCount;
  const meaningFontSize = current.meaning.length > 120 ? 19 : current.meaning.length > 55 ? cardHeight < 350 ? 20 : 24 : 36;
  const rotation = position.x.interpolate({ inputRange: [-cardWidth, 0, cardWidth], outputRange: ['-13deg', '0deg', '13deg'], extrapolate: 'clamp' });
  const yesOpacity = position.x.interpolate({ inputRange: [12, threshold], outputRange: [0, 1], extrapolate: 'clamp' });
  const noOpacity = position.x.interpolate({ inputRange: [-threshold, -12], outputRange: [1, 0], extrapolate: 'clamp' });

  return <View style={[styles.content, webInteractionStyle]} testID="flashcard-game">
    <View style={styles.progressRow}>
      <View><Text style={styles.eyebrow}>KARTOCHKALAR</Text><Text testID="flashcard-progress" style={styles.progressText}>{index + 1}<Text style={styles.progressTotal}> / {words.length}</Text></Text></View>
      <View style={styles.counts}>
        <View style={styles.count}><Ionicons name="close" color={colors.danger} size={18} /><Text testID="flashcard-unknown" style={[styles.countText, { color: colors.danger }]}>{unknownCount}</Text></View>
        <View style={styles.count}><Ionicons name="checkmark" color={colors.accent} size={18} /><Text testID="flashcard-known" style={[styles.countText, { color: colors.accent }]}>{knownCount}</Text></View>
      </View>
    </View>
    <View style={styles.progressTrack}><GameProgressBar completed={index} total={words.length} height={5} /></View>
    <View style={styles.stage} onLayout={(event) => { setCardWidth(event.nativeEvent.layout.width - 16); setCardHeight(event.nativeEvent.layout.height - 20); }}>
      {index + 2 < words.length ? <View pointerEvents="none" style={[styles.deckCard, styles.thirdCard]} /> : null}
      {index + 1 < words.length ? <View pointerEvents="none" style={[styles.deckCard, styles.secondCard]} /> : null}
      <Animated.View {...pan.panHandlers} testID="flashcard-swipe" style={[styles.swipeCard, {
        opacity: entrance.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }),
        transform: [...position.getTranslateTransform(), { rotate: rotation }, { scale: entrance.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
      }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={flipped ? 'Yaponcha so‘zni ko‘rsatish' : 'Tarjimani ko‘rsatish'} accessibilityHint="O‘ngga — bilaman. Chapga — bilmayman." accessibilityActions={[{ name: 'known', label: 'Bilaman' }, { name: 'unknown', label: 'Bilmayman' }]} onAccessibilityAction={(event) => { if (event.nativeEvent.actionName === 'known') choose(true); else if (event.nativeEvent.actionName === 'unknown') choose(false); }} disabled={locked} onPress={toggleFlip} style={styles.cardPressable}>
          <Animated.View testID="flashcard-front" pointerEvents="none" accessibilityElementsHidden={flipped} importantForAccessibility={flipped ? 'no-hide-descendants' : 'auto'} style={[styles.face, {
            opacity: flip.interpolate({ inputRange: [0, 0.49, 0.5, 1], outputRange: [1, 1, 0, 0] }),
            transform: [{ perspective: 1200 }, { rotateY: flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }],
          }]}>
            <LinearGradient colors={[themeColor(colors, '#332A24'), colors.surface, themeColor(colors, '#211B18')]} style={styles.faceGradient}>
              <View style={styles.cardTop}><View style={styles.cardTag}><Ionicons name="language-outline" size={15} color={colors.accent} /><Text style={styles.cardTagText}>YAPONCHA</Text></View><Text style={styles.cardNumber}>{String(index + 1).padStart(2, '0')}</Text></View>
              <View style={styles.wordContent}><View style={styles.accentLine} /><Text numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.main, current.japaneseWord.length > 8 && { fontSize: 42 }]}>{current.japaneseWord}</Text>{current.hiragana && current.hiragana !== current.japaneseWord ? <Text numberOfLines={3} style={[styles.reading, current.hiragana.length > 18 && { fontSize: 16 }]}>{current.hiragana}</Text> : null}</View>
              <View style={styles.flipHint}><Ionicons name="sync-outline" size={16} color={colors.muted} /><Text style={styles.flipHintText}>Tarjimani ko‘rish uchun bosing</Text></View>
            </LinearGradient>
          </Animated.View>
          <Animated.View testID="flashcard-back" pointerEvents="none" accessibilityElementsHidden={!flipped} importantForAccessibility={!flipped ? 'no-hide-descendants' : 'auto'} style={[styles.face, {
            opacity: flip.interpolate({ inputRange: [0, 0.49, 0.5, 1], outputRange: [0, 0, 1, 1] }),
            transform: [{ perspective: 1200 }, { rotateY: flip.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] }) }],
          }]}>
            <LinearGradient colors={[themeColor(colors, '#342820'), colors.surface, themeColor(colors, '#211B18')]} style={styles.faceGradient}>
              <View style={styles.cardTop}><View style={styles.cardTag}><Ionicons name="bulb-outline" size={15} color={colors.accent} /><Text style={styles.cardTagText}>MA’NOSI</Text></View><Text style={styles.cardNumber}>{String(index + 1).padStart(2, '0')}</Text></View>
              <View style={styles.wordContent}><View style={styles.accentLine} /><Text testID="flashcard-meaning" numberOfLines={8} adjustsFontSizeToFit minimumFontScale={0.55} style={[styles.meaning, { fontSize: meaningFontSize }]}>{current.meaning}</Text>{current.exampleTranslation ? <Text numberOfLines={cardHeight < 350 ? 2 : 3} style={styles.example}>{current.exampleTranslation}</Text> : null}</View>
              <View style={styles.flipHint}><Ionicons name="sync-outline" size={16} color={colors.muted} /><Text style={styles.flipHintText}>So‘zni ko‘rish uchun bosing</Text></View>
            </LinearGradient>
          </Animated.View>
        </Pressable>
        <Animated.View pointerEvents="none" style={[styles.stamp, styles.yesStamp, { opacity: yesOpacity }]}><Ionicons name="checkmark" size={22} color={colors.accent} /><Text style={[styles.stampText, { color: colors.accent }]}>BILAMAN</Text></Animated.View>
        <Animated.View pointerEvents="none" style={[styles.stamp, styles.noStamp, { opacity: noOpacity }]}><Ionicons name="close" size={22} color={colors.danger} /><Text style={[styles.stampText, { color: colors.danger }]}>BILMAYMAN</Text></Animated.View>
      </Animated.View>
    </View>
    <View testID="flashcard-swipe-guide" style={styles.directions}>
      <View style={styles.direction}><Ionicons name="arrow-back" color={colors.danger} size={22} /><View><Text style={[styles.directionText, { color: colors.danger }]}>Bilmayman</Text><Text style={styles.directionHint}>Chapga suring</Text></View></View>
      <Ionicons name="swap-horizontal-outline" size={22} color={colors.border} />
      <View style={styles.direction}><View><Text style={[styles.directionText, { color: colors.accent, textAlign: 'right' }]}>Bilaman</Text><Text style={styles.directionHint}>O‘ngga suring</Text></View><Ionicons name="arrow-forward" color={colors.accent} size={22} /></View>
    </View>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 8, paddingTop: 12, paddingBottom: 20, gap: 16 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 8 }, eyebrow: { color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 }, progressText: { color: colors.text, fontSize: 26, fontWeight: '900', marginTop: 3 }, progressTotal: { color: colors.muted, fontSize: 17, fontWeight: '600' }, counts: { flexDirection: 'row', gap: 16 }, count: { flexDirection: 'row', gap: 5, alignItems: 'center' }, countText: { fontSize: 18, fontWeight: '800' }, progressTrack: { flexDirection: 'row', paddingHorizontal: 8 },
  stage: { flex: 1, minHeight: 220, maxHeight: 560, marginTop: 8 }, deckCard: { position: 'absolute', borderRadius: 28, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft }, secondCard: { top: 12, bottom: 8, left: 18, right: 18 }, thirdCard: { top: 22, bottom: 0, left: 30, right: 30, backgroundColor: themeColor(colors, '#211E1B') }, swipeCard: { position: 'absolute', top: 0, bottom: 20, left: 8, right: 8, borderRadius: 28, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: { width: 0, height: 12 }, elevation: 6 }, cardPressable: { flex: 1 }, face: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 28, borderWidth: 1, borderColor: themeColor(colors, '#4A3A2E'), overflow: 'hidden', backfaceVisibility: 'hidden' }, faceGradient: { flex: 1, padding: 22 }, cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, cardTag: { flexDirection: 'row', alignItems: 'center', gap: 7 }, cardTagText: { color: colors.accent, fontSize: 10, fontWeight: '800', letterSpacing: 1.3 }, cardNumber: { color: themeColor(colors, '#66564B'), fontSize: 18, fontWeight: '700' }, wordContent: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, gap: 16 }, accentLine: { width: 28, height: 3, borderRadius: 4, backgroundColor: colors.primary, marginBottom: 4 }, main: { color: colors.text, fontSize: 68, fontWeight: '800', textAlign: 'center', width: '100%' }, reading: { color: colors.secondary, fontSize: 19, textAlign: 'center' }, meaning: { color: colors.text, fontSize: 36, fontWeight: '800', textAlign: 'center', width: '100%' }, example: { color: colors.secondary, fontSize: 13, lineHeight: 20, textAlign: 'center' }, flipHint: { borderTopWidth: 1, borderTopColor: themeColor(colors, '#3A3028'), paddingTop: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }, flipHintText: { color: colors.muted, fontSize: 11 },
  stamp: { position: 'absolute', top: 56, borderWidth: 2, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 4 }, yesStamp: { left: 18, borderColor: colors.accent, backgroundColor: themeColor(colors, '#342A18'), transform: [{ rotate: '-9deg' }] }, noStamp: { right: 18, borderColor: colors.danger, backgroundColor: themeColor(colors, '#39221F'), transform: [{ rotate: '9deg' }] }, stampText: { fontSize: 15, fontWeight: '900', letterSpacing: 0.8 },
  directions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 10, gap: 10 }, direction: { flexDirection: 'row', alignItems: 'center', gap: 8 }, directionText: { fontSize: 13, fontWeight: '800' }, directionHint: { color: colors.muted, fontSize: 10, marginTop: 4 },
});
