import { createError } from '../middleware/error.middleware';
import { resolveApiKey } from './gemini';

/** Google TTS is independent of the conversation model and reads its exact text. */
export async function googleSpeech(text: string, model: string, voice: string, style: string) {
  const key = await resolveApiKey();
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(55000),
    body: JSON.stringify({
      model, input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style }] }] }],
      response_format: { type: 'audio' }, generation_config: { speech_config: [{ voice }] }, store: false,
    }),
  });
  if (!response.ok) throw createError('Google TTS ovoz yarata olmadi. Davom etishni bosib qayta urinib ko‘ring.', response.status === 429 ? 429 : 502);
  const data = await response.json() as { steps?: { type: string; content?: { type: string; data?: string; mime_type?: string }[] }[]; usage?: { total_input_tokens?: number; total_output_tokens?: number; total_tokens?: number }; error?: unknown };
  const part = data.steps?.filter(s => s.type === 'model_output').flatMap(s => s.content || []).filter(p => p.type === 'audio' && p.data).at(-1);
  if (!part?.data || part.data.length > 16 * 1024 * 1024) throw createError('Google TTS ovoz ma’lumotini qaytarmadi.', 502);
  const buffer = Buffer.from(part.data, 'base64');
  if (!buffer.length) throw createError('Google TTS bo‘sh ovoz qaytardi.', 502);
  const mimeType = part.mime_type?.split(';')[0];
  if (mimeType !== 'audio/wav' && mimeType !== 'audio/mpeg') throw createError('Google TTS ovoz formati mos emas.', 502);
  return { buffer, mimeType, inputTokens: data.usage?.total_input_tokens || 0, outputTokens: data.usage?.total_output_tokens || 0, totalTokens: data.usage?.total_tokens || 0 };
}
