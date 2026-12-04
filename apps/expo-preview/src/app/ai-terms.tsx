import { useEffect, useState } from 'react';
import { Linking, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader } from '../components/back-header';
import { AppBackground } from '../components/app-background';
import { aiApi } from '../lib/ai';
import { FEATURES } from '../lib/features';
import { useTheme } from '../lib/theme';

/**
 * The app's own AI terms while 18+ is closed here (1.0.3): the server text is
 * mostly about the 18+ mode, which only the website offers.
 */
const APP_TERMS = `1. AI inson emas
Sensei — yapon tilida gapirishni mashq qilish uchun sun’iy intellekt. Javoblari avtomatik yaratiladi va xato bo‘lishi mumkin; ularni yagona ma’lumot manbai deb hisoblamang.

2. Odobli suhbat
Ayrim xarakterlar (masalan, Jahldor Sensei) xatolaringiz ustidan yengil, do‘stona hazil qiladi, lekin qo‘pol so‘kinish ishlatmaydi. Jinsiy mazmun, tahdid, nafrat va shaxsning tashqi ko‘rinishi, oilasi, dini, millati yoki boshqa shaxsiy belgilarini kamsitish ruxsat etilmaydi. Nomaqbul javobni suhbat oynasidan shikoyat qilishingiz mumkin.

3. Nazorat sizda
Istalgan payt mikrofonni o‘chirishingiz, suhbatni tugatishingiz yoki boshqa xarakter tanlashingiz mumkin. Ma’lumot yuborishga bergan ruxsatni AI bo‘limida bekor qilasiz.

4. Ovoz va ma’lumotlar
Suhbat boshlanganda mikrofon tinglaydi. Gapirishni to‘xtatganingizda yozuv Google Gemini’ga yuboriladi. Javob odatda telefoningizning o‘zida ovozga aylantiriladi; qurilma buni qo‘llamasa, javob matni Google yoki Microsoft ovoz xizmatiga yuboriladi. Xom ovozingiz serverimizda saqlanmaydi. Transkripsiya, AI javoblari va foydalanish hisobi hisobingizga bog‘lanadi. Parol, karta va boshqa maxfiy ma’lumotlarni aytmang.

5. Kunlik limit
AI suhbat bepul, lekin kuniga ma’lum miqdordagi javob bilan cheklangan. Limit tugasa, ertasi kuni yangilanadi.`;

export default function AiTermsScreen() {
  const { colors } = useTheme();
  const [terms, setTerms] = useState(FEATURES.adultAi ? 'Yuklanmoqda…' : APP_TERMS);
  useEffect(() => { if (FEATURES.adultAi) aiApi.me().then(me => setTerms(me.terms)).catch(error => setTerms(error.message)); }, []);
  return <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}><AppBackground /><BackHeader title={FEATURES.adultAi ? "AI va 18+ shartlar" : "AI shartlari"} /><ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 50 }}><Text style={{ color: colors.primary, fontSize: 10, letterSpacing: 2, marginBottom: 14 }}>KITSUGO · SENSEI</Text><Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', marginBottom: 16 }}>Ovozli AI va ma’lumotlaringiz</Text><Text style={{ color: colors.secondary, lineHeight: 25, fontSize: 14 }}>Suhbatni tushunish uchun ovozingiz, nutq matni va suhbat konteksti Google Gemini’ga yuboriladi. KitsuGO xom ovozni doimiy fayl sifatida saqlamaydi; nutq matni va javoblar suhbat konteksti uchun saqlanadi. Birinchi suhbatdan oldin alohida ruxsat so‘raladi. Ruxsatni AI bo‘limida bekor qilishingiz mumkin. AI javoblari xato bo‘lishi mumkin.</Text><Text accessibilityRole="link" onPress={() => void Linking.openURL('https://edujp.uz/privacy.html')} style={{ color: colors.primary, marginVertical: 20, textDecorationLine: 'underline' }}>Maxfiylik siyosatini o‘qish</Text><Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', marginBottom: 20 }}>{FEATURES.adultAi ? '18+ hazil rejimi shartlari' : 'AI suhbat shartlari'}</Text><Text style={{ color: colors.secondary, lineHeight: 25, fontSize: 14 }}>{terms}</Text></ScrollView></SafeAreaView>;
}
