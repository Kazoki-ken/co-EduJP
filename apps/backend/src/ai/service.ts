import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { consumeChatQuota, consumeTtsQuota, getEntitlements } from '../services/entitlement.service';
import { requirePremiumAi } from './access';
import { topicVoice, type SessionVoice } from './companions';
import { female, speak, voiceFingerprint } from './voices';
import { openSpeechStream, SentenceCutter } from './speech-stream';
import { createHash } from 'crypto';
import { buildPrompt, expressionRule, getAiConfig, periodStart, publicPersona, replyFields, TERMS, TERMS_VERSION, type AiConfig } from './config';
import { generateReply, resolveApiKey, type Content } from './gemini';

export async function usageFor(userId: string, config: AiConfig) {
  const [today, period] = await Promise.all([
    prisma.aiTurn.count({ where: { session: { userId }, status: 'DONE', createdAt: { gte: periodStart('day') } } }),
    prisma.aiTurn.aggregate({ where: { session: { userId }, status: 'DONE', createdAt: { gte: periodStart(config.resetPeriod) } }, _sum: { inputTokens: true, outputTokens: true, totalTokens: true, cost: true } }),
  ]);
  return { repliesToday: today, inputTokens: period._sum.inputTokens || 0, outputTokens: period._sum.outputTokens || 0, tokensUsed: period._sum.totalTokens || 0, cost: period._sum.cost || 0 };
}
export async function getMe(userId: string) {
  const config = await getAiConfig();
  const [profile, usage, sessions, entitlements] = await Promise.all([
    prisma.aiProfile.findUnique({ where: { userId } }), usageFor(userId, config),
    prisma.aiSession.findMany({ where: { userId, kind: 'SENSEI', deletedAt: null }, orderBy: { startedAt: 'desc' }, take: 10, select: { id: true, personaId: true, adult: true, startedAt: true } }),
    getEntitlements(userId, -300),
  ]);
  return {
    enabled: config.enabled, personas: config.personas.filter(p => p.enabled).map(publicPersona), adultAvailable: config.adultMode,
    terms: TERMS, termsVersion: TERMS_VERSION, termsAccepted: profile?.termsVersion === TERMS_VERSION,
    adultAccepted: profile?.adultVersion === TERMS_VERSION,
    dailyReplies: Math.min(config.dailyReplies || Infinity, entitlements.limits.dailyAiMessages ?? Infinity) === Infinity ? 0 : Math.min(config.dailyReplies || Infinity, entitlements.limits.dailyAiMessages ?? Infinity), sessionMinutes: config.sessionMinutes,
    tokenLimit: config.tokenLimitsEnabled ? profile?.tokenLimit ?? config.defaultTokens : 0,
    usage, sessions,
  };
}
export async function consent(userId: string, version: string, adult: boolean) {
  if (version !== TERMS_VERSION) throw createError('Shartlar yangilangan. Sahifani yangilang.', 409);
  const data = { termsVersion: version, termsAt: new Date(), adultVersion: adult ? version : null, adultAt: adult ? new Date() : null };
  await prisma.aiProfile.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  return getMe(userId);
}
async function checkAccess(userId: string, config: AiConfig, personaId: string, adult: boolean) {
  const profile = await requirePremiumAi(userId, config);
  const persona = config.personas.find(p => p.id === personaId && p.enabled);
  if (!persona) throw createError('Bu xarakter hozir mavjud emas. Boshqasini tanlang.', 404);
  if (adult && (!config.adultMode || !persona.adultAllowed || profile.adultVersion !== TERMS_VERSION || profile.termsVersion !== TERMS_VERSION)) throw createError('18+ rejim uchun alohida rozilik va yosh tasdig‘i kerak.', 403);
  return { profile, persona };
}
/** The prompt and voice of a session: a Sensei persona, or a topic with the learner's character. */
export async function sessionVoice(userId: string, config: AiConfig, session: { kind: string; personaId: string; topicId: string | null; adult: boolean }): Promise<SessionVoice> {
  if (session.kind === 'TOPIC') {
    await requirePremiumAi(userId, config, 'AI suhbatdosh Premium bilan ochiladi.');
    return topicVoice(session);
  }
  const { persona } = await checkAccess(userId, config, session.personaId, session.adult);
  return {
    prompt: buildPrompt(config, persona, session.adult),
    audioCue: 'Listen to my speech and continue our Japanese practice. Return transcript and reply as JSON.',
    ttsVoice: persona.ttsVoice, ttsStyle: persona.ttsStyle, voiceId: persona.id, stripRomaji: true, mixed: config.replyLanguage === 'mix',
  };
}
export async function startSession(userId: string, personaId: string, adult: boolean) {
  const config = await getAiConfig();
  await checkAccess(userId, config, personaId, adult);
  return prisma.aiSession.create({ data: { userId, personaId, adult } });
}
export async function getSession(userId: string, id: string) {
  const session = await prisma.aiSession.findFirst({ where: { id, userId, deletedAt: null }, include: { turns: { where: { status: 'DONE' }, orderBy: { createdAt: 'desc' }, take: 50 } } });
  if (!session) throw createError('Suhbat topilmadi.', 404);
  session.turns.reverse();
  return session;
}
export async function deleteSession(userId: string, id: string) {
  await prisma.$transaction(async tx => {
    // Text is erased, while anonymous-in-content usage rows keep budgets intact.
    const locked = await tx.aiProfile.updateMany({ where: { userId, busyUntil: { lte: new Date() } }, data: { busyUntil: new Date(Date.now() + 180000) } });
    if (!locked.count) throw createError('Javob tayyorlanmoqda. Tugagach suhbatni o‘chiring.', 409);
    const result = await tx.aiSession.updateMany({ where: { id, userId, deletedAt: null }, data: { deletedAt: new Date() } });
    if (!result.count) throw createError('Suhbat topilmadi.', 404);
    await tx.aiTurn.updateMany({ where: { sessionId: id }, data: { input: '', reply: '' } });
    await tx.aiProfile.update({ where: { userId }, data: { busyUntil: new Date(0) } });
  });
}
export type AudioInput = { buffer: Buffer; mimeType: string };
/** Who voices the reply on the phone: its own voices («Telefon ovozi») or the Supertonic model. */
export type PhoneVoice = false | 'device' | 'supertonic';
/**
 * `parts`: the app plays the reply sentence by sentence (see speechPart). Older
 * app versions fetch one whole-reply file instead, so the voice warmed up for
 * them stays the whole reply.
 */
