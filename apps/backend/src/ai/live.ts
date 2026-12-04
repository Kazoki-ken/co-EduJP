import fs from 'fs';
import path from 'path';
import vm from 'vm';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { consumeChatQuota, consumeTtsQuota, getEntitlements } from '../services/entitlement.service';
import type { SessionVoice } from './companions';
import { getAiConfig, type AiConfig } from './config';
import { resolveApiKey } from './gemini';
import { getSession, sessionVoice, usageFor } from './service';
import { openSpeechStream, type SpeechStream } from './speech-stream';

/**
 * The «Live» engine: a Gemini Live session per call. The app streams the
 * learner's microphone (16 kHz PCM) while they speak; the model hears it as it
 * arrives and answers in its own voice the moment they tap send. Its 24 kHz
 * PCM is encoded to MP3 on the fly and goes out through the same gapless
 * stream as the «Oqimli» engine. Live voices are Gemini's (Kore, Puck…): the
 * admin's TTS service is not used here. Live models only answer in audio
 * (TEXT output is refused), so the transcripts come from Live's own
 * input/output transcription.
 */

// ─── MP3 encoding (lamejs, LGPL; vendored bundle, see vendor/) ───────────────

type Lame = { Mp3Encoder: new (channels: number, rate: number, kbps: number) => { encodeBuffer(pcm: Int16Array): Int8Array; flush(): Int8Array } };
let lame: Lame | null = null;
function lameLib(): Lame {
  if (lame) return lame;
  // dist/ai at run time, src/ai in tests: the bundle stays in src (tsc does not copy .js).
  const file = [path.join(__dirname, 'vendor', 'lame.min.js'), path.join(__dirname, '..', '..', 'src', 'ai', 'vendor', 'lame.min.js')].find(f => fs.existsSync(f));
  if (!file) throw createError('Live ovozi uchun MP3 kodlovchi topilmadi.', 500);
  const context: { lamejs?: Lame } = {};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(file, 'utf8'), context);
  if (!context.lamejs) throw createError('MP3 kodlovchi yuklanmadi.', 500);
  return (lame = context.lamejs);
}
export class Mp3Writer {
  private readonly encoder;
  constructor(rate = 24000) { this.encoder = new (lameLib().Mp3Encoder)(1, rate, 48); }
  write(pcm: Buffer): Buffer {
    const aligned = Buffer.alloc(pcm.length - (pcm.length % 2)); pcm.copy(aligned, 0, 0, aligned.length);
    return toBuffer(this.encoder.encodeBuffer(new Int16Array(aligned.buffer, aligned.byteOffset, aligned.length / 2)));
  }
  flush(): Buffer { return toBuffer(this.encoder.flush()); }
}
const toBuffer = (bytes: Int8Array) => Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length);

// ─── Gemini Live session ─────────────────────────────────────────────────────

type Socket = { readyState: number; binaryType: string; send(data: string): void; close(): void; onopen: (() => void) | null; onmessage: ((event: { data: unknown }) => void) | null; onclose: ((event: { code: number; reason: string }) => void) | null; onerror: (() => void) | null };
const SocketClass = (globalThis as unknown as { WebSocket: new (url: string) => Socket }).WebSocket;
type Usage = { promptTokenCount?: number; responseTokenCount?: number; totalTokenCount?: number; thoughtsTokenCount?: number; promptTokensDetails?: { modality?: string; tokenCount?: number }[]; responseTokensDetails?: { modality?: string; tokenCount?: number }[] };
type Turn = { requestId: string; turnId: string; stream: SpeechStream; ticket: string; mp3: Mp3Writer; input: string; output: string; usage: Usage | null; audio: boolean };
type Call = { userId: string; sessionId: string; config: AiConfig; voice: SessionVoice; socket: Socket; ready: Promise<void>; turn: Turn | null; closed: boolean; idle?: ReturnType<typeof setTimeout> };
const calls = new Map<string, Call>();
const IDLE_MS = 3 * 60000;

const GREETING = 'The learner has just opened the voice call and has not spoken yet. Greet them in character and open the conversation with one short question.';
/** The text prompt minus its JSON/transcript rules, plus what a live voice call needs. */
export function livePrompt(prompt: string) {
  return `${prompt.replace(/\nFor audio:[\s\S]*$/, '').trim()}
This is a real-time voice call: answer at once, briefly and naturally, as speech. If you could not understand the learner, ask them to repeat; never invent what they said.`;
}

