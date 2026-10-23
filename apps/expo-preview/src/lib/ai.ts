import { Platform } from 'react-native';
import { api, jsonBody } from './api';
import type { AiMe, AiSession, AiTurn } from '../../../../packages/shared/src/types/ai';
export type { AiMe, AiPersona, AiSession, AiTurn } from '../../../../packages/shared/src/types/ai';
export const aiApi = {
  me: () => api<AiMe>('/ai/me'),
  consent: (version: string, adult: boolean) => api<AiMe>('/ai/consent', jsonBody({ version, adult, accepted: true })),
  start: (personaId: string, adult: boolean) => api<AiSession>('/ai/sessions', jsonBody({ personaId, adult })),
  session: (id: string) => api<AiSession>(`/ai/sessions/${id}`),
  remove: (id: string) => api(`/ai/sessions/${id}`, { method: 'DELETE' }),
  audio: async (id: string, requestId: string, uri: string) => {
    const form = new FormData(); form.append('requestId', requestId);
    if (Platform.OS === 'web') {
      const blob = await (await fetch(uri)).blob(); form.append('audio', blob, 'voice.webm');
    } else form.append('audio', { uri, name: 'voice.m4a', type: 'audio/mp4' } as unknown as Blob);
    return api<AiTurn>(`/ai/sessions/${id}/audio`, { method: 'POST', body: form, timeoutMs: 170000 });
  },
};
