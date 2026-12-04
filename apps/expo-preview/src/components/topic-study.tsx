import Ionicons from '@expo/vector-icons/Ionicons';
import { PremiumIcon } from './premium-icon';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, FlatList, Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, type ThemeColors, themeColor } from '../lib/theme';
import { CardImage } from './card-image';
import { Notice } from './ui';
import { usePronunciation } from '../lib/pronunciation';
import { useAuth } from '../lib/auth';
import { isGameHidden, isGameLocked } from '../lib/games';

type Icon = keyof typeof Ionicons.glyphMap;
export interface StudyWord { id: string; japaneseWord: string; hiragana?: string | null; meaning: string; imageUrl?: string | null }
export interface TopicAction { title: string; icon: Icon; onPress?: () => void; destructive?: boolean; disabled?: boolean; premium?: boolean; soon?: boolean; separator?: boolean }

export function TopicToolbar({ actions }: { actions: TopicAction[] }) {
  const { colors, styles } = useTheme(createStyles);
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const pendingAction = useRef<(() => void) | undefined>(undefined);
  function close() { pendingAction.current = undefined; setOpen(false); }
  function choose(action: TopicAction) {
    // iOS presents the next sheet after the menu's native modal has dismissed.
    if (Platform.OS === 'ios') pendingAction.current = action.onPress;
    setOpen(false);
    if (Platform.OS !== 'ios') action.onPress?.();
  }
  const menu = <View style={[styles.menu, Platform.OS !== 'web' && { top: insets.top + 64, right: Math.max(16, (window.width - 560) / 2 + 16) }]}>{actions.map((action) => <View key={action.title}>{action.separator ? <View style={styles.menuSeparator} /> : null}<Pressable accessibilityRole="button" accessibilityLabel={action.title} accessibilityState={{ disabled: !!action.disabled }} disabled={action.disabled} onPress={() => choose(action)} style={[styles.menuAction, action.disabled && { opacity: 0.45 }]}><Ionicons name={action.icon} size={17} color={action.disabled ? colors.muted : colors.primary} /><Text style={[styles.menuText, action.disabled && { color: colors.muted }, action.destructive && { color: colors.primary }]}>{action.title}</Text>{action.premium ? <PremiumIcon size={20} /> : null}{action.soon ? <Text style={styles.soon}>SOON</Text> : null}</Pressable></View>)}</View>;
  return <View style={styles.toolbar}>
    {open && Platform.OS === 'web' ? <Pressable accessibilityLabel="Menyuni yopish" onPress={close} style={styles.menuBackdrop} /> : null}
    <View style={styles.toolbarRow}>
      <Pressable accessibilityRole="button" accessibilityLabel="Orqaga" onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" size={22} color={colors.text} /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Mavzu menyusi" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={styles.more}><Ionicons name="ellipsis-horizontal" size={23} color={colors.secondary} /></Pressable>
    </View>
    {Platform.OS === 'web' ? open ? menu : null : <Modal visible={open} transparent animationType="none" statusBarTranslucent onRequestClose={close} onDismiss={() => { const action = pendingAction.current; pendingAction.current = undefined; action?.(); }}><View style={{ flex: 1 }}><Pressable accessibilityLabel="Menyuni yopish" onPress={close} style={StyleSheet.absoluteFill} />{menu}</View></Modal>}
  </View>;
}