export async function sendTurn(userId: string, sessionId: string, requestId: string, text?: string, audio?: AudioInput, parts = false, phone: PhoneVoice = false) {
  const { turn, stripRomaji, voice } = await runTurn(userId, sessionId, requestId, text, audio);
  notifyTurn(sessionId, requestId);
  // The phone voices it: no server voice at all.
  if (phone === 'supertonic') return { ...turn, speechParts: 0, supertonic: supertonicSpeech(await getAiConfig(), spokenText(turn.reply, stripRomaji), voice) };
  if (phone === 'device') return { ...turn, speechParts: 0, device: deviceSpeech(await getAiConfig(), spokenText(turn.reply, stripRomaji), voice) };
  // Start the voice now, so it is ready (or in flight) when the app asks for it.
  // A failure here is retried by that request.
  if (parts) void preparedParts(userId, turn.id).catch(() => {});
  else void speechFor(userId, turn.id).catch(() => {});
  return { ...turn, speechParts: replyParts(await getAiConfig(), spokenText(turn.reply, stripRomaji)).length };
}
type TurnHooks = { onStart?: (turnId: string, voice: SessionVoice) => void; onReply?: (text: string) => void };
async function runTurn(userId: string, sessionId: string, requestId: string, text?: string, audio?: AudioInput, hooks: TurnHooks = {}) {
  const config = await getAiConfig();
  const session = await getSession(userId, sessionId);
  const voice = await sessionVoice(userId, config, session);
  const stripRomaji = voice.stripRomaji;
  const key = await resolveApiKey(); // Missing credentials never spend a reply.
  const existing = await prisma.aiTurn.findUnique({ where: { sessionId_requestId: { sessionId, requestId } } });
  if (existing?.status === 'DONE') return { turn: existing, stripRomaji, voice };
  if (config.sessionMinutes && Date.now() - session.startedAt.getTime() >= config.sessionMinutes * 60000) throw createError('Suhbat vaqti tugadi. Yangi suhbat boshlang.', 410);
  const lease = new Date(Date.now() + 180000);
  // A database lease serializes ALL sessions of one account, across API workers.
  const acquired = await prisma.aiProfile.updateMany({ where: { userId, busyUntil: { lte: new Date() } }, data: { busyUntil: lease } });
  if (!acquired.count) throw createError('Oldingi javob hali tayyorlanmoqda.', 409);
  let turnId: string | undefined;
  try {
    // Recheck after acquiring the lease; another request may have just finished.
    const prior = await prisma.aiTurn.findUnique({ where: { sessionId_requestId: { sessionId, requestId } } });
    if (prior?.status === 'DONE') return { turn: prior, stripRomaji, voice };
    const fresh = await getSession(userId, sessionId);
    const profile = await prisma.aiProfile.findUniqueOrThrow({ where: { userId } });
    const usage = await usageFor(userId, config);
    const entitlements = await getEntitlements(userId, -300);
    if (entitlements.limits.dailyAiMessages !== null && entitlements.usage.aiMessagesToday >= entitlements.limits.dailyAiMessages) throw createError(`Bugungi AI suhbat limiti tugadi (${entitlements.limits.dailyAiMessages} ta javob). Ertaga yangilanadi.`, 402);
    if (config.dailyReplies && usage.repliesToday >= config.dailyReplies) throw createError('Bugungi AI javoblar limiti tugadi. Ertaga davom eting.', 429);
    const limit = config.tokenLimitsEnabled ? profile.tokenLimit ?? config.defaultTokens : 0;
    if (limit && usage.tokensUsed >= limit) throw createError('Token limitingiz tugadi. Administratorga murojaat qiling.', 429);
    const turn = await prisma.aiTurn.upsert({ where: { sessionId_requestId: { sessionId, requestId } }, create: { sessionId, requestId, audio: !!audio }, update: { status: 'PENDING', createdAt: new Date(), audio: !!audio } });
    turnId = turn.id;
    hooks.onStart?.(turn.id, voice);
    const contents: Content[] = fresh.turns.slice(-10).flatMap(t => [
      { role: 'user' as const, parts: [{ text: t.input || '[Unintelligible audio]' }] },
      { role: 'model' as const, parts: [{ text: t.reply }] },
    ]);
    contents.push({ role: 'user', parts: audio
      ? [{ inlineData: { mimeType: audio.mimeType, data: audio.buffer.toString('base64') } }, { text: voice.audioCue }]
      : [{ text: text! }] });
    const result = await generateReply({ key, model: config.model, prompt: voice.prompt + expressionRule(config), contents, maxTokens: config.maxReplyTokens, remainingTokens: limit ? limit - usage.tokensUsed : undefined, onReply: hooks.onReply, fields: voice.mixed ? replyFields(config) : undefined });
    const done = await prisma.$transaction(async tx => {
      await consumeChatQuota(userId, -300, tx);
      return tx.aiTurn.update({ where: { id: turn.id }, data: {
      status: 'DONE', input: audio ? result.transcript : text!, reply: result.reply,
      inputTokens: result.inputTokens, outputTokens: result.outputTokens, totalTokens: result.totalTokens,
      // Output includes thinking tokens (total − input), as Google bills them.
      cost: ((result.inputTokens - result.audioInputTokens) * config.priceIn + result.audioInputTokens * config.priceAudioIn + (result.totalTokens - result.inputTokens) * config.priceOut) / 1000000,
      } });
    });
    return { turn: done, stripRomaji, voice };
  } catch (error) {
    if (turnId) await prisma.aiTurn.updateMany({ where: { id: turnId, status: 'PENDING' }, data: { status: 'FAILED' } });
    throw error;
  } finally {
    await prisma.aiProfile.updateMany({ where: { userId, busyUntil: lease }, data: { busyUntil: new Date(0) } });
  }
}
/**
 * The AI speaks first: when the call opens it greets the learner and asks an
 * opening question. Stored as an ordinary text turn, so it counts towards the
 * same limits and the conversation history starts from it.
 */
