import { Alert } from 'react-native';
import { api } from './api';

/**
 * Blocking another learner (Apple guideline 1.2). A blocked learner's profile,
 * shared topics and books and leaderboard row are hidden from you; they are
 * not told. Unblock from Profil → Bloklanganlar.
 */
export const blockApi = {
  block: (username: string) => api<{ blocked: boolean }>(`/community/users/${encodeURIComponent(username)}/block`, { method: 'POST' }),
  unblock: (username: string) => api<{ blocked: boolean }>(`/community/users/${encodeURIComponent(username)}/block`, { method: 'DELETE' }),
  list: () => api<{ id: string; username: string; avatarUrl: string | null; blockedAt: string }[]>('/community/blocks'),
};

/** Asks first, then blocks; resolves true once the block is saved. */
export function confirmBlock(username: string): Promise<boolean> {
  return new Promise(resolve => {
    Alert.alert(
      `@${username}ni bloklaysizmi?`,
      'Uning profili, mavzulari va kitoblari sizga ko‘rinmaydi. Unga xabar berilmaydi. Profil → Bloklanganlar bo‘limidan istalgan payt blokdan chiqarasiz.',
      [
        { text: 'Bekor qilish', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Bloklash', style: 'destructive', onPress: () => {
          blockApi.block(username).then(() => resolve(true)).catch((cause: unknown) => {
            Alert.alert('Bloklab bo‘lmadi', cause instanceof Error ? cause.message : 'Qayta urinib ko‘ring.');
            resolve(false);
          });
        } },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
