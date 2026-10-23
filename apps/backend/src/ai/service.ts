import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { synthesiseDialogue } from '../services/tts.service';
import { consumeChatQuota, consumeTtsQuota, getEntitlements } from '../services/entitlement.service';
import { requirePremiumAi } from './access';
import { topicVoice, type SessionVoice } from './companions';
import { googleSpeech } from './speech';
import { createHash } from 'crypto';
import { buildPrompt, getAiConfig, periodStart, publicPersona, TERMS, TERMS_VERSION, type AiConfig } from './config';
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
async function sessionVoice(userId: string, config: AiConfig, session: { kind: string; personaId: string; topicId: string | null; adult: boolean }): Promise<SessionVoice> {
  if (session.kind === 'TOPIC') {
    await requirePremiumAi(userId, config, 'AI suhbatdosh Premium bilan ochiladi.');
    return topicVoice(session);
  }
  const { persona } = await checkAccess(userId, config, session.personaId, session.adult);
  return {
    prompt: buildPrompt(config, persona, session.adult),
    audioCue: 'Listen to my speech and continue our Japanese practice. Return transcript and reply as JSON.',
    ttsVoice: persona.ttsVoice, ttsStyle: persona.ttsStyle, jaVoice: persona.jaVoice, uzVoice: persona.uzVoice, stripRomaji: true,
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
export async function sendTurn(userId: string, sessionId: string, requestId: string, text?: string, audio?: AudioInput) {
  const config = await getAiConfig();
  const session = await getSession(userId, sessionId);
  const voice = await sessionVoice(userId, config, session);
  const key = await resolveApiKey(); // Missing credentials never spend a reply.
  const existing = await prisma.aiTurn.findUnique({ where: { sessionId_requestId: { sessionId, requestId } } });
  if (existing?.status === 'DONE') return existing;
  if (config.sessionMinutes && Date.now() - session.startedAt.getTime() >= config.sessionMinutes * 60000) throw createError('Suhbat vaqti tugadi. Yangi suhbat boshlang.', 410);
  const lease = new Date(Date.now() + 180000);
  // A database lease serializes ALL sessions of one account, across API workers.
  const acquired = await prisma.aiProfile.updateMany({ where: { userId, busyUntil: { lte: new Date() } }, data: { busyUntil: lease } });
  if (!acquired.count) throw createError('Oldingi javob hali tayyorlanmoqda.', 409);
  let turnId: string | undefined;
  try {
    // Recheck after acquiring the lease; another request may have just finished.
    const prior = await prisma.aiTurn.findUnique({ where: { sessionId_requestId: { sessionId, requestId } } });
    if (prior?.status === 'DONE') return prior;
    const fresh = await getSession(userId, sessionId);
    const profile = await prisma.aiProfile.findUniqueOrThrow({ where: { userId } });
    const usage = await usageFor(userId, config);
    const entitlements = await getEntitlements(userId, -300);
    if (entitlements.limits.dailyAiMessages !== null && entitlements.usage.aiMessagesToday >= entitlements.limits.dailyAiMessages) throw createError('Tarifingizdagi bugungi AI xabarlar limiti tugadi.', 402);
    if (config.dailyReplies && usage.repliesToday >= config.dailyReplies) throw createError('Bugungi AI javoblar limiti tugadi. Ertaga davom eting.', 429);
    const limit = config.tokenLimitsEnabled ? profile.tokenLimit ?? config.defaultTokens : 0;
    if (limit && usage.tokensUsed >= limit) throw createError('Token limitingiz tugadi. Administratorga murojaat qiling.', 429);
    const turn = await prisma.aiTurn.upsert({ where: { sessionId_requestId: { sessionId, requestId } }, create: { sessionId, requestId, audio: !!audio }, update: { status: 'PENDING', createdAt: new Date(), audio: !!audio } });
    turnId = turn.id;
    const contents: Content[] = fresh.turns.slice(-10).flatMap(t => [
      { role: 'user' as const, parts: [{ text: t.input || '[Unintelligible audio]' }] },
      { role: 'model' as const, parts: [{ text: t.reply }] },
    ]);
    contents.push({ role: 'user', parts: audio
      ? [{ inlineData: { mimeType: audio.mimeType, data: audio.buffer.toString('base64') } }, { text: voice.audioCue }]
      : [{ text: text! }] });
    const result = await generateReply({ key, model: config.model, prompt: voice.prompt, contents, maxTokens: config.maxReplyTokens, remainingTokens: limit ? limit - usage.tokensUsed : undefined });
    return await prisma.$transaction(async tx => {
      await consumeChatQuota(userId, -300, tx);
      return tx.aiTurn.update({ where: { id: turn.id }, data: {
      status: 'DONE', input: audio ? result.transcript : text!, reply: result.reply,
      inputTokens: result.inputTokens, outputTokens: result.outputTokens, totalTokens: result.totalTokens,
      cost: (result.inputTokens * config.priceIn + (result.totalTokens - result.inputTokens) * config.priceOut) / 1000000,
      } });
    });
  } catch (error) {
    if (turnId) await prisma.aiTurn.updateMany({ where: { id: turnId, status: 'PENDING' }, data: { status: 'FAILED' } });
    throw error;
  } finally {
    await prisma.aiProfile.updateMany({ where: { userId, busyUntil: lease }, data: { busyUntil: new Date(0) } });
  }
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
  const sound = [voice.ttsVoice, voice.ttsStyle, voice.jaVoice, voice.uzVoice];
  const key = `${id}:${createHash('sha256').update(JSON.stringify([clean, sound, config.ttsProvider, config.ttsModel])).digest('hex')}`;
  const cached = speechCache.get(key);
  if (cached && cached.expires > Date.now()) return cached;
  const pending = speechInFlight.get(key); if (pending) return pending;
  const work = (async () => {
    const entitlements = await getEntitlements(userId, -300);
    if (entitlements.limits.dailyTts !== null && entitlements.usage.ttsToday >= entitlements.limits.dailyTts) throw createError('Bugungi ovoz yaratish limiti tugadi.', 402);
    const result = config.ttsProvider === 'google'
      ? await googleSpeech(clean, config.ttsModel, voice.ttsVoice, voice.ttsStyle)
      : { buffer: Buffer.concat(await Promise.all((clean.match(/[\s\S]{1,350}/g) || []).map(chunk => synthesiseDialogue(chunk, voice.jaVoice, voice.uzVoice)))), mimeType: 'audio/mpeg', inputTokens: 0, outputTokens: 0, totalTokens: 0 };
    await consumeTtsQuota(userId, -300);
    await prisma.aiTurn.update({ where: { id }, data: { ttsTokens: { increment: result.totalTokens }, ttsCost: { increment: (result.inputTokens * config.ttsPriceIn + result.outputTokens * config.ttsPriceOut) / 1000000 } } });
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
