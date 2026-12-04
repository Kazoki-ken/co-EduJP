import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { FEATURES } from '../lib/features';
import { aiOpen, premiumFeaturesOpen } from '../lib/premium';
import { radius, useTheme, type ThemeColors } from '../lib/theme';

/**
 * The one Premium paywall of the app: a picture on top and a sheet that slides
 * up from below, the same for every locked feature. Screens open it with
 * `usePremiumSheet().openPremium(reason)`. "Premiumga o‘tish" opens the
 * /premium screen, which explains the plans and runs the store purchase.
 */
export type PremiumReason = 'games' | 'ai' | 'jlpt' | 'images' | 'profile' | 'library' | 'share' | 'premium';

// One picture per reason in assets/premium/ (docs/PREMIUM_OYNA_TAKLIF.md §4).
// The current files are mascot placeholders; replacing a file updates the art.
const COPY: Record<PremiumReason, { title: string; detail: string; hero: number }> = {
  games: { title: 'Cheksiz o‘ynang', detail: 'Blok jumboq Premium bilan ochiladi. O‘rganish o‘yinlari esa doim bepul.', hero: require('../../assets/premium/games.webp') },
  ai: { title: 'Sensei bilan ko‘proq gaplashing', detail: 'Bugungi bepul AI javoblari tugadi. Premium bilan kuniga ko‘proq suhbatlashing.', hero: require('../../assets/premium/ai.webp') },
  jlpt: { title: 'JLPT’ga tayyorlaning', detail: 'JLPT sinov imtihonlari Premium bilan ochiladi.', hero: require('../../assets/premium/jlpt.webp') },
  images: { title: 'So‘zlarni rasm bilan yodlang', detail: 'Kartochkaga rasm qo‘yish Premium imkoniyati.', hero: require('../../assets/premium/images.webp') },
  profile: { title: 'Profilingizni bezang', detail: 'Profil rasmi va muqovasi Premium bilan.', hero: require('../../assets/premium/profile.webp') },
  library: { title: 'Lug‘atingizni kengaytiring', detail: 'Bepul tarif chegarasiga yetdingiz. Premium bilan ko‘proq mavzu va so‘z saqlaysiz.', hero: require('../../assets/premium/library.webp') },
  share: { title: 'Lug‘atingizni ulashing', detail: 'Mavzu va kitoblarni boshqalarga ochish Premium bilan.', hero: require('../../assets/premium/share.webp') },
  premium: { title: 'KitsuGO Premium', detail: 'Blok jumboq, ko‘proq AI, rasmli kartochkalar va kengroq lug‘at.', hero: require('../../assets/premium/premium.webp') },
};

/** Titles while Premium is hidden (FEATURES.premium): a limit, never an offer. */
const LIMIT_TITLE: Record<PremiumReason, string> = {
  games: 'Bugungi limit tugadi',
  ai: 'AI suhbat',
  jlpt: 'JLPT sinovlari',
  images: 'Kartochka rasmlari',
  profile: 'Profil dizayni',
  library: 'Chegaraga yetdingiz',
  share: 'Ulashish',
  premium: 'Chegaraga yetdingiz',
};
const LIMIT_DETAIL = 'Bu imkoniyat hozircha mavjud emas. Keyinroq qayta urinib ko‘ring.';

interface Request {
  reason: PremiumReason;
  /** Overrides the default explanation, e.g. with the server's limit message. */
  detail?: string;
  /** Runs when the learner leaves without buying (a gated page goes back). */
  onDismiss?: () => void;
}
interface PremiumSheetValue {
  openPremium: (reason: PremiumReason, options?: Omit<Request, 'reason'>) => void;
  /** Opens the paywall for a 402 answer and reports whether it did. */
  handlePremiumError: (error: unknown, reason: PremiumReason, onDismiss?: () => void) => boolean;
}

const PremiumSheetContext = createContext<PremiumSheetValue | null>(null);

