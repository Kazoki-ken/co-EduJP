import { useEffect, useState } from 'react';
import { Linking, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader } from '../components/back-header';
import { AppBackground } from '../components/app-background';
import { aiApi } from '../lib/ai';
import { useTheme } from '../lib/theme';
export default function AiTermsScreen() {
  const { colors } = useTheme();
  const [terms, setTerms] = useState('Yuklanmoqda…');
  useEffect(() => { aiApi.me().then(me => setTerms(me.terms)).catch(error => setTerms(error.message)); }, []);
  return <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}><AppBackground /><BackHeader title="AI va 18+ shartlar" /><ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 50 }}><Text style={{ color: colors.primary, fontSize: 10, letterSpacing: 2, marginBottom: 14 }}>KITSUGO · SENSEI</Text><Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', marginBottom: 16 }}>Ovozli AI va ma’lumotlaringiz</Text><Text style={{ color: colors.secondary, lineHeight: 25, fontSize: 14 }}>Suhbatni tushunish uchun ovozingiz, nutq matni va suhbat konteksti Google Gemini’ga yuboriladi. Javob matni Google orqali ovozga aylantiriladi. KitsuGO xom ovozni doimiy fayl sifatida saqlamaydi; nutq matni va javoblar suhbat konteksti uchun saqlanadi. Birinchi suhbatdan oldin alohida ruxsat so‘raladi. Ruxsatni AI bo‘limida bekor qilishingiz mumkin. AI javoblari xato bo‘lishi mumkin.</Text><Text accessibilityRole="link" onPress={() => void Linking.openURL('https://edujp.uz/privacy.html')} style={{ color: colors.primary, marginVertical: 20, textDecorationLine: 'underline' }}>Maxfiylik siyosatini o‘qish</Text><Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', marginBottom: 20 }}>18+ hazil rejimi shartlari</Text><Text style={{ color: colors.secondary, lineHeight: 25, fontSize: 14 }}>{terms}</Text></ScrollView></SafeAreaView>;
}