function touch(call: Call) {
  if (call.idle) clearTimeout(call.idle);
  call.idle = setTimeout(() => closeLive(call.sessionId), IDLE_MS);
}
export function closeLive(sessionId: string) {
  const call = calls.get(sessionId);
  if (!call) return;
  calls.delete(sessionId); call.closed = true;
  if (call.idle) clearTimeout(call.idle);
  call.turn?.stream.fail(createError('Suhbat yopildi.', 410));
  try { call.socket.close(); } catch { /* already closed */ }
}

/**
 * Errors of a Live call that could not open (Google refused, limited or did
 * not answer). The greeting then falls back to the stream engine.
 */
const UNAVAILABLE = Symbol('live-unavailable');
function unavailable(message: string, statusCode: number) { return Object.assign(createError(message, statusCode), { [UNAVAILABLE]: true }); }
export const isLiveUnavailable = (error: unknown): error is Error => error instanceof Error && UNAVAILABLE in error;
/** Google's close code and reason, as the admin should read it. */
export function closeError(code: number, reason: string) {
  const why = reason.replace(/\s+/g, ' ').trim().slice(0, 160);
  if (/quota|rate|limit|exceed|billing|resource/i.test(why) || code === 1013) return unavailable(`Google Live limiti tugadi${why ? ` (${why})` : ''}.`, 429);
  if (code === 1007 || code === 1008) return unavailable(`Live modeli sozlamani qabul qilmadi${why ? `: ${why}` : ''}. Administrator Live modelini tekshirsin.`, 502);
  return unavailable(`Live aloqasi uzildi (${code}${why ? ` ${why}` : ''}).`, 502);
}
/** A WebSocket frame as text: Google sends JSON in text or binary frames. */
export function frameText(data: unknown): string | null {
  if (typeof data === 'string') return data;
  if (data instanceof ArrayBuffer) return Buffer.from(data).toString('utf8');
  if (ArrayBuffer.isView(data)) return Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('utf8');
  return null;
}
/** Google normally confirms the setup in under half a second. */
const SETUP_MS = 8000;
const opening = new Map<string, Promise<Call>>();