export function usePremiumSheet(): PremiumSheetValue {
  const value = useContext(PremiumSheetContext);
  if (!value) throw new Error('usePremiumSheet must be used inside PremiumSheetProvider');
  return value;
}

/**
 * Closes a Premium-only screen to free learners: the sheet opens every time the
 * screen gains focus, and declining it goes back. Admins always pass.
 * Returns whether the screen is locked for this account.
 */
export function usePremiumGate(reason: PremiumReason, enabled = true): boolean {
  const { user } = useAuth();
  const { openPremium } = usePremiumSheet();
  // AI follows the free daily AI allowance; everything else the server's "Tekin davr".
  const locked = enabled && !!user && (reason === 'ai' ? !aiOpen(user) : !premiumFeaturesOpen(user));
  useFocusEffect(useCallback(() => {
    if (!locked) return;
    openPremium(reason, { onDismiss: () => (router.canGoBack() ? router.back() : router.replace('/(tabs)')) });
  }, [locked, openPremium, reason]));
  return locked;
}

export function PremiumSheetProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null);
  /** Runs once the sheet has fully closed (navigation must not race the modal). */
  const afterClose = useRef<(() => void) | null>(null);

  const openPremium = useCallback((reason: PremiumReason, options: Omit<Request, 'reason'> = {}) => {
    setRequest({ reason, ...options });
  }, []);

  const handlePremiumError = useCallback((error: unknown, reason: PremiumReason, onDismiss?: () => void) => {
    if (!(error instanceof ApiError) || error.status !== 402) return false;
    openPremium(reason, { detail: error.message, onDismiss });
    return true;
  }, [openPremium]);

  const runAfterClose = useCallback(() => {
    const next = afterClose.current;
    afterClose.current = null;
    next?.();
  }, []);

  // iOS cannot navigate or show another screen while a modal is still
  // animating away: that left an invisible layer over the app and froze it.
  // There the action waits for Modal.onDismiss; elsewhere it runs next tick.
  const close = useCallback((next: (() => void) | undefined) => {
    afterClose.current = next ?? null;
    setRequest(null);
    if (Platform.OS !== 'ios') setTimeout(runAfterClose, 0);
  }, [runAfterClose]);

  const dismiss = useCallback(() => close(request?.onDismiss), [close, request]);
  const upgrade = useCallback(() => close(() => router.push('/premium')), [close]);

  const value = useMemo(() => ({ openPremium, handlePremiumError }), [openPremium, handlePremiumError]);

  return <PremiumSheetContext.Provider value={value}>
    {children}
    <Paywall request={request} onClose={dismiss} onUpgrade={upgrade} onDismissed={runAfterClose} />
  </PremiumSheetContext.Provider>;
}

