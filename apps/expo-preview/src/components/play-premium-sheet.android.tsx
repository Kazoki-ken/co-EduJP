import Ionicons from '@expo/vector-icons/Ionicons';
import { deepLinkToSubscriptions, finishTransaction, useIAP, type Purchase } from 'expo-iap';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, jsonBody } from '../lib/api';
import type { ThemeColors } from '../lib/theme';
import { useThemeWithPremium as useTheme, themeColor } from '../lib/premium-theme';
import type { PremiumPlans } from '../lib/premium';

const PRODUCT_ID = 'edujp_premium';
type Plan = 'monthly' | 'yearly';

export function PlayPremiumSheet({ visible, onClose, onCheckStatus }: {
  visible: boolean; plans: PremiumPlans; onClose: () => void; onCheckStatus: () => Promise<boolean>;
}) {
  const { colors, styles } = useTheme(createStyles);
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState<Plan>('monthly');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const pendingTokens = useRef(new Set<string>());
  const verifiedTokens = useRef(new Set<string>());

  const verify = useCallback(async (purchase: Purchase) => {
    if (purchase.productId !== PRODUCT_ID || !purchase.purchaseToken || pendingTokens.current.has(purchase.purchaseToken) || verifiedTokens.current.has(purchase.purchaseToken)) return;
    const token = purchase.purchaseToken;
    pendingTokens.current.add(token);
    setBusy(true); setMessage('Xarid tasdiqlanmoqda…');
    try {
      const result = await api<{ active: boolean }>('/premium/play/verify', jsonBody({ purchaseToken: token }));
      if (!result.active) { setMessage('Google Play to‘lovni hali yakunlamagan. Keyinroq qayta tekshiring.'); return; }
      verifiedTokens.current.add(token);
      // The server acknowledges the Play purchase. A client-side finish can fail
      // when Play has already marked it acknowledged, so it must not hide access.
      try { await finishTransaction({ purchase, isConsumable: false }); } catch { /* Server retries acknowledgement. */ }
      await onCheckStatus();
      setMessage('Premium faollashdi.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Xaridni tasdiqlab bo‘lmadi. Qayta tekshiring.');
    } finally {
      pendingTokens.current.delete(token);
      setBusy(false);
    }
  }, [onCheckStatus]);

  const { connected, subscriptions, availablePurchases, fetchProducts, getAvailablePurchases, requestPurchase } = useIAP({
    onPurchaseSuccess: purchase => { void verify(purchase); },
    onPurchaseError: error => { setBusy(false); setMessage(error.message); },
    onError: error => setMessage(error.message),
  });

  useEffect(() => {
    if (!connected) return;
    void fetchProducts({ skus: [PRODUCT_ID], type: 'subs' });
    void getAvailablePurchases();
  }, [connected, fetchProducts, getAvailablePurchases]);

  useEffect(() => {
    if (!visible || !connected) return;
    void getAvailablePurchases();
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void getAvailablePurchases();
    });
    return () => listener.remove();
  }, [visible, connected, getAvailablePurchases]);

  useEffect(() => {
    if (!visible) return;
    for (const purchase of availablePurchases) void verify(purchase);
  }, [visible, availablePurchases, verify]);

  const product = subscriptions.find(subscription => subscription.id === PRODUCT_ID && subscription.platform === 'android');
  const offers = useMemo(() => {
    const available = product?.platform === 'android' ? product.subscriptionOffers : [];
    return {
      monthly: available.find(offer => offer.basePlanIdAndroid === 'monthly' && offer.offerTokenAndroid),
      yearly: available.find(offer => offer.basePlanIdAndroid === 'yearly' && offer.offerTokenAndroid),
    };
  }, [product]);

  async function buy() {
    const offer = offers[selected];
    if (!offer?.offerTokenAndroid || !connected || busy) return;
    setBusy(true); setMessage('Google Play to‘lov oynasi ochilmoqda…');
    try {
      const { accountId } = await api<{ accountId: string }>('/premium/play/account');
      await requestPurchase({
        type: 'subs',
        request: { google: {
          skus: [PRODUCT_ID],
          subscriptionOffers: [{ sku: PRODUCT_ID, offerToken: offer.offerTokenAndroid }],
          obfuscatedAccountId: accountId,
        } },
      });
    } catch (error) {
      setBusy(false);
      setMessage(error instanceof Error ? error.message : 'Google Play to‘lov oynasi ochilmadi.');
    }
  }

  async function restore() {
    setMessage('Obuna holati tekshirilmoqda…');
    await getAvailablePurchases();
  }

  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={styles.overlay}>
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Yopish" onPress={onClose} style={styles.close}>
          <Ionicons name="close" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>KitsuGO Premium</Text>
        <Text style={styles.subtitle}>Obuna avtomatik yangilanadi. Google Play orqali istalgan vaqtda bekor qilishingiz mumkin.</Text>
        {(['monthly', 'yearly'] as const).map(plan => {
          const offer = offers[plan];
          return <Pressable key={plan} accessibilityRole="radio" accessibilityState={{ checked: selected === plan, disabled: !offer || busy }}
            disabled={!offer || busy} onPress={() => setSelected(plan)} style={[styles.option, selected === plan && styles.selected]}>
            <Ionicons name={selected === plan ? 'radio-button-on' : 'radio-button-off'} size={22} color={themeColor(colors, '#FFD17A')} />
            <View style={styles.optionText}><Text style={styles.planName}>{plan === 'monthly' ? 'Oylik obuna' : 'Yillik obuna'}</Text>
              <Text style={styles.price}>{offer ? `${offer.displayPrice} / ${plan === 'monthly' ? 'oy' : 'yil'}` : 'Google Play’da hozir mavjud emas'}</Text></View>
          </Pressable>;
        })}
        {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
        <Pressable accessibilityRole="button" disabled={!connected || !offers[selected] || busy} onPress={() => void buy()}
          style={[styles.buy, (!connected || !offers[selected] || busy) && styles.disabled]}>
          {busy ? <ActivityIndicator color="#1E2110" /> : <Text style={styles.buyText}>Google Play orqali obuna bo‘lish</Text>}
        </Pressable>
        <Pressable onPress={() => void restore()} style={styles.link}><Text style={styles.linkText}>Xaridni tiklash</Text></Pressable>
        <Pressable onPress={() => void deepLinkToSubscriptions({ skuAndroid: PRODUCT_ID, packageNameAndroid: 'uz.edujp.app' })} style={styles.link}>
          <Text style={styles.linkText}>Obunani boshqarish yoki bekor qilish</Text>
        </Pressable>
      </View>
    </View>
  </Modal>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.7)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, paddingTop: 20, gap: 14 },
  close: { alignSelf: 'flex-end', padding: 4 },
  title: { color: colors.text, fontSize: 25, fontWeight: '800' },
  subtitle: { color: colors.secondary, fontSize: 13, lineHeight: 19, marginBottom: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16 },
  selected: { borderColor: themeColor(colors, '#FFD17A') },
  optionText: { flex: 1, gap: 5 }, planName: { color: colors.text, fontWeight: '700', fontSize: 16 },
  price: { color: colors.secondary, fontSize: 13 }, message: { color: colors.secondary, fontSize: 12, lineHeight: 18 },
  buy: { alignItems: 'center', justifyContent: 'center', minHeight: 54, borderRadius: 16, backgroundColor: themeColor(colors, '#FFD17A'), marginTop: 8 },
  disabled: { opacity: 0.5 }, buyText: { color: '#332416', fontSize: 14, fontWeight: '800' },
  link: { alignItems: 'center', paddingVertical: 5 }, linkText: { color: themeColor(colors, '#FFD17A'), fontSize: 12 },
});
