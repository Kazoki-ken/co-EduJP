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
interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number; promptTokensDetails?: { modality?: string; tokenCount?: number }[] };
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

/**
 * The spoken reply as fields of the JSON answer. Normally one field, "reply".
 * In the mixed-language mode it is "japanese" then "uzbek": the schema makes
 * the model fill both, which a prompt alone did not (it answered Uzbek
 * learners in Uzbek only).
 */
export type ReplyFields = { name: string; hint?: string }[];
const SINGLE_REPLY: ReplyFields = [{ name: 'reply' }];

/**
 * Pulls the reply fields (in order) out of JSON while it is still arriving, so
 * the voice can start on the first sentence before the model has finished.
 * Fields after the first are joined with a space.
 */
export class ReplyStream {
  private buffer = ''; private at = -1; private field = 0; done = false;
  constructor(private readonly fields: string[] = ['reply']) {}
  push(chunk: string): string {
    this.buffer += chunk;
    let out = '';
    while (!this.done) {
      if (this.at < 0) {
        const start = new RegExp(`"${this.fields[this.field]}"\\s*:\\s*"`).exec(this.buffer);
        if (!start) break;
        this.at = start.index + start[0].length;
        if (this.field > 0) out += ' ';
      }
      const piece = this.read();
      out += piece.text;
      if (!piece.closed) break;
      this.at = -1; this.field++;
      if (this.field >= this.fields.length) this.done = true;
    }
    return out;
  }
  /** Decodes the current JSON string up to its closing quote, or as far as it has arrived. */
  private read(): { text: string; closed: boolean } {
    let out = '';
    while (this.at < this.buffer.length) {
      const char = this.buffer[this.at];
      if (char === '"') { this.at++; return { text: out, closed: true }; }
      if (char !== '\\') { out += char; this.at++; continue; }
      const next = this.buffer[this.at + 1];
      if (next === undefined) break; // the rest of the escape is still on its way
      if (next === 'u') {
        const hex = this.buffer.slice(this.at + 2, this.at + 6);
        if (hex.length < 4) break;
        out += String.fromCharCode(parseInt(hex, 16)); this.at += 6; continue;
      }
      out += ({ n: '\n', t: '\t', r: '\r', b: '\b', f: '\f' } as Record<string, string>)[next] ?? next; this.at += 2;
    }
    return { text: out, closed: false };
  }
}
async function streamRequest(key: string, model: string, body: unknown, onText: (text: string) => void, signal?: AbortSignal): Promise<GeminiResponse> {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
    method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(75000)]) : AbortSignal.timeout(75000),
  });
  if (!response.ok || !response.body) {
    throw createError(response.status === 429 ? 'Google AI limiti tugadi. Birozdan so‘ng qayta urinib ko‘ring.' : 'Google AI javob bera olmadi. Model va kalit sozlamalarini tekshiring.', response.status === 429 ? 429 : 502);
  }
  // Server-sent events: each "data:" line is one GenerateContentResponse chunk.
  const reader = response.body.getReader(); const decoder = new TextDecoder();
  let pending = '', finishReason: string | undefined, usageMetadata: GeminiResponse['usageMetadata'];
  const handle = (line: string) => {
    if (!line.startsWith('data:')) return;
    const chunk = JSON.parse(line.slice(5)) as GeminiResponse;
    const candidate = chunk.candidates?.[0];
    const text = candidate?.content?.parts?.filter(p => !p.thought).map(p => p.text || '').join('') || '';
    if (text) onText(text);
    if (candidate?.finishReason) finishReason = candidate.finishReason;
    if (chunk.usageMetadata) usageMetadata = chunk.usageMetadata;
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (value) pending += decoder.decode(value, { stream: true });
    const lines = pending.split(/\r?\n/); pending = lines.pop() ?? '';
    for (const line of lines) handle(line.trim());
    if (done) break;
  }
  if (pending.trim()) handle(pending.trim());
  return { candidates: [{ finishReason }], usageMetadata };
}
export async function generateReply(args: { key: string; model: string; prompt: string; contents: Content[]; maxTokens: number; remainingTokens?: number; signal?: AbortSignal; onReply?: (text: string) => void; fields?: ReplyFields }) {
  const { key, model, prompt, contents, signal, onReply } = args;
  const fields = args.fields?.length ? args.fields : SINGLE_REPLY;
  const systemInstruction = { parts: [{ text: prompt }] };
  let maxOutputTokens = args.maxTokens;
  if (args.remainingTokens !== undefined) {
    const count = await googleRequest(key, model, 'countTokens', { generateContentRequest: { model: `models/${model}`, systemInstruction, contents } }, signal);
    if (!Number.isFinite(count.totalTokens)) throw createError('AI tokenlarini hisoblab bo‘lmadi.', 502);
    maxOutputTokens = Math.min(maxOutputTokens, args.remainingTokens - count.totalTokens!);
    if (maxOutputTokens < 256) throw createError('Bu xabar uchun yetarli token qolmadi. Qisqaroq yoki yangi suhbat boshlang.', 429);
  }
  const names = fields.map(f => f.name);
  const body = {
    systemInstruction, contents,
    generationConfig: {
      temperature: 0.8, maxOutputTokens, responseMimeType: 'application/json',
      ...(model.startsWith('gemini-2.5-') ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      // The spoken fields come first, so the voice can start before the transcript.
      responseSchema: {
        type: 'OBJECT',
        properties: { ...Object.fromEntries(fields.map(f => [f.name, { type: 'STRING', ...(f.hint ? { description: f.hint } : {}) }])), transcript: { type: 'STRING' } },
        required: [...names, 'transcript'], propertyOrdering: [...names, 'transcript'],
      },
    },
  };
  let text = '';
  let data: GeminiResponse;
  if (onReply) {
    const reply = new ReplyStream(names);
    data = await streamRequest(key, model, body, chunk => { text += chunk; const fresh = reply.push(chunk); if (fresh) onReply(fresh); }, signal);
  } else {
    data = await googleRequest(key, model, 'generateContent', body, signal);
    text = data.candidates?.[0]?.content?.parts?.filter(p => !p.thought).map(p => p.text || '').join('') || '';
  }
  const candidate = data.candidates?.[0];
  if (candidate?.finishReason !== 'STOP') throw createError('AI javobi tugallanmadi yoki cheklangan. Qayta urinib ko‘ring.', 502);
  const schema = z.object({ transcript: z.string().max(4000), ...Object.fromEntries(names.map(n => [n, z.string().max(6000)])) });
  let value: z.infer<typeof schema>;
  try { value = schema.parse(JSON.parse(text)); } catch { throw createError('AI javobi o‘qilmadi. Qayta urinib ko‘ring.', 502); }
  const reply = names.map(n => String(value[n as keyof typeof value] ?? '').trim()).filter(Boolean).join(' ');
  if (!reply) throw createError('AI javobi o‘qilmadi. Qayta urinib ko‘ring.', 502);
  const usage = data.usageMetadata;
  if (!usage || !Number.isFinite(usage.totalTokenCount)) throw createError('AI foydalanish hisobi olinmadi.', 502);
  // The learner's recorded voice is billed at the audio rate, so it is counted apart.
  const audioInputTokens = (usage.promptTokensDetails || []).filter(d => d.modality === 'AUDIO').reduce((sum, d) => sum + (d.tokenCount || 0), 0);
  return { transcript: value.transcript, reply, inputTokens: usage.promptTokenCount || 0, audioInputTokens, outputTokens: usage.candidatesTokenCount || 0, totalTokens: usage.totalTokenCount! };
}