function StudyCard({ word, width, height, onPlay, onSpeak }: { word: StudyWord; width: number; height: number; onPlay?: () => void; onSpeak: (word: StudyWord) => void }) {
  const { colors, styles } = useTheme(createStyles);
  const [flipped, setFlipped] = useState(false);
  const turn = useRef(new Animated.Value(0)).current;
  // React Native Web does not fit text automatically; size the split layout for both runtimes.
  const meaningSize = word.meaning.length > 100 ? 12 : word.meaning.length > 65 ? 13 : word.meaning.length > 35 ? 15 : 18;
  useEffect(() => () => { turn.stopAnimation(); }, [turn]);
  function flip() {
    const next = !flipped;
    setFlipped(next);
    Animated.timing(turn, { toValue: next ? 1 : 0, duration: 260, useNativeDriver: true }).start();
  }
  return <View style={{ width, height }}><View style={styles.cardSpacing}>
    <Pressable accessibilityRole="button" accessibilityLabel={flipped ? 'Yaponcha so‘zni ko‘rsatish' : 'Kartochka ma’nosini ko‘rsatish'} onPress={flip} style={styles.cardTouch} testID={`topic-card-${word.id}`}>
      <Animated.View style={[styles.cardFace, { transform: [{ perspective: 1000 }, { rotateY: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }], opacity: turn.interpolate({ inputRange: [0, 0.49, 0.5, 1], outputRange: [1, 1, 0, 0] }) }]}>
        <Text style={styles.cardJapanese} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.6}>{word.japaneseWord}</Text>
        {word.hiragana ? <Text style={styles.cardReading}>{word.hiragana}</Text> : null}
        <Text style={styles.cardHint}>Ma’nosini ko‘rish uchun bosing</Text>
      </Animated.View>
      <Animated.View style={[styles.cardFace, word.imageUrl && styles.cardWithImage, { transform: [{ perspective: 1000 }, { rotateY: turn.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] }) }], opacity: turn.interpolate({ inputRange: [0, 0.49, 0.5, 1], outputRange: [0, 0, 1, 1] }) }]} testID={`topic-card-back-${word.id}`}>
        {word.imageUrl ? <View style={[styles.cardImageRow, { height: Math.min(height - 100, 220) }]}>
          <View style={styles.cardImageWords} testID="topic-card-image-words"><Text style={[styles.imageMeaning, { fontSize: meaningSize, lineHeight: meaningSize * 1.3 }]} numberOfLines={5} adjustsFontSizeToFit minimumFontScale={0.65}>{word.meaning}</Text></View>
          <View style={styles.cardImageSlot}>{flipped ? <CardImage imageUrl={word.imageUrl} label={`${word.japaneseWord} rasmi`} /> : null}</View>
        </View> : <Text style={styles.cardMeaning} numberOfLines={6} adjustsFontSizeToFit minimumFontScale={0.65}>{word.meaning}</Text>}
        <Text style={styles.cardHint}>So‘zga qaytish uchun bosing</Text>
      </Animated.View>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Talaffuzni eshitish" onPress={() => onSpeak(word)} style={styles.speaker}><Ionicons name="volume-high-outline" size={21} color={colors.primary} /></Pressable>
    {onPlay ? <Pressable accessibilityRole="button" accessibilityLabel="Flashcard o‘yinini ochish" onPress={onPlay} style={styles.expand}><Ionicons name="resize-outline" size={19} color={colors.muted} /></Pressable> : null}
  </View></View>;
}

export function TopicStudyCards({ words, topicId, editable = false, saved = true, onSaveRequired }: { words: StudyWord[]; topicId: string; editable?: boolean; saved?: boolean; onSaveRequired?: () => void }) {
  const { colors, styles } = useTheme(createStyles);
  const pronunciation = usePronunciation();
  const window = useWindowDimensions();
  const [width, setWidth] = useState(Math.min(window.width, 560) - 32);
  const [active, setActive] = useState(0);
  const list = useRef<FlatList<StudyWord>>(null);
  const firstId = words[0]?.id;
  useEffect(() => { setActive(0); list.current?.scrollToOffset({ offset: 0, animated: false }); }, [firstId, width]);
  const height = window.width >= 600 ? 350 : 270;
  function play() {
    if (!saved) { onSaveRequired?.(); return; }
    router.push({ pathname: '/game/[type]', params: { type: 'FLASHCARD', topicId } });
  }
  return <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} testID="topic-study">
    {words.length ? <>
      <FlatList ref={list} data={words} horizontal pagingEnabled nestedScrollEnabled directionalLockEnabled showsHorizontalScrollIndicator={false} keyExtractor={(word) => word.id} extraData={width} getItemLayout={(_, index) => ({ length: width, offset: width * index, index })} renderItem={({ item }) => <StudyCard word={item} width={width} height={height} onPlay={play} onSpeak={pronunciation.speakWord} />} onScroll={(event) => setActive(Math.max(0, Math.min(words.length - 1, Math.round(event.nativeEvent.contentOffset.x / width))))} scrollEventThrottle={16} style={{ height }} testID="topic-card-list" />
      <View style={styles.pagination} accessible accessibilityLabel={`${active + 1} / ${words.length}`}><View style={styles.dots}>{words.slice(Math.max(0, Math.min(active - 3, words.length - 7)), Math.max(0, Math.min(active - 3, words.length - 7)) + 7).map((word) => <View key={word.id} style={[styles.dot, word.id === words[active]?.id && styles.activeDot]} />)}</View></View>
    </> : <View style={[styles.empty, { height }]}><Ionicons name="layers-outline" size={35} color={colors.primary} /><Text style={styles.emptyTitle}>Hali kartochka yo‘q</Text><Text style={styles.emptyHint}>{editable ? 'Pastdagi boshqaruvdan birinchi so‘zni qo‘shing.' : 'Bu mavzuga hali so‘z qo‘shilmagan.'}</Text></View>}
    {pronunciation.error ? <Notice message={pronunciation.error} /> : null}
  </View>;
}

