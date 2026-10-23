import { z } from 'zod';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';

export async function resolveApiKey() {
  const row = await prisma.siteConfiguration.findUnique({ where: { key: 'gemini_api_key' } });
  const key = row?.value.trim() || process.env.GEMINI_API_KEY?.trim();
  if (!key) throw createError('AI sozlanmagan. Administrator Gemini API kalitini kiritsin.', 503);
  return key;
}
type Part = { text: string } | { inlineData: { mimeType: string; data: string } };
export type Content = { role: 'user' | 'model'; parts: Part[] };
const replySchema = z.object({ transcript: z.string().max(4000), reply: z.string().trim().min(1).max(6000) });
interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number };
  totalTokens?: number;
}
export async function googleRequest(key: string, model: string, action: string, body: unknown, signal?: AbortSignal): Promise<GeminiResponse> {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:${action}`, {
    method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(75000)]) : AbortSignal.timeout(75000),
  });
  if (!response.ok) {
    // Never expose Google's error (may include credentials/request details) to clients.
    throw createError(response.status === 429 ? 'Google AI limiti tugadi. Birozdan so‘ng qayta urinib ko‘ring.' : 'Google AI javob bera olmadi. Model va kalit sozlamalarini tekshiring.', response.status === 429 ? 429 : 502);
  }
  return await response.json() as GeminiResponse;
}
export async function generateReply(args: { key: string; model: string; prompt: string; contents: Content[]; maxTokens: number; remainingTokens?: number; signal?: AbortSignal }) {
  const { key, model, prompt, contents, signal } = args;
  const systemInstruction = { parts: [{ text: prompt }] };
  let maxOutputTokens = args.maxTokens;
  if (args.remainingTokens !== undefined) {
    const count = await googleRequest(key, model, 'countTokens', { generateContentRequest: { model: `models/${model}`, systemInstruction, contents } }, signal);
    if (!Number.isFinite(count.totalTokens)) throw createError('AI tokenlarini hisoblab bo‘lmadi.', 502);
    maxOutputTokens = Math.min(maxOutputTokens, args.remainingTokens - count.totalTokens!);
    if (maxOutputTokens < 256) throw createError('Bu xabar uchun yetarli token qolmadi. Qisqaroq yoki yangi suhbat boshlang.', 429);
  }
  const data = await googleRequest(key, model, 'generateContent', {
    systemInstruction, contents,
    generationConfig: {
      temperature: 0.8, maxOutputTokens, responseMimeType: 'application/json',
      ...(model.startsWith('gemini-2.5-') ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      responseSchema: { type: 'OBJECT', properties: { transcript: { type: 'STRING' }, reply: { type: 'STRING' } }, required: ['transcript', 'reply'] },
    },
  }, signal);
  const candidate = data.candidates?.[0];
  if (candidate?.finishReason !== 'STOP') throw createError('AI javobi tugallanmadi yoki cheklangan. Qayta urinib ko‘ring.', 502);
  const text = candidate.content?.parts?.filter(p => !p.thought).map(p => p.text || '').join('') || '';
  let value: z.infer<typeof replySchema>;
  try { value = replySchema.parse(JSON.parse(text)); } catch { throw createError('AI javobi o‘qilmadi. Qayta urinib ko‘ring.', 502); }
  const usage = data.usageMetadata;
  if (!usage || !Number.isFinite(usage.totalTokenCount)) throw createError('AI foydalanish hisobi olinmadi.', 502);
  return { ...value, inputTokens: usage.promptTokenCount || 0, outputTokens: usage.candidatesTokenCount || 0, totalTokens: usage.totalTokenCount! };
}
