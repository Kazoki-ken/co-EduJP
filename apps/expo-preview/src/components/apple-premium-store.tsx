import Ionicons from '@expo/vector-icons/Ionicons';
import { finishTransaction, getPendingTransactionsIOS, restorePurchases, getAvailablePurchases as readPurchases, useIAP, type Purchase } from 'expo-iap';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, jsonBody } from '../lib/api';
import { createApplePurchaseQueue, type AppleBillingAccount as Account } from '../lib/apple-purchase-queue';
import { useThemeWithPremium as useTheme } from '../lib/premium-theme';
import type { ThemeColors } from '../lib/theme';
import type { PremiumPlans } from '../lib/premium';
export type ApplePremiumProps = { visible: boolean; plans: PremiumPlans; onClose: () => void; onCheckStatus: () => Promise<boolean> };

export function ApplePremiumStore({ visible, onClose, onCheckStatus }: ApplePremiumProps) {
  const { colors, styles } = useTheme(createStyles);
  const insets = useSafeAreaInsets();
  const [account, setAccount] = useState<Account | null>(null);
  const [plan, setPlan] = useState<'monthly' | 'yearly'>('monthly');
  const [operationBusy, setOperationBusy] = useState(false), [verifying, setVerifying] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(false), [productsChecked, setProductsChecked] = useState(false), [message, setMessage] = useState('');
  const busy = operationBusy || verifying;
  const visibleRef = useRef(visible); visibleRef.current = visible;
  const checkRef = useRef(onCheckStatus); checkRef.current = onCheckStatus;
  const queue = useMemo(() => createApplePurchaseQueue({
    verify: async (purchase: Purchase) => {
      setMessage('Apple xaridingiz tasdiqlanmoqda…');
      const nativeEnvironment = 'environmentIOS' in purchase ? purchase.environmentIOS?.toLowerCase() : undefined;
      const environment = nativeEnvironment === 'sandbox' ? 'Sandbox' : nativeEnvironment === 'production' ? 'Production' : undefined;
      return api<{ active: boolean }>('/premium/apple/verify', { ...jsonBody({ transactionId: purchase.id, environment }), timeoutMs: 90000 });
    },
    finish: purchase => finishTransaction({ purchase, isConsumable: false }),
    onVerified: async result => {
      setMessage(result.active ? 'Premium faollashdi.' : 'Bu obuna hozir faol emas.');
      if (visibleRef.current) await checkRef.current();
    },
    onError: e => setMessage(e instanceof Error ? e.message : 'Xaridni tekshirib bo‘lmadi. Xaridni tiklashni bosing.'),
    onBusy: setVerifying,
  }), []);
  const { connected, subscriptions, fetchProducts, requestPurchase, reconnect } = useIAP({
    onPurchaseSuccess: purchase => { void queue.enqueue(purchase).finally(() => setOperationBusy(false)); },
    onPurchaseError: error => {
      setOperationBusy(false);
      setMessage(error.code === 'user-cancelled' ? '' : ['deferred-payment', 'pending'].includes(error.code ?? '') ? 'Xarid Apple tasdig‘ini kutmoqda. Tasdiqlangach Premium faollashadi.' : error.message);
    },
    onError: error => { setOperationBusy(false); setMessage(error.message); },
  });
  const loadAccount = useCallback(async () => {
    try { const value = await api<Account>('/premium/apple/account'); queue.setAccount(value); setAccount(value); setMessage(''); await queue.retry(); }
    catch (e) { setMessage(e instanceof Error ? e.message : 'App Store bilan ulanishda xato.'); }
  }, [queue]);
  useEffect(() => { if (visible) void loadAccount(); }, [visible, loadAccount]);
  useEffect(() => {
    if (!visible || !connected || !account) return;
    queue.recheck();
    const recover = async () => {
      // Current entitlements alone omit unfinished expired/revoked transactions.
      const results = await Promise.allSettled([getPendingTransactionsIOS(), readPurchases()]);
      for (const result of results) if (result.status === 'fulfilled') for (const purchase of result.value) await queue.enqueue(purchase);
      await queue.retry();
    };
    setLoadingProducts(true);
    void fetchProducts({ skus: Object.values(account.products), type: 'subs' }).catch(e => setMessage(e instanceof Error ? e.message : 'App Store tariflari yuklanmadi.')).finally(() => { setLoadingProducts(false); setProductsChecked(true); });
    void recover();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') void recover(); });
    return () => listener.remove();
  }, [visible, connected, account, fetchProducts, queue]);
  const product = subscriptions.find(p => p.id === account?.products[plan] && p.platform === 'ios');
  // A disabled buy button alone looked like a frozen screen when StoreKit returned no plans.
  const noProducts = productsChecked && !loadingProducts && !subscriptions.some(p => p.platform === 'ios' && !!account && Object.values(account.products).includes(p.id));
  async function buy() {
    if (!connected || !product || !account || busy) return;
    setOperationBusy(true); setMessage('App Store to‘lov oynasi ochilmoqda…');
    try { await requestPurchase({ type: 'subs', request: { apple: { sku: product.id, appAccountToken: account.appAccountToken, andDangerouslyFinishTransactionAutomatically: false } } }); }
    catch (e) { setOperationBusy(false); setMessage(e instanceof Error ? e.message : 'To‘lov oynasi ochilmadi.'); }
  }
  async function restore() {
    if (busy || !account || !connected) return; queue.recheck(); setOperationBusy(true); setMessage('Xaridlar tiklanmoqda…');
    try {
      await restorePurchases(); const purchases = await readPurchases();
      const unfinished = await getPendingTransactionsIOS();
      const matching = [...purchases, ...unfinished].filter(p => p.store === 'apple' && Object.values(account.products).includes(p.productId));
      for (const purchase of matching) await queue.enqueue(purchase);
      await queue.retry();
      if (!matching.length) setMessage('Bu Apple hisobida KitsuGO Premium obunasi topilmadi.');
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Xaridlar tiklanmadi.'); }
    finally { setOperationBusy(false); }
  }
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}><View style={styles.overlay}><ScrollView contentContainerStyle={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
    <Pressable accessibilityRole="button" accessibilityLabel="Yopish" onPress={onClose} style={styles.close}><Ionicons name="close" size={22} color={colors.text} /></Pressable>
    <Text style={styles.title}>KitsuGO Premium</Text>
    <Text style={styles.copy}>Ko‘proq mashqlar, JLPT sinovlari, AI bilan suhbat va rasmli kartochkalar.</Text>
    {(['monthly', 'yearly'] as const).map(key => {
      const item = subscriptions.find(p => p.id === account?.products[key] && p.platform === 'ios');
      return <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: plan === key, disabled: !item || busy }} disabled={!item || busy} onPress={() => setPlan(key)} style={[styles.option, plan === key && styles.selected]}>
        <Ionicons name={plan === key ? 'radio-button-on' : 'radio-button-off'} size={22} color={colors.primary} /><View style={styles.optionText}><Text style={styles.plan}>{key === 'monthly' ? '1 oylik obuna' : '1 yillik obuna'}</Text><Text style={styles.copy}>{item ? `${item.displayPrice} / ${key === 'monthly' ? 'oy' : 'yil'}` : loadingProducts || !account ? 'App Store tariflari yuklanmoqda…' : 'App Store’da hozir mavjud emas'}</Text></View>
      </Pressable>;
    })}
    <Text style={styles.copy}>To‘lov Apple hisobingizdan olinadi. Obuna bekor qilinmaguncha avtomatik yangilanadi. Yangilanishni joriy davr tugashidan kamida 24 soat oldin Apple hisobingizdagi Obunalar bo‘limida o‘chirishingiz mumkin.</Text>
    {message ? <Text accessibilityRole="alert" style={styles.copy}>{message}</Text> : noProducts ? <Text accessibilityRole="alert" style={styles.copy}>App Store tariflarni hozircha bermadi. Birozdan so‘ng «Qayta ulanish»ni bosing.</Text> : null}
    <Pressable accessibilityRole="button" disabled={!connected || !product || !account || busy} onPress={() => void buy()} style={[styles.buy, (!connected || !product || !account || busy) && styles.disabled]}>{busy ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.buyText}>App Store orqali obuna bo‘lish</Text>}</Pressable>
    <Pressable disabled={busy || loadingProducts} onPress={() => { void (async () => { try { if (!connected) await reconnect(); await loadAccount(); } catch { setMessage('App Store bilan ulanish tiklanmadi. Qayta urinib ko‘ring.'); } })(); }} style={styles.link}><Text style={styles.linkText}>Qayta ulanish</Text></Pressable>
    <Pressable disabled={busy || !account || !connected} onPress={() => void restore()} style={styles.link}><Text style={styles.linkText}>Xaridni tiklash</Text></Pressable>
    <Pressable onPress={() => void Linking.openURL('https://apps.apple.com/account/subscriptions')} style={styles.link}><Text style={styles.linkText}>Obunani boshqarish yoki bekor qilish</Text></Pressable>
    <View style={styles.legal}><Pressable onPress={() => void Linking.openURL('https://edujp.uz/privacy.html')}><Text style={styles.linkText}>Maxfiylik siyosati</Text></Pressable><Pressable onPress={() => void Linking.openURL('https://www.apple.com/legal/internet-services/itunes/dev/stdeula/')}><Text style={styles.linkText}>Foydalanish shartlari</Text></Pressable></View>
  </ScrollView></View></Modal>;
}
const createStyles = (c: ThemeColors) => StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.7)', paddingTop: 50 },
  sheet: { backgroundColor: c.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, gap: 14 }, close: { alignSelf: 'flex-end', padding: 4 },
  title: { color: c.text, fontSize: 25, fontWeight: '800' }, copy: { color: c.secondary, fontSize: 13, lineHeight: 19 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: c.border, borderRadius: 16, padding: 16 }, selected: { borderColor: c.primary }, optionText: { flex: 1, gap: 5 }, plan: { color: c.text, fontSize: 16, fontWeight: '700' },
  buy: { backgroundColor: c.primary, minHeight: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }, buyText: { color: c.onPrimary, fontSize: 14, fontWeight: '800' }, disabled: { opacity: 0.5 },
  link: { alignItems: 'center', paddingVertical: 7 }, linkText: { color: c.primary, fontSize: 12, textDecorationLine: 'underline' }, legal: { flexDirection: 'row', justifyContent: 'space-evenly', gap: 12, flexWrap: 'wrap' },
});