export function TopicInfo({ name, author, count, onAuthor, description }: { name: string; author: string; count: number; onAuthor?: () => void; description?: string | null }) {
  const { colors, styles } = useTheme(createStyles);
  return <View style={styles.info}><Text style={styles.title}>{name}</Text>{description ? <Text style={styles.description}>{description}</Text> : null}
    <View style={styles.authorRow}><View style={styles.avatar}><Text style={styles.initial}>{author.charAt(0).toUpperCase()}</Text></View><Text style={styles.author} numberOfLines={1}>{author}</Text><View style={styles.divider} /><Text style={styles.count}>{count} ta kartochka</Text></View>
    {onAuthor ? <Pressable accessibilityRole="button" accessibilityLabel="Yaratuvchi profiliga kirish" onPress={onAuthor} style={styles.authorLink}><Ionicons name="person-outline" size={13} color={colors.muted} /><Text style={styles.authorLinkText}>Yaratuvchi profiliga kirish</Text></Pressable> : null}
  </View>;
}

const games: { type: string; title: string; icon: Icon; min: number }[] = [
  { type: 'FLASHCARD', title: 'Flashcard', icon: 'layers-outline', min: 1 },
  { type: 'TEST', title: 'Test', icon: 'list-outline', min: 4 },
  { type: 'MATCH', title: 'Moslash', icon: 'link-outline', min: 4 },
  { type: 'WRITE', title: 'Yozish', icon: 'pencil-outline', min: 4 },
  { type: 'SHOOTER', title: 'Kosmik', icon: 'rocket-outline', min: 4 },
  { type: 'BLOCKS', title: 'Blok', icon: 'grid-outline', min: 4 },
];
export function TopicGameLinks({ topicId, count, saved = true }: { topicId: string; count: number; saved?: boolean }) {
  const { colors, styles } = useTheme(createStyles);
  const { user } = useAuth();
  return <View style={styles.gamesSection}><Text style={styles.sectionTitle}>O‘YINLAR</Text><View style={styles.games}>{games.filter((game) => !isGameHidden(game.type)).map((game) => {
    const locked = isGameLocked(game.type, user?.role);
    const disabled = locked || count < game.min || !saved;
    return <Pressable key={game.type} accessibilityRole="button" accessibilityLabel={game.title} accessibilityState={{ disabled }} disabled={disabled} onPress={() => router.push({ pathname: '/game/[type]', params: { type: game.type, topicId } })} style={({ pressed }) => [styles.game, pressed && { opacity: 0.7 }]}><View style={styles.gameIcon}><Ionicons name={locked ? 'lock-closed-outline' : game.icon} size={19} color={locked ? colors.muted : colors.primary} /></View><View style={styles.gameLabel}><Text style={[styles.gameTitle, disabled && { color: colors.secondary }]}>{game.title}</Text><Text style={styles.gameHint}>{locked ? 'Hozircha yopiq' : count < game.min ? `Kamida ${game.min} ta so‘z` : !saved ? 'Avval mavzuni saqlang' : game.type === 'SHOOTER' ? 'Admin sinovi' : 'Mashqni boshlash'}</Text></View></Pressable>;
  })}</View></View>;
}