const GREETING_CUE = 'The learner has just opened the voice call and has not spoken yet. Greet them in character and open the conversation with one short question. Return an empty transcript.';
export async function greet(userId: string, sessionId: string, parts = false, stream = false, phone: PhoneVoice = false) {
  return stream && !phone ? streamTurn(userId, sessionId, 'greeting', GREETING_CUE) : sendTurn(userId, sessionId, 'greeting', GREETING_CUE, undefined, parts, phone);
}
/**
 * What the app needs to read a reply with the phone's own voices (admin TTS:
 * «Telefon ovozi»): the text, the character's gender and the admin's settings.
 */
export type DeviceSpeech = { text: string; female: boolean; rate: number; uzVoice: 'auto' | 'turkish' };
export function deviceSpeech(config: AiConfig, text: string, voice: Pick<SessionVoice, 'ttsVoice'>): DeviceSpeech {
  return { text, female: female(voice), rate: config.deviceRate, uzVoice: config.deviceUzVoice };
}
/**
 * What the app needs to voice a reply with its Supertonic model: the text with
 * its expression tags, the character's voice (0–4 female, 5–9 male) and speed,
 * and the admin's settings for Uzbek and quality.
 */
export type SupertonicSpeech = { text: string; voice: number; speed: number; steps: number; uzbek: AiConfig['supertonicUzbek']; uzbekTags: string[] };
export function supertonicSpeech(config: AiConfig, text: string, voice: Pick<SessionVoice, 'ttsVoice' | 'voiceId'>): SupertonicSpeech {
  const chosen = voice.voiceId ? config.supertonicVoices[voice.voiceId] : undefined;
  return {
    text, voice: chosen?.voice ?? (female(voice) ? 0 : 6), speed: chosen?.speed ?? 1, steps: config.supertonicSteps,
    uzbek: config.supertonicUzbek, uzbekTags: config.supertonicUzTags,
  };
}

