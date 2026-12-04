import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppBackground } from '../components/app-background';
import { PremiumIcon } from '../components/premium-icon';
import { PlayPremiumSheet } from '../components/play-premium-sheet';
import { CenterState } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { annualSavings, defaultPremiumPlan, formatLimit, formatSom, type PremiumEntitlement, type PremiumPlans } from '../lib/premium';
import type { ThemeColors } from '../lib/theme';
import { useThemeWithPremium as useTheme, themeColor } from '../lib/premium-theme';

type Feature = { title: string; detail: string; icon: keyof typeof Ionicons.glyphMap; free: number | null | boolean; premium: number | null | boolean };

export default function PremiumScreen() {
  const { colors, styles } = useTheme(createStyles);
  const insets = useSafeAreaInsets();
  const { refreshUser } = useAuth();
  const [plans, setPlans] = useState<PremiumPlans | null>(null);
  const [me, setMe] = useState<PremiumEntitlement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [usageOpen, setUsageOpen] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [nextPlans, nextMe] = await Promise.all([api<PremiumPlans>('/premium/plans', {}, false), api<PremiumEntitlement>('/premium/me')]);
      setPlans(nextPlans); setMe(nextMe);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Ma’lumot yuklanmadi.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function checkStatus() {
    const nextMe = await api<PremiumEntitlement>('/premium/me');
    setMe(nextMe);
    if (nextMe.isPremium) {
      setSheetOpen(false);
      void refreshUser().catch(() => {});
    }
    return nextMe.isPremium;
  }

  const free = plans?.tiers.FREE.limits;
  const premium = plans?.tiers.PREMIUM.limits;
  const features: Feature[] = free && premium ? [
    { title: 'O‘rganish o‘yinlari', detail: 'Flashcard, test, juftlik, yozish, aralash', icon: 'game-controller-outline', free: true, premium: true },
    { title: 'Blok jumboq', detail: 'Bloklardan so‘z yig‘ish o‘yini', icon: 'grid-outline', free: false, premium: true },
    { title: 'AI bilan suhbat', detail: 'Sensei AI, kuniga', icon: 'chatbubbles-outline', free: false, premium: premium.dailyAiMessages },
    { title: 'AI ovozli javob', detail: 'Sensei ovozida, kuniga', icon: 'volume-medium-outline', free: false, premium: premium.dailyTts },
    { title: 'Shaxsiy mavzular', detail: 'O‘z lug‘atingizni yarating', icon: 'albums-outline', free: free.maxTopics, premium: premium.maxTopics },
    { title: 'Kartochkalar', detail: 'Har bir mavzudagi so‘zlar', icon: 'layers-outline', free: free.maxWordsPerTopic, premium: premium.maxWordsPerTopic },
    { title: 'Saqlangan so‘zlar', detail: 'Shaxsiy so‘zlar to‘plami', icon: 'bookmark-outline', free: free.maxSavedWords, premium: premium.maxSavedWords },
    { title: 'Rasmli kartochkalar', detail: 'So‘zlarni rasmlar bilan yodlang', icon: 'image-outline', free: false, premium: true },
    { title: 'Profil dizayni', detail: 'Avatar va profil foniga rasm qo‘ying', icon: 'color-palette-outline', free: false, premium: true },
    { title: 'Mavzularni ulashish', detail: 'Lug‘atingizni boshqalarga oching', icon: 'share-social-outline', free: free.canShare, premium: premium.canShare },
    { title: 'JLPT sinovlari', detail: 'Rasmiy uslubdagi imtihonlar', icon: 'school-outline', free: false, premium: true },
  ] : [];
  const preferred = plans ? Platform.OS !== 'web' ? 'monthly' : defaultPremiumPlan(plans.prices) : undefined;
  const savings = plans && Platform.OS === 'web' ? annualSavings(plans.prices) : 0;
  const offerPrice = preferred && plans ? plans.prices[preferred] / (preferred === 'yearly' ? 12 : 1) : 0;
  const goBack = () => router.canGoBack() ? router.back() : router.replace('/');

  return <SafeAreaView edges={['top']} style={styles.root} testID="premium-screen">
    <AppBackground premium />
    <View style={styles.page}>
      <View style={styles.topbar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Premium sahifasini yopish" onPress={goBack} style={styles.close}><Ionicons name="close" size={23} color={colors.text} /></Pressable>
        <Text style={styles.brand}>KITSUGO <Text style={styles.brandAccent}>PREMIUM</Text></Text>
        <View style={styles.topSpacer} />
      </View>
      {loading ? <CenterState title="Tariflar yuklanmoqda" busy /> : error ? <CenterState title="Ulanish xatosi" detail={error} action="Qayta urinish" onAction={() => void load()} /> : me && plans ? <>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <View style={styles.hero}>
            <LinearGradient colors={[themeColor(colors, '#5C4028'), themeColor(colors, '#30241D')]} style={styles.starHalo}><PremiumIcon size={55} color={themeColor(colors, "#FFD17A")} /></LinearGradient>
            <Text style={styles.eyebrow}>{me.isPremium ? 'PREMIUM HISOBINGIZ' : 'O‘RGANISHGA KO‘PROQ ERKINLIK'}</Text>
            <Text style={styles.title}>{me.isPremium ? 'Premium siz bilan.' : 'Yapon tilini\nbemalol o‘rganing.'}</Text>
            <Text style={styles.subtitle}>{me.isPremium ? me.premiumUntil ? `Obunangiz ${new Date(me.premiumUntil).toLocaleDateString('uz-UZ')} gacha faol.` : 'Umrbod Premium imkoniyatlari siz uchun ochiq.' : 'Ko‘proq mashq, rasmli kartochkalar\nva bilimlaringiz uchun yangi imkoniyatlar.'}</Text>
          </View>
          <View style={styles.comparison} testID="premium-comparison">
            <View style={styles.tableHeader}>
              <Text style={styles.tableLabel}>Sizga mos imkoniyatlar</Text>
              <View style={styles.valueColumn}><Text style={styles.freeHeading}>Bepul</Text></View>
              <View style={[styles.valueColumn, styles.premiumColumn]}><Text style={styles.premiumHeading}>Premium</Text></View>
            </View>
            {features.map(feature => <View key={feature.title} style={styles.featureRow}>
              <View style={styles.featureLabel}><Ionicons name={feature.icon} size={23} color={themeColor(colors, "#C7B7A5")} /><View style={styles.featureCopy}><Text style={styles.featureTitle}>{feature.title}</Text><Text style={styles.featureDetail}>{feature.detail}</Text></View></View>
              <FeatureValue value={feature.free} />
              <FeatureValue value={feature.premium} premium />
            </View>)}
          </View>
          <View style={styles.srsNote}><Ionicons name="repeat-outline" size={16} color={colors.muted} /><Text style={styles.srsText}>O‘rganish o‘yinlari, takrorlash va talaffuz har ikki hisobda ham cheksiz.</Text></View>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: usageOpen }} onPress={() => setUsageOpen(!usageOpen)} style={styles.usageToggle}>
            <View style={styles.usageHeading}><Ionicons name="stats-chart-outline" size={17} color={colors.secondary} /><Text style={styles.usageTitle}>Hisobimdan foydalanish</Text></View><Ionicons name={usageOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
          </Pressable>
          {usageOpen ? <View style={styles.usageCard}>
            <UsageRow title="Bugungi AI xabarlari" value={`${me.usage.aiMessagesToday} / ${formatLimit(me.limits.dailyAiMessages)}`} />
            <UsageRow title="Bugungi AI ovozli javob" value={`${me.usage.ttsToday} / ${formatLimit(me.limits.dailyTts)}`} />
            <UsageRow title="Mavzular" value={`${me.usage.topics} / ${formatLimit(me.limits.maxTopics)}`} />
            <UsageRow title="Saqlangan so‘zlar" value={`${me.usage.savedWords} / ${formatLimit(me.limits.maxSavedWords)}`} />
          </View> : null}
        </ScrollView>
        <LinearGradient colors={[themeColor(colors, 'rgba(22,21,20,0.88)'), themeColor(colors, '#282019')]} style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {me.isPremium ? <><View style={styles.activeBadge}><PremiumIcon size={22} color={themeColor(colors, "#FFD17A")} /><Text style={styles.activeText}>Barcha Premium imkoniyatlar ochiq</Text><Ionicons name="checkmark-circle" size={20} color={colors.accent} /></View>{Platform.OS === 'android' ? <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('https://play.google.com/store/account/subscriptions?sku=edujp_premium&package=uz.edujp.app')} style={styles.continueButton}><Text style={styles.continueText}>Google Play obunasini boshqarish yoki bekor qilish</Text></Pressable> : Platform.OS === 'ios' ? <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('https://apps.apple.com/account/subscriptions')} style={styles.continueButton}><Text style={styles.continueText}>App Store obunasini boshqarish yoki bekor qilish</Text></Pressable> : null}</> : <Pressable accessibilityRole="button" accessibilityLabel="Premium tariflarini ko‘rish" onPress={() => setSheetOpen(true)} style={({ pressed }) => [styles.offerButton, pressed && styles.pressed]}>
            <LinearGradient colors={[colors.goldButtonStart, colors.goldButtonEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.offerGradient}>
              <View style={styles.offerCopy}><Text style={styles.offerTitle}>{preferred ? 'Premiumni boshlang' : 'Tariflarni ko‘rish'}</Text><Text style={styles.offerSubtitle}>{Platform.OS === 'android' ? 'Oylik va yillik tariflar Google Play’da' : Platform.OS === 'ios' ? 'Oylik va yillik tariflar App Store’da' : !preferred ? 'Tarif narxlari tez orada' : preferred === 'lifetime' ? `${formatSom(offerPrice)} so‘m · bir martalik` : `${preferred === 'yearly' ? '≈ ' : ''}${formatSom(offerPrice)} so‘m / oydan`}</Text></View>
              {savings > 0 ? <View style={styles.savingPill}><Text style={styles.savingText}>−{savings}%</Text></View> : <Ionicons name="arrow-forward" size={22} color={themeColor(colors, "#332416")} />}
            </LinearGradient>
          </Pressable>}
          <Pressable accessibilityRole="button" onPress={goBack} style={styles.continueButton}><Text style={styles.continueText}>{me.isPremium ? 'O‘rganishni davom ettirish' : 'Bepul davom ettirish'}<Text>  →</Text></Text></Pressable>
        </LinearGradient>
        <PlayPremiumSheet visible={sheetOpen} plans={plans} onClose={() => setSheetOpen(false)} onCheckStatus={checkStatus} />
      </> : null}
    </View>
  </SafeAreaView>;
}
function FeatureValue({ value, premium = false }: { value: Feature['free']; premium?: boolean }) {
  const { colors, styles } = useTheme(createStyles);
  return <View style={[styles.valueColumn, premium && styles.premiumCell]}>
    {typeof value === 'boolean' ? <Ionicons name={value ? 'checkmark-circle' : 'close-circle-outline'} size={22} color={value ? premium ? themeColor(colors, '#FFD17A') : colors.secondary : themeColor(colors, '#605B55')} accessibilityLabel={value ? 'Mavjud' : 'Mavjud emas'} /> : <Text style={[styles.value, premium && styles.premiumValue]}>{formatLimit(value)}</Text>}
  </View>;
}
function UsageRow({ title, value }: { title: string; value: string }) {
  const { styles } = useTheme(createStyles);
  return <View style={styles.usageRow}><Text style={styles.usageLabel}>{title}</Text><Text style={styles.usageValue}>{value}</Text></View>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background }, page: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 10 }, close: { width: 40, height: 40, borderRadius: 20, backgroundColor: themeColor(colors, 'rgba(42,39,37,0.7)'), borderColor: colors.border, borderWidth: 1, alignItems: 'center', justifyContent: 'center' }, brand: { color: colors.secondary, fontSize: 11, letterSpacing: 1.5, fontWeight: '800' }, brandAccent: { color: themeColor(colors, '#FFD17A') }, topSpacer: { width: 40 },
  content: { paddingHorizontal: 18, paddingBottom: 18 }, hero: { alignItems: 'center', paddingTop: 18, paddingBottom: 27 }, starHalo: { width: 86, height: 86, borderRadius: 43, borderColor: themeColor(colors, '#745334'), borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 22 }, eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.4, color: themeColor(colors, '#DEB879'), textAlign: 'center' }, title: { fontSize: 33, lineHeight: 39, fontWeight: '900', letterSpacing: -1.1, color: colors.text, textAlign: 'center', marginTop: 11 }, subtitle: { fontSize: 13, lineHeight: 20, textAlign: 'center', color: colors.secondary, marginTop: 12 },
  comparison: { borderTopWidth: 1, borderTopColor: themeColor(colors, 'rgba(112,91,67,0.35)') }, tableHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 56 }, tableLabel: { flex: 1, color: colors.muted, fontSize: 10, paddingRight: 6 }, valueColumn: { width: 62, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', paddingVertical: 8 }, premiumColumn: { backgroundColor: themeColor(colors, '#493622'), borderRadius: 10, paddingVertical: 8, alignSelf: 'center' }, freeHeading: { color: colors.secondary, fontSize: 11, fontWeight: '700' }, premiumHeading: { color: themeColor(colors, '#FFCF7D'), fontSize: 10, fontWeight: '800' },
  featureRow: { flexDirection: 'row', minHeight: 68, borderBottomWidth: 1, borderBottomColor: themeColor(colors, 'rgba(58,53,50,0.5)') }, featureLabel: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 6, paddingVertical: 10 }, featureCopy: { flex: 1, gap: 4 }, featureTitle: { color: colors.text, fontWeight: '700', fontSize: 12 }, featureDetail: { color: colors.muted, fontSize: 10, lineHeight: 14 }, value: { color: colors.secondary, fontSize: 11, textAlign: 'center', fontWeight: '600' }, premiumCell: { backgroundColor: 'rgba(242,169,0,0.07)' }, premiumValue: { color: themeColor(colors, '#FFD17A'), fontWeight: '800' },
  srsNote: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7, marginTop: 17 }, srsText: { flexShrink: 1, fontSize: 10, lineHeight: 16, color: colors.muted }, usageToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, marginTop: 12 }, usageHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 }, usageTitle: { fontSize: 12, color: colors.secondary }, usageCard: { backgroundColor: colors.surface, padding: 14, borderWidth: 1, borderColor: colors.border, borderRadius: 16 }, usageRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8 }, usageLabel: { color: colors.secondary, fontSize: 12, flex: 1 }, usageValue: { color: themeColor(colors, '#FFD17A'), fontSize: 12, fontWeight: '700' },
  footer: { paddingTop: 14, paddingHorizontal: 18, borderTopWidth: 1, borderTopColor: themeColor(colors, '#46372B') }, offerButton: { borderRadius: 22, overflow: 'hidden' }, pressed: { opacity: 0.85 }, offerGradient: { minHeight: 86, padding: 18, gap: 8, flexDirection: 'row', alignItems: 'center' }, offerCopy: { flex: 1, gap: 6 }, offerTitle: { color: colors.goldButtonText, fontWeight: '900', fontSize: 19, letterSpacing: -0.4 }, offerSubtitle: { color: colors.goldButtonSecondary, fontSize: 12, fontWeight: '500' }, savingPill: { borderRadius: 18, backgroundColor: 'rgba(60,40,15,0.11)', paddingHorizontal: 10, paddingVertical: 7 }, savingText: { color: colors.goldButtonText, fontWeight: '800', fontSize: 12 }, continueButton: { minHeight: 46, alignItems: 'center', justifyContent: 'center' }, continueText: { color: colors.secondary, fontSize: 12, fontWeight: '600' },
  activeBadge: { paddingVertical: 16, paddingHorizontal: 12, gap: 9, flexDirection: 'row', alignItems: 'center', backgroundColor: themeColor(colors, '#3B301F'), borderRadius: 16, borderWidth: 1, borderColor: themeColor(colors, '#68512C') }, activeText: { flex: 1, color: themeColor(colors, '#FFD17A'), fontSize: 12, fontWeight: '700' }, unavailable: { alignItems: 'center', gap: 5, paddingVertical: 8 }, unavailableTitle: { color: colors.text, fontWeight: '800', fontSize: 15 }, unavailableText: { color: colors.secondary, fontSize: 12, textAlign: 'center' }, refreshText: { color: themeColor(colors, '#FFD17A'), fontSize: 12, fontWeight: '700', paddingVertical: 8 },
});