export function TopicManagement({ children, title = 'Kartochkalarni boshqarish' }: { children: ReactNode; title?: string }) {
  const { colors, styles } = useTheme(createStyles);
  const [open, setOpen] = useState(false);
  return <View style={styles.management}><Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={styles.managementButton}><Ionicons name="pricetag-outline" size={19} color={colors.primary} /><Text style={styles.managementTitle}>{title}</Text><Ionicons name={open ? 'remove' : 'add'} size={20} color={colors.muted} /></Pressable>{open ? <View style={styles.managementBody}>{children}</View> : null}</View>;
}

export const createTopicPageStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingBottom: 26, width: '100%', maxWidth: 560, alignSelf: 'center' },
});
const createStyles = (colors: ThemeColors) => StyleSheet.create({
  toolbar: { zIndex: 20, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 20 },
  toolbarRow: { flexDirection: 'row', justifyContent: 'space-between' },
  back: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  more: { width: 58, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  menuBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: -3000 },
  menu: { position: 'absolute', top: 64, right: 16, width: 224, padding: 6, borderRadius: 24, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, elevation: 8 },
  menuAction: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10 }, menuText: { color: colors.text, fontSize: 13, fontWeight: '700', flex: 1 }, menuSeparator: { height: 1, backgroundColor: colors.border, marginHorizontal: 0, marginVertical: 4 }, soon: { color: colors.muted, fontSize: 9 },
  empty: { borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', padding: 20 },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: '800', marginTop: 16 }, emptyHint: { color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 7 },
  cardSpacing: { flex: 1, marginHorizontal: 6 }, cardTouch: { flex: 1 }, cardFace: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.surface, borderRadius: 24, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, paddingVertical: 50, backfaceVisibility: 'hidden' },
  cardJapanese: { color: colors.text, fontSize: 36, fontWeight: '800', textAlign: 'center' }, cardReading: { color: colors.primary, fontSize: 18, marginTop: 12, textAlign: 'center' }, cardMeaning: { color: colors.text, fontSize: 26, fontWeight: '700', textAlign: 'center' }, cardHint: { position: 'absolute', bottom: 22, left: 48, right: 48, textAlign: 'center', color: colors.muted, fontSize: 11 }, speaker: { position: 'absolute', right: 14, top: 14, padding: 8 },
  expand: { position: 'absolute', right: 8, bottom: 8, width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
  cardWithImage: { paddingHorizontal: 18 }, cardImageRow: { width: '100%', flexDirection: 'row', alignItems: 'stretch', gap: 14 }, cardImageWords: { flex: 1.15, justifyContent: 'center', gap: 7 }, cardImageSlot: { flex: 1, minWidth: 0 }, imageMeaning: { color: colors.text, fontSize: 18, fontWeight: '700', textAlign: 'left', flexShrink: 1 },
  pagination: { marginTop: 20, alignItems: 'center', justifyContent: 'center' }, dots: { flexDirection: 'row', gap: 8 }, dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border }, activeDot: { width: 20, backgroundColor: colors.primary },
  info: { marginTop: 30 }, title: { color: colors.text, fontSize: 28, fontWeight: '800' }, description: { color: colors.secondary, fontSize: 13, lineHeight: 20, marginTop: 8 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 16 }, avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }, initial: { color: colors.onPrimary, fontWeight: '800', fontSize: 14 }, author: { color: colors.secondary, fontSize: 13, fontWeight: '600', flexShrink: 1 }, divider: { height: 17, width: 1, backgroundColor: colors.border, marginHorizontal: 3 }, count: { color: colors.secondary, fontSize: 12 }, authorLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 9, alignSelf: 'flex-start', minHeight: 18 }, authorLinkText: { color: colors.muted, fontSize: 11 },
  gamesSection: { marginTop: 32 }, sectionTitle: { color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1.4, marginBottom: 13 }, games: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, game: { width: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 22 }, gameIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: themeColor(colors, '#2D211E'), alignItems: 'center', justifyContent: 'center' }, gameLabel: { flex: 1 }, gameTitle: { color: colors.text, fontSize: 13, fontWeight: '800' }, gameHint: { color: colors.muted, fontSize: 9, marginTop: 3 },
  management: { marginTop: 36 }, managementButton: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 22 }, managementTitle: { flex: 1, color: colors.text, fontWeight: '800', fontSize: 13 }, managementBody: { gap: 10, paddingTop: 14 },
});