async function openCall(userId: string, sessionId: string): Promise<Call> {
  const existing = calls.get(sessionId);
  if (existing && !existing.closed && existing.userId === userId) { touch(existing); await existing.ready; return existing; }
  // Two requests at once (the app retrying) share one connection.
  const pending = opening.get(sessionId);
  if (pending) return pending;
  const work = connect(userId, sessionId).finally(() => opening.delete(sessionId));
  opening.set(sessionId, work);
  return work;
}
async function connect(userId: string, sessionId: string): Promise<Call> {
  const config = await getAiConfig();
  const session = await getSession(userId, sessionId);
  const voice = await sessionVoice(userId, config, session);
  const key = await resolveApiKey();
  const socket = new SocketClass(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(key)}`);
  // Google sends its JSON as binary frames; Node's default (Blob) cannot be read
  // synchronously, and the setup confirmation was never seen.
  socket.binaryType = 'arraybuffer';
  let resolveReady!: () => void, rejectReady!: (e: unknown) => void;
  const call: Call = { userId, sessionId, config, voice, socket, ready: new Promise((res, rej) => { resolveReady = res; rejectReady = rej; }), turn: null, closed: false };
  call.ready.catch(() => {});
  calls.set(sessionId, call);
  touch(call);
  socket.onopen = () => socket.send(JSON.stringify({ setup: {
    model: `models/${config.liveModel}`,
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice.ttsVoice } } } },
    systemInstruction: { parts: [{ text: livePrompt(voice.prompt) }] },
    // Push-to-talk: the app marks where the learner starts and stops.
    realtimeInputConfig: { automaticActivityDetection: { disabled: true } },
    inputAudioTranscription: {}, outputAudioTranscription: {},
  } }));
  socket.onmessage = event => {
    let message: { setupComplete?: unknown; serverContent?: { modelTurn?: { parts?: { inlineData?: { data: string; mimeType?: string } }[] }; inputTranscription?: { text?: string }; outputTranscription?: { text?: string }; turnComplete?: boolean; interrupted?: boolean }; usageMetadata?: Usage; goAway?: unknown };
    const text = frameText(event.data);
    if (text === null) { console.warn(`[Live] ${sessionId}: o‘qib bo‘lmaydigan xabar keldi`); return; }
    try { message = JSON.parse(text); } catch { return; }
    if (message.setupComplete) { resolveReady(); return; }
    const turn = call.turn;
    if (message.usageMetadata && turn) turn.usage = message.usageMetadata;
    const content = message.serverContent;
    if (!content || !turn) return;
    if (content.inputTranscription?.text) turn.input += content.inputTranscription.text;
    if (content.outputTranscription?.text) turn.output += content.outputTranscription.text;
    for (const part of content.modelTurn?.parts ?? []) {
      if (part.inlineData?.data) turn.stream.push(turn.mp3.write(Buffer.from(part.inlineData.data, 'base64')));
    }
    if (content.turnComplete || content.interrupted) void finishTurn(call, turn);
  };
  socket.onclose = event => {
    call.closed = true; if (calls.get(sessionId) === call) calls.delete(sessionId);
    if (call.idle) clearTimeout(call.idle);
    console.warn(`[Live] ${sessionId} yopildi: ${event.code} ${event.reason || ''}`.trim());
    rejectReady(closeError(event.code, event.reason || ''));
    call.turn?.stream.fail(createError('Live aloqasi uzildi. Davom etishni bosing.', 502));
  };
  socket.onerror = () => { /* onclose follows */ };
  const timer = setTimeout(() => {
    console.warn(`[Live] ${sessionId}: Google ${SETUP_MS / 1000} soniyada javob bermadi`);
    rejectReady(unavailable('Google Live javob bermadi.', 504));
    closeLive(sessionId);
  }, SETUP_MS);
  try { await call.ready; } finally { clearTimeout(timer); }
  // A call reopened mid-conversation gets the history back (no reply is asked for).
  // Empty texts are left out: Google closes the call over an empty part.
  const history = session.turns.slice(-10).flatMap(t => [
    { role: 'user', parts: [{ text: t.input || '[Unintelligible audio]' }] },
    ...(t.reply ? [{ role: 'model', parts: [{ text: t.reply }] }] : []),
  ]);
  if (history.length) socket.send(JSON.stringify({ clientContent: { turns: history, turnComplete: false } }));
  return call;
}

/** Saves a finished turn: transcripts, Live's token usage and its cost. */
async function finishTurn(call: Call, turn: Turn) {
  if (call.turn !== turn) return;
  call.turn = null;
  turn.stream.push(turn.mp3.flush());
  turn.stream.end();
  const usage = turn.usage ?? {};
  const sum = (details: Usage['promptTokensDetails'], modality: string) => (details || []).filter(d => d.modality === modality).reduce((n, d) => n + (d.tokenCount || 0), 0);
  const audioIn = sum(usage.promptTokensDetails, 'AUDIO'), textIn = (usage.promptTokenCount || 0) - audioIn;
  const audioOut = sum(usage.responseTokensDetails, 'AUDIO'), textOut = (usage.responseTokenCount || 0) - audioOut + (usage.thoughtsTokenCount || 0);
  const c = call.config;
  const cost = (textIn * c.livePriceTextIn + audioIn * c.livePriceAudioIn + textOut * c.livePriceTextOut + audioOut * c.livePriceAudioOut) / 1e6;
  const reply = turn.output.replace(/\s+/g, ' ').trim();
  try {
    await prisma.$transaction(async tx => {
      await consumeChatQuota(call.userId, -300, tx);
      await tx.aiTurn.update({ where: { id: turn.turnId }, data: {
        status: reply ? 'DONE' : 'FAILED', input: turn.audio ? turn.input.trim() : '', reply,
        inputTokens: usage.promptTokenCount || 0, outputTokens: (usage.responseTokenCount || 0) + (usage.thoughtsTokenCount || 0), totalTokens: usage.totalTokenCount || 0, cost,
      } });
    });
    if (reply) await consumeTtsQuota(call.userId, -300);
  } catch { /* the call goes on; usage is best effort here */ }
}

/** Plan, daily and token limits, checked before a turn starts (as the other engines do). */
async function checkLimits(userId: string, config: AiConfig, startedAt: Date) {
  if (config.sessionMinutes && Date.now() - startedAt.getTime() >= config.sessionMinutes * 60000) throw createError('Suhbat vaqti tugadi. Yangi suhbat boshlang.', 410);
  const [profile, usage, entitlements] = await Promise.all([prisma.aiProfile.findUnique({ where: { userId } }), usageFor(userId, config), getEntitlements(userId, -300)]);
  if (entitlements.limits.dailyAiMessages !== null && entitlements.usage.aiMessagesToday >= entitlements.limits.dailyAiMessages) throw createError(`Bugungi AI suhbat limiti tugadi (${entitlements.limits.dailyAiMessages} ta javob). Ertaga yangilanadi.`, 402);
  if (entitlements.limits.dailyTts !== null && entitlements.usage.ttsToday >= entitlements.limits.dailyTts) throw createError('Bugungi ovoz yaratish limiti tugadi.', 402);
  if (config.dailyReplies && usage.repliesToday >= config.dailyReplies) throw createError('Bugungi AI javoblar limiti tugadi. Ertaga davom eting.', 429);
  const limit = config.tokenLimitsEnabled ? profile?.tokenLimit ?? config.defaultTokens : 0;
  if (limit && usage.tokensUsed >= limit) throw createError('Token limitingiz tugadi. Administratorga murojaat qiling.', 429);
}

async function beginTurn(userId: string, sessionId: string, requestId: string, audio: boolean) {
  const call = await openCall(userId, sessionId);
  if (call.turn) throw createError('Oldingi javob hali tugamadi.', 409);
  const session = await prisma.aiSession.findFirstOrThrow({ where: { id: sessionId, userId, deletedAt: null } });
  await checkLimits(userId, call.config, session.startedAt);
  const row = await prisma.aiTurn.upsert({ where: { sessionId_requestId: { sessionId, requestId } }, create: { sessionId, requestId, audio }, update: { status: 'PENDING', createdAt: new Date(), audio } });
  const { ticket, stream } = openSpeechStream(userId);
  const turn: Turn = { requestId, turnId: row.id, stream, ticket, mp3: new Mp3Writer(), input: '', output: '', usage: null, audio };
  call.turn = turn;
  return { call, turn };
}
const answer = (turn: Turn) => ({ id: turn.turnId, requestId: turn.requestId, speechParts: 1, live: true, stream: { ticket: turn.ticket } });

/** The call opens with the AI's greeting. A greeting already given (a resumed call) is not repeated. */
export async function liveGreet(userId: string, sessionId: string) {
  const done = await prisma.aiTurn.findFirst({ where: { sessionId, requestId: 'greeting', status: 'DONE', session: { userId } } });
  if (done) { await openCall(userId, sessionId); return { id: done.id, requestId: 'greeting', speechParts: 0, live: true }; }
  const { call, turn } = await beginTurn(userId, sessionId, 'greeting', false);
  call.socket.send(JSON.stringify({ clientContent: { turns: [{ role: 'user', parts: [{ text: GREETING }] }], turnComplete: true } }));
  return answer(turn);
}
/** The learner pressed the talk button. */
export async function liveStart(userId: string, sessionId: string, requestId: string) {
  const { call, turn } = await beginTurn(userId, sessionId, requestId, true);
  call.socket.send(JSON.stringify({ realtimeInput: { activityStart: {} } }));
  return answer(turn);
}
/** A piece of the learner's speech, as it is recorded. */
export function liveAudio(userId: string, sessionId: string, requestId: string, pcm: string, rate: number) {
  const call = calls.get(sessionId);
  if (!call || call.userId !== userId || call.closed) throw createError('Live aloqasi uzildi. Davom etishni bosing.', 410);
  if (call.turn?.requestId !== requestId) return;
  touch(call);
  call.socket.send(JSON.stringify({ realtimeInput: { audio: { data: pcm, mimeType: `audio/pcm;rate=${rate}` } } }));
}
/** The learner pressed send: the model answers now. */
export function liveEnd(userId: string, sessionId: string, requestId: string) {
  const call = calls.get(sessionId);
  if (!call || call.userId !== userId || call.closed) throw createError('Live aloqasi uzildi. Davom etishni bosing.', 410);
  const turn = call.turn;
  if (!turn || turn.requestId !== requestId) throw createError('Bu gap topilmadi. Yana bir marta gapiring.', 409);
  call.socket.send(JSON.stringify({ realtimeInput: { activityEnd: {} } }));
  return answer(turn);
}
export function liveClose(userId: string, sessionId: string) {
  const call = calls.get(sessionId);
  if (call && call.userId === userId) closeLive(sessionId);
}