function Paywall({ request, onClose, onUpgrade, onDismissed }: { request: Request | null; onClose: () => void; onUpgrade: () => void; onDismissed: () => void }) {
  const { colors, styles } = useTheme(createStyles);
  const insets = useSafeAreaInsets();
  const copy = COPY[request?.reason ?? 'premium'];

  return <Modal visible={!!request} animationType="slide" transparent statusBarTranslucent onRequestClose={onClose} onDismiss={onDismissed}>
    <View style={styles.root} testID="premium-paywall">
      <LinearGradient colors={['#A9CC63', '#82A942', '#5E7F2A']} style={StyleSheet.absoluteFill} />
      <Pressable accessibilityRole="button" accessibilityLabel="Yopish" onPress={onClose} style={[styles.close, { top: insets.top + 10 }]}>
        <Ionicons name="close" size={30} color="#FFFFFF" />
      </Pressable>
      <Text style={[styles.title, { marginTop: insets.top + 62 }]}>{(FEATURES.premium ? copy.title : LIMIT_TITLE[request?.reason ?? 'premium']).toLocaleUpperCase('uz')}</Text>
      <Image source={copy.hero} contentFit="contain" style={styles.hero} accessibilityIgnoresInvertColors />

      {/* Premium hidden (1.0.3): the same sheet only explains the limit, with no plans or upgrade. */}
      {!FEATURES.premium ? <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
        <Text style={styles.detail}>{request?.detail ?? LIMIT_DETAIL}</Text>
        <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.cta, pressed && styles.pressed]}>
          <Text style={styles.ctaText}>Tushunarli</Text>
        </Pressable>
        <View style={styles.note}>
          <Ionicons name="repeat-outline" size={14} color={colors.muted} />
          <Text style={styles.noteText}>O‘rganish o‘yinlari va takrorlash doim bepul.</Text>
        </View>
      </View> : <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
        <Text style={styles.detail}>{request?.detail ?? copy.detail}</Text>
        <View style={styles.plans}>
          <View style={[styles.plan, styles.freePlan]}>
            <View style={styles.currentPill}><Text style={styles.currentText}>Hozirgi tarif</Text></View>
            <Text style={styles.planName}>Bepul</Text>
            <Ionicons name="heart-outline" size={34} color="#FFFFFF" style={styles.planIcon} />
            <Text style={styles.planNote}>Asosiy o‘rganish</Text>
          </View>
          <LinearGradient colors={['#A9CC63', '#5E7F2A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.plan, styles.premiumPlan]}>
            <Text style={styles.planName}>Premium</Text>
            <Ionicons name="heart" size={34} color="#FFFFFF" style={styles.planIcon} />
            <Text style={styles.planNote}>To‘liq imkoniyat</Text>
          </LinearGradient>
        </View>
        <Pressable accessibilityRole="button" onPress={onUpgrade} style={({ pressed }) => [styles.cta, pressed && styles.pressed]}>
          <Text style={styles.ctaText}>Premiumga o‘tish</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.later}>
          <Text style={styles.laterText}>Hozir emas</Text>
        </Pressable>
        <View style={styles.note}>
          <Ionicons name="repeat-outline" size={14} color={colors.muted} />
          <Text style={styles.noteText}>O‘rganish o‘yinlari va takrorlash doim bepul.</Text>
        </View>
      </View>}
    </View>
  </Modal>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: '#82A942' },
  close: { position: 'absolute', left: 18, zIndex: 2, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { paddingHorizontal: 28, textAlign: 'center', color: '#FFFFFF', fontSize: 30, lineHeight: 34, fontWeight: '900', letterSpacing: 0.3 },
  hero: { flex: 1, width: '100%', maxWidth: 420, alignSelf: 'center', marginTop: 8, marginBottom: -24 },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.large + 4, borderTopRightRadius: radius.large + 4, paddingHorizontal: 22, paddingTop: 26, gap: 16, width: '100%', maxWidth: 560, alignSelf: 'center' },
  detail: { color: colors.text, fontSize: 22, lineHeight: 29, fontWeight: '800' },
  plans: { flexDirection: 'row', gap: 12 },
  plan: { flex: 1, minHeight: 132, borderRadius: radius.card, padding: 14, justifyContent: 'space-between' },
  freePlan: { backgroundColor: '#C9C6C0' },
  premiumPlan: { shadowColor: '#5E7F2A', shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 5 },
  currentPill: { position: 'absolute', top: -10, left: 10, backgroundColor: colors.primaryDark, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 },
  currentText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  planName: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  planIcon: { alignSelf: 'center' },
  planNote: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  cta: { minHeight: 56, borderRadius: radius.card - 4, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 4, borderBottomColor: colors.primaryDark },
  ctaText: { color: colors.onPrimary, fontSize: 19, fontWeight: '900' },
  pressed: { opacity: 0.86 },
  later: { alignItems: 'center', paddingVertical: 4 },
  laterText: { color: colors.secondary, fontSize: 15, fontWeight: '700' },
  note: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  noteText: { color: colors.muted, fontSize: 12 },
});
