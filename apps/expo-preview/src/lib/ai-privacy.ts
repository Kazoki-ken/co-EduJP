import * as SecureStore from 'expo-secure-store';
import { Alert, Platform } from 'react-native';
const key = (id: string) => `edujp.ai-sharing.v1.${id}`;
export async function ensureAiSharingConsent(userId: string) {
  if (Platform.OS === 'web') return true;
  if (await SecureStore.getItemAsync(key(userId)) === 'accepted') return true;
  const accepted = await new Promise<boolean>(resolve => Alert.alert('Google AI bilan ovozli suhbat', 'Ovozingiz, nutq matni va suhbat konteksti javob yaratish uchun Google Gemini’ga yuboriladi. Javob odatda telefoningizda ovozga aylantiriladi; qurilma buni qo‘llamasa, javob matni Google yoki Microsoft ovoz xizmatiga yuboriladi. AI javoblari xato bo‘lishi mumkin. Ma’lumotlarni yuborishga ruxsat berasizmi?', [{ text: 'Bekor qilish', style: 'cancel', onPress: () => resolve(false) }, { text: 'Ruxsat beraman', onPress: () => resolve(true) }], { cancelable: true, onDismiss: () => resolve(false) }));
  if (accepted) await SecureStore.setItemAsync(key(userId), 'accepted');
  return accepted;
}
export async function revokeAiSharingConsent(userId: string) {
  if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(key(userId));
}
