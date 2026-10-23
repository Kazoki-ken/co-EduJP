import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';

type GoogleModule = typeof import('@react-native-google-signin/google-signin');
let googleModule: Promise<GoogleModule> | null = null;

async function configuredGoogle(): Promise<GoogleModule> {
  if (Platform.OS === 'web') throw new Error('Google orqali kirish uchun KitsuGO mobil ilovasidan yoki edujp.uz saytidan foydalaning.');
  if (isRunningInExpoGo()) throw new Error('Google orqali kirish Expo Go ichida ishlamaydi. KitsuGO ilovasining yangi APK yoki development buildini o‘rnating.');
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  if (!webClientId) throw new Error('Google orqali kirish sozlanmagan. Ilova yangilanishini o‘rnating.');
  if (Platform.OS === 'ios' && !iosClientId) throw new Error('Google orqali kirish iOS uchun hali sozlanmagan.');
  if (!googleModule) {
    googleModule = import('@react-native-google-signin/google-signin').then(module => {
      module.GoogleSignin.configure({ webClientId, ...(iosClientId ? { iosClientId } : {}), offlineAccess: false });
      return module;
    }).catch(() => {
      googleModule = null;
      throw new Error('Google orqali kirish uchun KitsuGO ilovasining yangi buildini o‘rnating.');
    });
  }
  return googleModule;
}

/** Only the Google ID token is sent to our backend; it verifies the signature and audience. */
export async function getGoogleIdToken(): Promise<string | null> {
  const module = await configuredGoogle();
  try {
    if (Platform.OS === 'android') await module.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const result = await module.GoogleSignin.signIn();
    if (!module.isSuccessResponse(result)) return null;
    if (!result.data.idToken) throw new Error('Google hisobini tasdiqlab bo‘lmadi. Qaytadan urinib ko‘ring.');
    return result.data.idToken;
  } catch (error) {
    if (module.isErrorWithCode(error)) {
      if (error.code === module.statusCodes.SIGN_IN_CANCELLED) return null;
      if (error.code === module.statusCodes.IN_PROGRESS) throw new Error('Google orqali kirish davom etmoqda.');
      if (error.code === module.statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw new Error('Google Play xizmatlarini yangilang va qaytadan urinib ko‘ring.');
      if (String(error.code) === '10' || error.code === 'DEVELOPER_ERROR') throw new Error('Google orqali kirish sozlamasi mos emas. KitsuGO ilovasini yangilang yoki yordam xizmatiga murojaat qiling.');
    }
    throw error;
  }
}

export async function clearGoogleSignIn(): Promise<void> {
  if (googleModule) await (await googleModule).GoogleSignin.signOut();
}