// ─── Streaming engine ────────────────────────────────────────────────────────

/**
 * The fast engine (admin: «Oqimli»). It answers the app as soon as the checks
 * pass, then voices the reply sentence by sentence while the model is still
 * writing it, into one audio stream the app plays without gaps (speech-stream.ts).
 */
export async function streamTurn(userId: string, sessionId: string, requestId: string, text?: string, audio?: AudioInput) {
  const config = await getAiConfig();
  const entitlements = await getEntitlements(userId, -300);
  if (entitlements.limits.dailyTts !== null && entitlements.usage.ttsToday >= entitlements.limits.dailyTts) throw createError('Bugungi ovoz yaratish limiti tugadi.', 402);
  const { ticket, stream } = openSpeechStream(userId);
  let voice: SessionVoice | null = null, turnId = '', ttsTokens = 0, ttsCost = 0, spoke = false;
  // One voice request at a time, in order; a failure stops the rest and ends the stream.
  let queue: Promise<void> = Promise.resolve();
  const cutter = new SentenceCutter(sentence => {
    queue = queue.then(async () => {
      const clean = spokenText(sentence, voice!.stripRomaji);
      if (!clean || stream.done) return;
      const result = await speak(config, clean, voice!);
      ttsTokens += result.totalTokens; ttsCost += result.cost; spoke = true;
      stream.push(result.buffer);
    });
  });
  return new Promise<{ id: string; requestId: string; speechParts: number; stream: { ticket: string } }>((resolve, reject) => {
    let started = false;
    const answer = (id: string, v: SessionVoice) => { started = true; voice = v; turnId = id; resolve({ id, requestId, speechParts: 1, stream: { ticket } }); };
    runTurn(userId, sessionId, requestId, text, audio, { onStart: answer, onReply: piece => cutter.push(piece) })
      .then(async ({ turn, voice: v }) => {
        notifyTurn(sessionId, requestId);
        // A reply saved earlier (the same request sent again) is voiced whole.
        if (!started) { answer(turn.id, v); cutter.push(turn.reply); }
        cutter.finish();
        await queue;
        stream.end();
        if (spoke) {
          await consumeTtsQuota(userId, -300);
          await prisma.aiTurn.update({ where: { id: turnId }, data: { ttsTokens: { increment: ttsTokens }, ttsCost: { increment: ttsCost } } });
        }
      })
      .catch(error => { if (!started) reject(error); else stream.fail(error); });
  });
}

