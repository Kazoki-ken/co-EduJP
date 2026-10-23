import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Linking from 'expo-linking';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Dimensions, Easing, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, jsonBody } from '../lib/api';
import { annualSavings, defaultPremiumPlan, formatSom, premiumPlanIds, premiumPlanNames, type PremiumCheckout, type PremiumPlanId, type PremiumPlans } from '../lib/premium';
import type { ThemeColors } from '../lib/theme';
import { useThemeWithPremium as useTheme, themeColor } from '../lib/premium-theme';
import { PremiumIcon } from './premium-icon';

export function PremiumPlanSheet({ visible, plans, onClose, onCheckStatus }: {
  visible: boolean; plans: PremiumPlans; onClose: () => void; onCheckStatus: () => Promise<boolean>;
}) {
  const { colors, styles } = useTheme(createStyles);
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState<PremiumPlanId | undefined>(() => defaultPremiumPlan(plans.prices));
  const [checkout, setCheckout] = useState<PremiumCheckout | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [mounted, setMounted] = useState(false);
  const requestInFlight = useRef(false);
  const scroll = useRef<ScrollView>(null);
  const sheetY = useRef(new Animated.Value(Dimensions.get('window').height)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const sheetHeight = useRef(0);
  const dragStart = useRef(0);
  const opening = useRef(false);
  const closing = useRef(false);
  const savings = annualSavings(plans.prices);
  const available = premiumPlanIds.filter(id => plans.prices[id] > 0);
  const recurringPlans = available.length ? available.filter((id): id is 'monthly' | 'yearly' => id !== 'lifetime') : ['monthly', 'yearly'] as const;

  const settle = useCallback(() => {
    Animated.parallel([
      Animated.spring(sheetY, { toValue: 0, stiffness: 420, damping: 38, mass: 0.9, useNativeDriver: true }),
      Animated.timing(backdropOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start();
  }, [sheetY, backdropOpacity]);

  const animateOpen = useCallback(() => {
    if (!opening.current || sheetHeight.current <= 0) return;
    opening.current = false;
    sheetY.setValue(sheetHeight.current);
    settle();
  }, [sheetY, settle]);

  const animateClose = useCallback((notifyParent: boolean) => {
    if (!mounted || closing.current) return;
    opening.current = false; closing.current = true;
    Animated.parallel([
      Animated.timing(sheetY, { toValue: sheetHeight.current || Dimensions.get('window').height, duration: 230, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      Animated.timing(backdropOpacity, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start(({ finished }) => {
      if (!finished) return;
      closing.current = false;
      setMounted(false);
      if (notifyParent) onClose();
    });
  }, [mounted, onClose, sheetY, backdropOpacity]);

  useEffect(() => {
    if (visible && !mounted) {
      opening.current = true;
      sheetY.setValue(Dimensions.get('window').height);
      backdropOpacity.setValue(0);
      setMounted(true);
    } else if (!visible && mounted) animateClose(false);
  }, [visible, mounted, animateClose, sheetY, backdropOpacity]);

  useEffect(() => () => { sheetY.stopAnimation(); backdropOpacity.stopAnimation(); }, [sheetY, backdropOpacity]);

  const close = useCallback(() => { if (!requestInFlight.current) animateClose(true); }, [animateClose]);
  const onSheetLayout = useCallback((event: LayoutChangeEvent) => {
    sheetHeight.current = event.nativeEvent.layout.height;
    animateOpen();
  }, [animateOpen]);
  const handleGesture = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !requestInFlight.current && !closing.current,
    onMoveShouldSetPanResponder: (_, gesture) => !requestInFlight.current && !closing.current && Math.abs(gesture.dy) > Math.abs(gesture.dx) && Math.abs(gesture.dy) > 4,
    onPanResponderGrant: () => {
      sheetY.stopAnimation(value => { dragStart.current = value; });
      backdropOpacity.stopAnimation();
    },
    onPanResponderMove: (_, gesture) => {
      const displacement = dragStart.current + (gesture.dy < 0 ? Math.max(-24, gesture.dy * 0.12) : gesture.dy * 0.72);
      sheetY.setValue(displacement);
      backdropOpacity.setValue(Math.max(0.25, 1 - Math.max(0, displacement) / Math.max(1, sheetHeight.current)));
    },
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dy > 90 || (gesture.dy > 12 && gesture.vy > 0.62)) close();
      else settle();
    },
    onPanResponderTerminate: settle,
    onPanResponderTerminationRequest: () => false,
  }), [sheetY, backdropOpacity, close, settle]);

  useEffect(() => {
    if (!selected || plans.prices[selected] <= 0) {
      setSelected(defaultPremiumPlan(plans.prices)); setCheckout(null);
    }
  }, [plans.prices, selected]);

  async function prepareCheckout() {
    if (!selected || requestInFlight.current || closing.current) return;
    requestInFlight.current = true; setBusy(true); setError(''); setStatusMessage('');
    try {
      const next = await api<PremiumCheckout>('/premium/checkout', jsonBody({ plan: selected }));
      const link = new URL(next.deepLink);
      if (link.protocol !== 'https:' || link.hostname !== 't.me') throw new Error('To‘lov havolasini ochib bo‘lmadi. Qayta urinib ko‘ring.');
      setCheckout(next);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'To‘lovni boshlab bo‘lmadi.'); }
    finally { requestInFlight.current = false; setBusy(false); }
  }

  async function openTelegram() {
    if (!checkout || requestInFlight.current || closing.current) return;
    if (new Date(checkout.expiresAt).getTime() <= Date.now()) {
      setCheckout(null); setError('Havola muddati tugadi. Davom etish tugmasini bosib yangilang.'); return;
    }
    setError('');
    try {
      // Expo Linking on web replaces the current page; keep the app open while paying.
      if (Platform.OS === 'web') window.open(checkout.deepLink, '_blank', 'noopener,noreferrer');
      else await Linking.openURL(checkout.deepLink);
    }
    catch { setError('Telegram ochilmadi. Qayta urinib ko‘ring.'); }
  }

  async function checkStatus() {
    if (requestInFlight.current || closing.current) return;
    requestInFlight.current = true; setChecking(true); setError(''); setStatusMessage('');
    try {
      const active = await onCheckStatus();
      if (!active) setStatusMessage('Premium hali faollashmagan. Chekingiz tasdiqlangach qayta tekshiring.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Holatni tekshirib bo‘lmadi.'); }
    finally { requestInFlight.current = false; setChecking(false); }
  }

  const choose = (id: PremiumPlanId) => {
    if (requestInFlight.current || closing.current) return;
    setSelected(id); setCheckout(null); setError(''); setStatusMessage('');
  };

  return <Modal visible={mounted} transparent animationType="none" onShow={animateOpen} onRequestClose={close} statusBarTranslucent>
    <View style={[styles.overlay, { paddingTop: insets.top + 20 }]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: backdropOpacity }]} />
      <Pressable accessibilityRole="button" accessibilityLabel="Tarif oynasini yopish" onPress={close} style={StyleSheet.absoluteFill} disabled={busy || checking} />
      <Animated.View onLayout={onSheetLayout} style={[styles.sheet, { transform: [{ translateY: sheetY }] }]} testID="premium-plan-sheet">
        <LinearGradient pointerEvents="none" colors={[themeColor(colors, '#30271F'), themeColor(colors, '#211D19'), themeColor(colors, '#292219')]} style={StyleSheet.absoluteFill} />
        <View testID="premium-sheet-handle" accessibilityRole="button" accessibilityLabel="Premium oynasini yopish" accessibilityHint="Pastga torting yoki ikki marta bosing." onAccessibilityTap={close} onAccessibilityEscape={close} style={styles.sheetTop} {...handleGesture.panHandlers}><View style={styles.handle} /></View>
        <ScrollView ref={scroll} showsVerticalScrollIndicator={false} bounces={false} contentContainerStyle={styles.content} onContentSizeChange={() => { if (error || statusMessage) scroll.current?.scrollToEnd({ animated: true }); }}>
          <View style={styles.heading}><View style={styles.iconHalo}><PremiumIcon size={34} color={themeColor(colors, "#FFD17A")} /></View><Text style={styles.title}>KitsuGO Premium</Text></View>
          <Text style={styles.subtitle}>{checkout ? 'To‘lovni Telegramda yakunlang.' : savings > 0 ? `Yillik tarif bilan ${savings}% tejang.` : 'O‘zingizga mos tarifni tanlang.'}</Text>
          {!checkout ? <>
            <View style={styles.planRow} accessibilityRole="radiogroup" accessibilityLabel="Premium tariflari">
              {recurringPlans.map(id => <PlanCard key={id} id={id} price={plans.prices[id]} selected={selected === id} savings={id === 'yearly' ? savings : 0} disabled={busy || checking || plans.prices[id] <= 0} onPress={() => choose(id)} />)}
            </View>
            {available.includes('lifetime') ? <Pressable accessibilityRole="radio" accessibilityLabel={`Umrbod, ${formatSom(plans.prices.lifetime)} so‘m`} aria-checked={selected === 'lifetime'} accessibilityState={{ checked: selected === 'lifetime', disabled: busy || checking }} disabled={busy || checking} onPress={() => choose('lifetime')} style={[styles.lifetime, selected === 'lifetime' && styles.selected]}>
              <Ionicons name="infinite-outline" size={23} color={selected === 'lifetime' ? themeColor(colors, '#FFD17A') : colors.secondary} /><View style={styles.lifetimeCopy}><Text style={styles.lifetimeTitle}>Umrbod Premium</Text><Text style={styles.lifetimeNote}>Bir marta to‘lang</Text></View><View style={styles.lifetimeAmount}><Text style={styles.lifetimePrice}>{formatSom(plans.prices.lifetime)}</Text><Text style={styles.currency}>so‘m</Text></View><Ionicons name={selected === 'lifetime' ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={selected === 'lifetime' ? themeColor(colors, '#FFD17A') : themeColor(colors, '#706453')} />
            </Pressable> : null}
            {selected ? <Text style={styles.total}>Jami: <Text style={styles.totalAmount}>{formatSom(plans.prices[selected])} so‘m</Text> · {premiumPlanNames[selected]}</Text> : <Text style={styles.total}>Tariflar narxi hali belgilanmagan. Narxlar kiritilgach sotib olish ochiladi.</Text>}
          </> : <View style={styles.checkoutCard}>
            <View style={styles.checkoutLabel}><Ionicons name="paper-plane-outline" size={19} color={themeColor(colors, "#FFD17A")} /><Text style={styles.checkoutTitle}>{premiumPlanNames[checkout.plan]} Premium</Text></View>
            <Text style={styles.checkoutAmount}>{formatSom(checkout.amount)} <Text style={styles.checkoutCurrency}>so‘m</Text></Text>
            <Text style={styles.checkoutNote}>Havola {new Date(checkout.expiresAt).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })} gacha amal qiladi.</Text>
          </View>}
          {error ? <View style={styles.message} accessibilityRole="alert"><Ionicons name="information-circle-outline" size={18} color={themeColor(colors, "#FFD17A")} /><Text style={styles.messageText}>{error}</Text></View> : null}
          {statusMessage ? <View style={styles.message}><Ionicons name="time-outline" size={18} color={themeColor(colors, "#FFD17A")} /><Text style={styles.messageText}>{statusMessage}</Text></View> : null}
          <View style={styles.paymentNote}><Ionicons name="shield-checkmark-outline" size={17} color={colors.muted} /><Text style={styles.paymentText}>To‘lov Telegram boti orqali amalga oshiriladi. Botdagi kartaga pul o‘tkazing va chekni yuboring. Administrator tasdiqlagach Premium faollashadi.</Text></View>
          <Text style={styles.terms}>Bir martalik to‘lov. Hisobingizdan avtomatik pul yechilmaydi.</Text>
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={checkout ? 'Telegramda to‘lash' : 'Davom etish'} disabled={busy || checking || !selected} onPress={() => void (checkout ? openTelegram() : prepareCheckout())} style={({ pressed }) => [styles.action, pressed && { opacity: 0.85 }, (busy || checking || !selected) && { opacity: 0.6 }]}>
            <LinearGradient colors={[colors.goldButtonStart, colors.goldButtonEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.actionGradient}>{busy ? <ActivityIndicator color={colors.goldButtonText} /> : <><Text style={styles.actionText}>{checkout ? 'Telegramda to‘lash' : 'Davom etish'}</Text><Ionicons name={checkout ? 'paper-plane-outline' : 'arrow-forward'} size={19} color={colors.goldButtonText} /></>}</LinearGradient>
          </Pressable>
          {checkout ? <>
            <Pressable accessibilityRole="button" accessibilityLabel="To‘lov holatini tekshirish" disabled={busy || checking} onPress={() => void checkStatus()} style={styles.secondaryAction}>{checking ? <ActivityIndicator color={themeColor(colors, "#FFD17A")} size="small" /> : <><Ionicons name="refresh-outline" size={16} color={themeColor(colors, "#FFD17A")} /><Text style={styles.secondaryText}>To‘lov holatini tekshirish</Text></>}</Pressable>
            <Pressable accessibilityRole="button" disabled={busy || checking} onPress={() => { setCheckout(null); setError(''); setStatusMessage(''); }} style={styles.changePlan}><Text style={styles.changePlanText}>Tarifni o‘zgartirish</Text></Pressable>
          </> : null}
        </View>
      </Animated.View>
    </View>
  </Modal>;
}

function PlanCard({ id, price, selected, savings, disabled, onPress }: { id: 'monthly' | 'yearly'; price: number; selected: boolean; savings: number; disabled: boolean; onPress: () => void }) {
  const { colors, styles } = useTheme(createStyles);
  return <Pressable accessibilityRole="radio" accessibilityLabel={`${premiumPlanNames[id]}, ${price > 0 ? `${formatSom(price)} so‘m` : 'narx kutilmoqda'}`} aria-checked={selected} accessibilityState={{ checked: selected, disabled }} disabled={disabled} onPress={onPress} style={[styles.planCard, selected && styles.selected]}>
    {savings > 0 ? <View style={styles.discountBadge}><Text style={styles.discountText}>−{savings}% TEJANG</Text></View> : null}
    <View style={styles.planBody}><Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={selected ? themeColor(colors, '#FFD17A') : themeColor(colors, '#706453')} /><Text style={styles.planName}>{premiumPlanNames[id]}</Text><Text adjustsFontSizeToFit numberOfLines={1} style={[styles.planPrice, price <= 0 && styles.pendingPrice]}>{price > 0 ? formatSom(price) : 'Tez orada'}</Text><Text style={styles.currency}>{price > 0 ? 'so‘m' : 'Narx kutilmoqda'}</Text></View>
    <View style={[styles.rateBar, selected && styles.selectedRate]}><Text style={[styles.rateText, selected && styles.selectedRateText]}>{price > 0 ? `${id === 'yearly' ? '≈ ' : ''}${formatSom(price / (id === 'yearly' ? 12 : 1))} so‘m / oy` : 'Hozircha sotuvda emas'}</Text></View>
  </Pressable>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' }, backdrop: { backgroundColor: 'rgba(8,7,6,0.68)' }, sheet: { width: '100%', maxWidth: 560, maxHeight: '100%', borderTopLeftRadius: 32, borderTopRightRadius: 32, borderWidth: 1, borderColor: themeColor(colors, '#6A5136'), overflow: 'hidden' }, sheetTop: { height: 48, alignItems: 'center', paddingTop: 13, ...(Platform.OS === 'web' ? { touchAction: 'none', userSelect: 'none' } as const : {}) }, handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: themeColor(colors, '#67594A') }, content: { paddingHorizontal: 22, paddingBottom: 18 }, footer: { paddingHorizontal: 22, paddingTop: 8, borderTopWidth: 1, borderTopColor: themeColor(colors, '#4E3E2D'), backgroundColor: themeColor(colors, '#292219') },
  heading: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12 }, iconHalo: { width: 54, height: 54, borderRadius: 27, backgroundColor: themeColor(colors, '#4A3521'), borderColor: themeColor(colors, '#76512C'), borderWidth: 1, alignItems: 'center', justifyContent: 'center' }, title: { color: colors.text, fontSize: 24, letterSpacing: -0.7, fontWeight: '900' }, subtitle: { color: colors.secondary, textAlign: 'center', fontSize: 14, lineHeight: 21, marginTop: 16, marginBottom: 28 },
  planRow: { flexDirection: 'row', gap: 12 }, planCard: { flex: 1, borderWidth: 1, borderColor: themeColor(colors, '#524638'), borderRadius: 24, backgroundColor: themeColor(colors, '#2B251F') }, selected: { borderColor: themeColor(colors, '#EDBC65'), backgroundColor: themeColor(colors, '#362B1E') }, discountBadge: { position: 'absolute', top: -12, alignSelf: 'center', backgroundColor: themeColor(colors, '#F0BC63'), borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6, zIndex: 1 }, discountText: { color: themeColor(colors, '#3A2818'), fontSize: 9, fontWeight: '900', letterSpacing: 0.4 }, planBody: { alignItems: 'center', paddingHorizontal: 9, paddingTop: 24, paddingBottom: 22, gap: 8 }, planName: { color: colors.secondary, fontSize: 13, marginTop: 3 }, planPrice: { color: colors.text, fontSize: 25, fontWeight: '900', letterSpacing: -0.8, width: '100%', textAlign: 'center' }, currency: { color: colors.muted, fontSize: 11 }, rateBar: { minHeight: 42, borderBottomLeftRadius: 23, borderBottomRightRadius: 23, backgroundColor: themeColor(colors, '#322B24'), alignItems: 'center', justifyContent: 'center', padding: 8 }, selectedRate: { backgroundColor: themeColor(colors, '#51402A') }, rateText: { color: colors.muted, fontSize: 10, fontWeight: '600', textAlign: 'center' }, selectedRateText: { color: themeColor(colors, '#FFD17A') },
  lifetime: { marginTop: 14, minHeight: 78, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: themeColor(colors, '#524638'), borderRadius: 18, padding: 12, gap: 10 }, lifetimeCopy: { flex: 1, gap: 5 }, lifetimeTitle: { color: colors.text, fontWeight: '700', fontSize: 12 }, lifetimeNote: { color: colors.muted, fontSize: 10 }, lifetimeAmount: { alignItems: 'flex-end', gap: 4 }, lifetimePrice: { color: colors.text, fontSize: 16, fontWeight: '800' }, total: { textAlign: 'center', color: colors.secondary, fontSize: 11, marginTop: 20, marginBottom: 16, lineHeight: 18 }, totalAmount: { color: themeColor(colors, '#FFD17A'), fontWeight: '700' },
  pendingPrice: { color: colors.secondary, fontSize: 17 },
  action: { borderRadius: 16, overflow: 'hidden', marginTop: 6 }, actionGradient: { minHeight: 54, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10, paddingHorizontal: 12 }, actionText: { color: colors.goldButtonText, fontSize: 15, fontWeight: '900' }, secondaryAction: { minHeight: 50, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, borderWidth: 1, borderColor: themeColor(colors, '#5D4A31'), borderRadius: 16, marginTop: 12 }, secondaryText: { color: themeColor(colors, '#FFD17A'), fontWeight: '700', fontSize: 12 }, changePlan: { minHeight: 44, alignItems: 'center', justifyContent: 'center' }, changePlanText: { color: colors.secondary, fontSize: 11 },
  paymentNote: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 22 }, paymentText: { flex: 1, color: colors.secondary, fontSize: 11, lineHeight: 17 }, terms: { color: colors.muted, textAlign: 'center', fontSize: 10, lineHeight: 16, marginTop: 12 }, message: { flexDirection: 'row', gap: 8, borderWidth: 1, borderColor: themeColor(colors, '#6B5130'), borderRadius: 12, padding: 12, marginBottom: 12, backgroundColor: themeColor(colors, '#3B2D1E') }, messageText: { flex: 1, color: themeColor(colors, '#FFD17A'), fontSize: 12, lineHeight: 18 },
  checkoutCard: { borderColor: themeColor(colors, '#705432'), borderWidth: 1, borderRadius: 22, backgroundColor: themeColor(colors, '#3A2D1F'), padding: 20, marginBottom: 20, gap: 12, alignItems: 'center' }, checkoutLabel: { flexDirection: 'row', alignItems: 'center', gap: 9 }, checkoutTitle: { color: themeColor(colors, '#FFD17A'), fontSize: 14, fontWeight: '700' }, checkoutAmount: { color: colors.text, fontSize: 30, fontWeight: '900' }, checkoutCurrency: { color: colors.secondary, fontSize: 14, fontWeight: '500' }, checkoutNote: { color: colors.muted, fontSize: 11, textAlign: 'center' },
});

