import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { api, jsonBody } from './api';
import { supertonicReady } from './supertonic/speak';
import type { AiMe, AiSession, AiTurn } from '../../../../packages/shared/src/types/ai';
export type { AiMe, AiPersona, AiSession, AiTurn } from '../../../../packages/shared/src/types/ai';
/** A reply in a voice call: its voice comes in parts, or as one stream (by ticket). */
export type CallTurn = AiTurn & { speechParts?: number; stream?: { ticket: string }; live?: boolean; device?: DeviceSpeech; supertonic?: SupertonicSpeech };
/** «Supertonic»: the app makes the voice itself (see supertonic/speak.ts). The text keeps its expression tags. */
export type SupertonicSpeech = { text: string; voice: number; speed: number; steps: number; uzbek: 'turkish' | 'katakana' | 'latin'; uzbekTags: string[] };
/** «Telefon ovozi»: the phone reads the reply itself (see device-speech.ts). */
export type DeviceSpeech = { text: string; female: boolean; rate: number; uzVoice: 'auto' | 'turkish' };
export type DeviceVoiceReport = { platform: 'ios' | 'android' | 'web'; os: string; model?: string; voices: { identifier: string; name: string; language: string; quality: string }[] };
// x-speech-live: this app can also run a Live call (microphone streamed while speaking).
// x-speech-device: it can read a reply with the phone's own voices.
// x-speech-supertonic: its Supertonic model is downloaded, so it can voice the reply itself.
const speechHeaders = (): Record<string, string> => ({
  'x-speech-parts': '1', 'x-speech-stream': '1', 'x-speech-live': '1', 'x-speech-device': '1',
  ...(supertonicReady() ? { 'x-speech-supertonic': '1' } : {}),
});
export const aiApi = {
  me: () => api<AiMe>('/ai/me'),
  consent: (version: string, adult: boolean) => api<AiMe>('/ai/consent', jsonBody({ version, adult, accepted: true })),
  start: (personaId: string, adult: boolean) => api<AiSession>('/ai/sessions', jsonBody({ personaId, adult })),
  session: (id: string) => api<AiSession>(`/ai/sessions/${id}`),
  // x-speech-parts: this app plays replies sentence by sentence; x-speech-stream:
  // it can also play one growing stream (useSenseiCall), if the admin turned that on.
  greet: (id: string) => api<CallTurn>(`/ai/sessions/${id}/greeting`, { method: 'POST', timeoutMs: 170000, headers: speechHeaders() }),
  remove: (id: string) => api(`/ai/sessions/${id}`, { method: 'DELETE' }),
  audio: async (id: string, requestId: string, uri: string) => {
    const options = { timeoutMs: 170000, headers: speechHeaders() };
    if (Platform.OS === 'web') {
      const form = new FormData(); form.append('requestId', requestId);
      const blob = await (await fetch(uri)).blob(); form.append('audio', blob, 'voice.webm');
      return api<CallTurn>(`/ai/sessions/${id}/audio`, { method: 'POST', body: form, ...options });
    }
    // The phone sends the recording as base64 JSON: React Native's multipart
    // file upload never reached the server from iOS.
    const audio = await new File(uri).base64();
    return api<CallTurn>(`/ai/sessions/${id}/audio`, { ...jsonBody({ requestId, audio }), ...options });
  },
  // Live engine: start a turn, stream the microphone in pieces, then ask for the answer.
  liveStart: (id: string, requestId: string) => api<CallTurn>(`/ai/sessions/${id}/live/start`, jsonBody({ requestId })),
  liveAudio: (id: string, requestId: string, audio: string, rate: number) => api<{ ok: boolean }>(`/ai/sessions/${id}/live/audio`, jsonBody({ requestId, audio, rate })),
  liveEnd: (id: string, requestId: string) => api<CallTurn>(`/ai/sessions/${id}/live/end`, jsonBody({ requestId })),
  liveClose: (id: string) => api(`/ai/sessions/${id}/live`, { method: 'DELETE' }),
  deviceVoices: (report: DeviceVoiceReport) => api<{ ok: boolean }>('/ai/device-voices', jsonBody(report)),
};