// ─── Sentence-by-sentence voice ──────────────────────────────────────────────

/** Romaji helps reading on screen but repeats Japanese when spoken. */
function spokenText(reply: string, stripRomaji: boolean) {
  return (stripRomaji ? reply.replace(/\([^)]*[a-zA-Z][^)]*\)/g, '') : reply).replace(/\s+/g, ' ').trim();
}

/**
 * What the voice service gets per request. 'whole' (default): the full reply
 * in one request, so it is read as one continuous recording with no gaps
 * between sentences. 'sentences': one request per sentence, so the first
 * sentence starts sooner, at the cost of a short gap between sentences.
 */
export function replyParts(config: Pick<AiConfig, 'speechMode'>, text: string): string[] {
  return config.speechMode === 'sentences' ? speechParts(text) : [text];
}

/**
 * A reply split into sentences, so the first one can be voiced and played
 * while the rest are still being synthesised. Very short bits ride with the
 * sentence before them, and a reply never has more than four parts.
 */
export function speechParts(text: string): string[] {
  const pieces = (text.match(/[^。！？!?.]+[。！？!?.]*/g) ?? []).map(piece => piece.trim()).filter(Boolean);
  const parts: string[] = [];
  for (const piece of pieces) {
    if (parts.length && (piece.length < 6 || parts.length >= 4)) parts[parts.length - 1] += ` ${piece}`;
    else parts.push(piece);
  }
  return parts.length ? parts : [text];
}

type Audio = { buffer: Buffer; mimeType: string };
type PartSet = { parts: Promise<Audio>[]; make: (index: number) => Promise<Audio>; expires: number };
const partSets = new Map<string, PartSet>();
const partSetsPreparing = new Map<string, Promise<PartSet>>();
/** Starts every sentence's voice at once (first call) and keeps them for 15 minutes. */
async function preparedParts(userId: string, turnId: string): Promise<PartSet> {
  const ready = partSets.get(turnId);
  if (ready && ready.expires > Date.now()) return ready;
  const preparing = partSetsPreparing.get(turnId); if (preparing) return preparing;
  const work = (async () => {
    const turn = await prisma.aiTurn.findFirst({ where: { id: turnId, status: 'DONE', session: { userId, deletedAt: null } }, include: { session: true } });
    if (!turn) throw createError('Javob topilmadi.', 404);
    const config = await getAiConfig();
    const voice = await sessionVoice(userId, config, turn.session);
    const entitlements = await getEntitlements(userId, -300);
    if (entitlements.limits.dailyTts !== null && entitlements.usage.ttsToday >= entitlements.limits.dailyTts) throw createError('Bugungi ovoz yaratish limiti tugadi.', 402);
    const texts = replyParts(config, spokenText(turn.reply, voice.stripRomaji));
    const make = async (index: number): Promise<Audio> => {
      const result = await speak(config, texts[index], voice);
      await prisma.aiTurn.update({ where: { id: turnId }, data: { ttsTokens: { increment: result.totalTokens }, ttsCost: { increment: result.cost } } });
      return { buffer: result.buffer, mimeType: result.mimeType };
    };
    // One reply is one voice in the plan's daily allowance, however many sentences it has.
    await consumeTtsQuota(userId, -300);
    const set: PartSet = { parts: texts.map((_, index) => make(index)), make, expires: Date.now() + 15 * 60000 };
    set.parts.forEach(part => part.catch(() => {})); // retried on request, see speechPart
    if (partSets.size >= 30) partSets.delete(partSets.keys().next().value!);
    partSets.set(turnId, set);
    return set;
  })().finally(() => partSetsPreparing.delete(turnId));
  partSetsPreparing.set(turnId, work); return work;
}
export async function speechPart(userId: string, turnId: string, index: number) {
  const set = await preparedParts(userId, turnId);
  if (index < 0 || index >= set.parts.length) throw createError('Bunday ovoz qismi yo‘q.', 404);
  let audio: Audio;
  try { audio = await set.parts[index]; }
  catch { set.parts[index] = set.make(index); audio = await set.parts[index]; }
  return { ...audio, count: set.parts.length };
}

/**
 * The app asks for the first sentence by its own request id at the same time
 * as it sends the audio, so the voice arrives without waiting for the reply
 * to travel back first. This waits (up to the reply timeout) for that turn.
 */
