import { Platform } from 'react-native';
import { api, jsonBody } from './api';
export type AppleProof = { identityToken: string; authorizationCode: string; nonce: string };
export async function getAppleProof(purpose: 'LOGIN' | 'LINK' | 'DELETE' = 'LOGIN'): Promise<AppleProof | null> {
  if (Platform.OS !== 'ios') throw new Error('Apple orqali kirish iPhone va iPad uchun mavjud.');
  const Apple = await import('expo-apple-authentication');
  if (!await Apple.isAvailableAsync()) throw new Error('Bu qurilmada Apple orqali kirish mavjud emas.');
  const { nonce } = await api<{ nonce: string }>(purpose === 'LOGIN' ? '/auth/apple/challenge' : '/auth/apple/account-challenge', jsonBody(purpose === 'LOGIN' ? {} : { purpose }), purpose !== 'LOGIN');
  try {
    const result = await Apple.signInAsync({ nonce, state: nonce, requestedScopes: [Apple.AppleAuthenticationScope.EMAIL] });
    if (result.state !== nonce || !result.identityToken || !result.authorizationCode) throw new Error('Apple hisobini tasdiqlab bo‘lmadi. Qayta urinib ko‘ring.');
    return { identityToken: result.identityToken, authorizationCode: result.authorizationCode, nonce };
  } catch (e) { if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return null; throw e; }
}
