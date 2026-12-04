import { api, apiBaseUrl, jsonBody } from './api';
import type { AiCompanions, AiSession } from '../../../../packages/shared/src/types/ai';
export type { AiCharacter, AiCompanions, AiTopic } from '../../../../packages/shared/src/types/ai';

export const companionsApi = {
  me: () => api<AiCompanions>('/ai/companions'),
  chooseCharacter: (characterId: string) => api<AiCompanions>('/ai/companions/character', { ...jsonBody({ characterId }), method: 'PUT' }),
  favorite: (topicId: string, favorite: boolean) => api<{ favorite: boolean }>(`/ai/companions/favorites/${encodeURIComponent(topicId)}`, { method: favorite ? 'PUT' : 'DELETE' }),
  start: (topicId: string) => api<AiSession>('/ai/companions/sessions', jsonBody({ topicId })),
};

/** Topic pictures are stored as /api/ai-media/… paths on the API host. */
export function topicImageUrl(url: string | null): string | null {
  if (!url) return null;
  return url.startsWith('http') ? url : `${apiBaseUrl().replace(/\/api$/, '')}${url}`;
}

/** Cards without a picture (or with a light one) still need a readable dark end. */
export function shade(hex: string, amount: number): string {
  const value = parseInt(hex.slice(1), 16);
  const channel = (shift: number) => Math.max(0, Math.min(255, Math.round(((value >> shift) & 255) * (1 - amount))));
  return `#${[16, 8, 0].map(s => channel(s).toString(16).padStart(2, '0')).join('')}`;
}

export const COMING_SOON = [
  { key: 'roleplay', title: 'Rolli o‘yin', detail: 'Restoran, aeroport, do‘kon: hayotiy vaziyatlarni AI bilan sinab ko‘ring.', icon: 'people-outline', colors: ['#6366F1', '#4338CA'] },
  { key: 'daily', title: 'Kunlik mavzu', detail: 'Har kuni yangi savol va qisqa suhbat.', icon: 'calendar-outline', colors: ['#F59E0B', '#B45309'] },
  { key: 'pronunciation', title: 'Talaffuz murabbiyi', detail: 'Gapiring — AI talaffuzingizni tinglab, maslahat beradi.', icon: 'mic-outline', colors: ['#10B981', '#047857'] },
] as const;