const turnWaiters = new Map<string, Set<() => void>>();
function notifyTurn(sessionId: string, requestId: string) {
  const key = `${sessionId}:${requestId}`;
  turnWaiters.get(key)?.forEach(wake => wake());
  turnWaiters.delete(key);
}
export async function turnForRequest(userId: string, sessionId: string, requestId: string, timeoutMs = 170000): Promise<string> {
  const session = await prisma.aiSession.findFirst({ where: { id: sessionId, userId, deletedAt: null }, select: { id: true } });
  if (!session) throw createError('Suhbat topilmadi.', 404);
  const deadline = Date.now() + timeoutMs;
  const key = `${sessionId}:${requestId}`;
  while (Date.now() < deadline) {
    const turn = await prisma.aiTurn.findUnique({ where: { sessionId_requestId: { sessionId, requestId } }, select: { id: true, status: true } });
    if (turn?.status === 'DONE') return turn.id;
    // A missing or failed row may still be (re)tried by the request in flight;
    // the app cancels this wait when that request fails. The poll covers other workers.
    await new Promise<void>(resolve => {
      const wake = () => { clearTimeout(timer); resolve(); };
      const timer = setTimeout(() => { turnWaiters.get(key)?.delete(wake); resolve(); }, 500);
      if (!turnWaiters.has(key)) turnWaiters.set(key, new Set());
      turnWaiters.get(key)!.add(wake);
    });
  }
  throw createError('Javob tayyor bo‘lmadi. Qayta urinib ko‘ring.', 504);
}
const speechCache = new Map<string, { buffer: Buffer; mimeType: string; expires: number }>();
const speechInFlight = new Map<string, Promise<{ buffer: Buffer; mimeType: string }>>();
export async function speechFor(userId: string, id: string) {
  const turn = await prisma.aiTurn.findFirst({ where: { id, status: 'DONE', session: { userId, deletedAt: null } }, include: { session: true } });
  if (!turn) throw createError('Javob topilmadi.', 404);
  const config = await getAiConfig();
  const voice = await sessionVoice(userId, config, turn.session);
  // Romaji helps reading on screen but repeats Japanese when spoken.
  const clean = voice.stripRomaji ? turn.reply.replace(/\([^)]*[a-zA-Z][^)]*\)/g, '').trim() : turn.reply.trim();
  const sound = [voice.ttsVoice, voice.ttsStyle];
  const key = `${id}:${createHash('sha256').update(JSON.stringify([clean, sound, voiceFingerprint(config)])).digest('hex')}`;
  const cached = speechCache.get(key);
  if (cached && cached.expires > Date.now()) return cached;
  const pending = speechInFlight.get(key); if (pending) return pending;
  const work = (async () => {
    const entitlements = await getEntitlements(userId, -300);
    if (entitlements.limits.dailyTts !== null && entitlements.usage.ttsToday >= entitlements.limits.dailyTts) throw createError('Bugungi ovoz yaratish limiti tugadi.', 402);
    const result = await speak(config, clean, voice);
    await consumeTtsQuota(userId, -300);
    await prisma.aiTurn.update({ where: { id }, data: { ttsTokens: { increment: result.totalTokens }, ttsCost: { increment: result.cost } } });
    // Derived audio is cached only in memory; deletion/access checks run above.
    if (speechCache.size >= 10) speechCache.delete(speechCache.keys().next().value!);
    const value = { buffer: result.buffer, mimeType: result.mimeType, expires: Date.now() + 15 * 60000 };
    speechCache.set(key, value); return value;
  })().finally(() => speechInFlight.delete(key));
  speechInFlight.set(key, work); return work;
}
export function audioMime(buffer: Buffer): string {
  if (buffer.subarray(0, 4).toString('hex') === '1a45dfa3') return 'audio/webm';
  if (buffer.subarray(4, 8).toString() === 'ftyp') return 'audio/mp4';
  if (buffer.subarray(0, 4).toString() === 'OggS') return 'audio/ogg';
  if (buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WAVE') return 'audio/wav';
  throw createError('Ovoz formati qo‘llanmaydi. WebM, M4A, OGG yoki WAV yuboring.', 400);
}
