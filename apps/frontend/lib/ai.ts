import api from './api';
export type { AiMe, AiPersona, AiSession, AiTurn } from '../../../packages/shared/src/types/ai';
export function aiError(error: unknown): string {
  return (error as { response?: { data?: { error?: string } } })?.response?.data?.error || (error instanceof Error ? error.message : 'AI bilan ulanishda xato. Qayta urinib ko‘ring.');
}
export const aiApi = {
  me: () => api.get('/ai/me').then(r => r.data),
  consent: (version: string, adult: boolean) => api.post('/ai/consent', { version, adult, accepted: true }).then(r => r.data),
  start: (personaId: string, adult: boolean) => api.post('/ai/sessions', { personaId, adult }).then(r => r.data),
  session: (id: string) => api.get(`/ai/sessions/${id}`).then(r => r.data),
  remove: (id: string) => api.delete(`/ai/sessions/${id}`),
  audio: (id: string, requestId: string, blob: Blob) => {
    const form = new FormData(); form.append('requestId', requestId); form.append('audio', blob, blob.type.includes('mp4') ? 'voice.m4a' : 'voice.webm');
    return api.post(`/ai/sessions/${id}/audio`, form, { timeout: 170000 }).then(r => r.data);
  },
  speech: (id: string) => api.get(`/ai/turns/${id}/speech`, { responseType: 'blob', timeout: 60000 }).then(r => r.data as Blob),
};
