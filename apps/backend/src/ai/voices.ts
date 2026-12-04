import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { segmentByLanguage, synthesiseDialogue } from '../services/tts.service';
import { stripExpressionTags, type AiConfig } from './config';
import { googleSpeech } from './speech';
export { TTS_PROVIDERS, type TtsProvider } from './config';

/**
 * How every AI page speaks. The admin picks the service (AI → Ovoz):
 *  - gemini:     Gemini TTS, one voice reads the Japanese–Uzbek mix (1.5–4 s a sentence).
 *  - edge:       Microsoft Edge voices, free and fastest (~0.4 s); Japanese and Uzbek
 *                runs get their own native voice and are joined into one MP3.
 *  - azure:      Microsoft Azure Speech (official): the Japanese and Uzbek runs of a reply
 *                go in one SSML request with their own voices and come back as one MP3.
 *  - openai:     gpt-4o-mini-tts, one voice for both languages, needs an OpenAI key.
 *  - elevenlabs: ElevenLabs, needs a key and a voice id per gender.
 *  - device:     the phone app reads the text itself (service.ts: deviceSpeech); app
 *                versions that cannot, and the picker samples, get Edge from here.
 *  - supertonic: the phone app makes the voice with its Supertonic model (service.ts:
 *                supertonicSpeech); everyone else gets the admin's supertonicFallback here.
 * Expression tags (<laugh>…) are only for Supertonic: every voice here gets the text without them.
 * A character keeps one Gemini voice name (Kore, Puck…); the other services use
 * that voice's gender to pick their own voice.
 */
export type VoiceSettings = { ttsVoice: string; ttsStyle: string };
/** fallback: the chosen service failed (limit, missing key, outage), so Edge spoke instead. */
export type SpeechResult = { buffer: Buffer; mimeType: string; inputTokens: number; outputTokens: number; totalTokens: number; cost: number; fallback?: boolean };

const FEMALE = new Set(['Kore', 'Aoede']);
export const female = (voice: Pick<VoiceSettings, 'ttsVoice'>) => FEMALE.has(voice.ttsVoice);

/**
 * Speaks with the admin's service. When it fails — over its limit (429: Gemini
 * TTS allows 100 requests a day on Tier 1), no key entered yet, a wrong voice
 * name, an outage — the call would go silent, so Edge (free) speaks instead.
 * The admin preview passes fallback: false, to hear (or see the error of) the
 * service it picked.
 */
export async function speak(saved: AiConfig, raw: string, voice: VoiceSettings, options: { fallback?: boolean } = {}): Promise<SpeechResult> {
  const config = serverVoiceConfig(saved), text = stripExpressionTags(raw);
  if (config.ttsProvider === 'edge' || config.ttsProvider === 'device' || options.fallback === false) return speakProvider(config, text, voice);
  try { return await speakProvider(config, text, voice); }
  catch (error) {
    console.warn(`[TTS] ${config.ttsProvider} ishlamadi, Edge ishlatilmoqda: ${(error as Error).message}`);
    return { ...await edgeSpeech(text, voice), fallback: true };
  }
}
async function speakProvider(config: AiConfig, text: string, voice: VoiceSettings): Promise<SpeechResult> {
  switch (config.ttsProvider) {
    case 'edge': case 'device': return edgeSpeech(text, voice);
    case 'azure': return azureSpeech(config, text, voice);
    case 'openai': return openaiSpeech(config, text, voice);
    case 'elevenlabs': return elevenSpeech(config, text, voice);
    default: {
      const result = await googleSpeech(text, config.ttsModel, voice.ttsVoice, voice.ttsStyle);
      return { ...result, cost: (result.inputTokens * config.ttsPriceIn + result.outputTokens * config.ttsPriceOut) / 1e6 };
    }
  }
}
/** The config with the voice the server itself makes: Supertonic runs on the phone, so the server uses its fallback. */
export function serverVoiceConfig(config: AiConfig): AiConfig {
  return config.ttsProvider === 'supertonic' ? { ...config, ttsProvider: config.supertonicFallback } : config;
}
/** What the stored voice depends on, so cached samples are remade when it changes. */
export function voiceFingerprint(saved: AiConfig) {
  const config = serverVoiceConfig(saved);
  switch (config.ttsProvider) {
    case 'edge': case 'device': return ['edge'];
    case 'azure': return ['azure', config.azureVoiceJaFemale, config.azureVoiceJaMale, config.azureVoiceUzFemale, config.azureVoiceUzMale, config.azureRate];
    case 'openai': return ['openai', config.openaiTtsModel, config.openaiVoiceFemale, config.openaiVoiceMale];
    case 'elevenlabs': return ['elevenlabs', config.elevenModel, config.elevenVoiceFemale, config.elevenVoiceMale];
    default: return ['gemini', config.ttsModel];
  }
}

// ─── Edge ────────────────────────────────────────────────────────────────────

/**
 * Microsoft refuses parallel connections from one server with 429 (measured:
 * 3 at once all failed, one after another all passed in ~0.4 s each), so Edge
 * calls run one at a time, in the order asked: a reply's first sentence first.
 */
let edgeChain: Promise<unknown> = Promise.resolve();
function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
  const run = edgeChain.then(work, work);
  edgeChain = run.catch(() => {});
  return run;
}
async function edgeSpeech(text: string, voice: VoiceSettings): Promise<SpeechResult> {
  const ja = female(voice) ? 'ja-JP-NanamiNeural' : 'ja-JP-KeitaNeural';
  const uz = female(voice) ? 'uz-UZ-MadinaNeural' : 'uz-UZ-SardorNeural';
  let buffer: Buffer;
  try { buffer = await oneAtATime(() => synthesiseDialogue(text, ja, uz, undefined, 1500)); }
  catch { throw createError('Edge TTS ovoz yarata olmadi. Davom etishni bosib qayta urinib ko‘ring.', 502); }
  return { buffer, mimeType: 'audio/mpeg', inputTokens: 0, outputTokens: 0, totalTokens: 0, cost: 0 };
}

// ─── Azure ───────────────────────────────────────────────────────────────────

const xml = (text: string) => text.replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);
/** The SSML for one reply: each language run in its own voice, at the admin's speed. */
export function azureSsml(config: AiConfig, text: string, voice: VoiceSettings) {
  const ja = female(voice) ? config.azureVoiceJaFemale : config.azureVoiceJaMale;
  const uz = female(voice) ? config.azureVoiceUzFemale : config.azureVoiceUzMale;
  const rate = `${config.azureRate >= 1 ? '+' : ''}${Math.round((config.azureRate - 1) * 100)}%`;
  const runs = segmentByLanguage(text, ja, uz).map(s => `<voice name="${s.voice}"><prosody rate="${rate}">${xml(s.text.trim())}</prosody></voice>`);
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ja-JP">${runs.join('')}</speak>`;
}
async function azureSpeech(config: AiConfig, text: string, voice: VoiceSettings): Promise<SpeechResult> {
  const key = await providerKey(PROVIDER_KEYS.azure, 'AZURE_SPEECH_KEY', 'Azure');
  const response = await fetch(`https://${config.azureRegion}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST', signal: AbortSignal.timeout(30000),
    headers: { 'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3', 'User-Agent': 'KitsuGO' },
    body: azureSsml(config, text, voice),
  });
  if (response.status === 429) throw createError('Azure TTS limiti tugadi (bepul tarifda oyiga 0.5 mln belgi).', 429);
  if (response.status === 401 || response.status === 403) throw createError('Azure kaliti noto‘g‘ri yoki hudud (region) mos emas.', 502);
  if (response.status === 400) throw createError('Azure ovoz nomini qabul qilmadi. AI → Ovoz bo‘limida ovozlarni tekshiring.', 502);
  if (!response.ok) throw createError('Azure TTS ovoz yarata olmadi. Davom etishni bosib qayta urinib ko‘ring.', 502);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length) throw createError('Azure TTS bo‘sh ovoz qaytardi.', 502);
  // Azure bills the characters read (markup excluded), so they are recorded as its "tokens".
  return { buffer, mimeType: 'audio/mpeg', inputTokens: text.length, outputTokens: 0, totalTokens: text.length, cost: text.length * config.azurePricePerMChars / 1e6 };
}

// ─── OpenAI ──────────────────────────────────────────────────────────────────

/** OpenAI does not return usage for speech; its list price works out to ~1,250 audio tokens a minute. */
const OPENAI_AUDIO_TOKENS_PER_SECOND = 1250 / 60;
async function openaiSpeech(config: AiConfig, text: string, voice: VoiceSettings): Promise<SpeechResult> {
  const key = await providerKey('openai_api_key', 'OPENAI_API_KEY', 'OpenAI');
  const response = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(30000),
    body: JSON.stringify({
      model: config.openaiTtsModel, voice: female(voice) ? config.openaiVoiceFemale : config.openaiVoiceMale, input: text,
      instructions: `${voice.ttsStyle} Speak Japanese with native Japanese pronunciation and Uzbek with natural Uzbek pronunciation.`,
      response_format: 'mp3',
    }),
  });
  if (response.status === 429) throw createError('OpenAI TTS limiti tugadi yoki hisobda mablag‘ yo‘q.', 429);
  if (!response.ok) throw createError('OpenAI TTS ovoz yarata olmadi. Kalit va model sozlamasini tekshiring.', 502);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length) throw createError('OpenAI TTS bo‘sh ovoz qaytardi.', 502);
  // Estimates: ~1 text token per 2 characters of the Japanese–Uzbek mix.
  const inputTokens = Math.ceil(text.length / 2);
  const outputTokens = Math.round(mp3Seconds(buffer) * OPENAI_AUDIO_TOKENS_PER_SECOND);
  return { buffer, mimeType: 'audio/mpeg', inputTokens, outputTokens, totalTokens: inputTokens + outputTokens, cost: (inputTokens * config.openaiPriceIn + outputTokens * config.openaiPriceOut) / 1e6 };
}

// ─── ElevenLabs ──────────────────────────────────────────────────────────────

async function elevenSpeech(config: AiConfig, text: string, voice: VoiceSettings): Promise<SpeechResult> {
  const key = await providerKey('elevenlabs_api_key', 'ELEVENLABS_API_KEY', 'ElevenLabs');
  const voiceId = female(voice) ? config.elevenVoiceFemale : config.elevenVoiceMale;
  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_64`, {
    method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' }, signal: AbortSignal.timeout(30000),
    body: JSON.stringify({ text, model_id: config.elevenModel }),
  });
  if (response.status === 429) throw createError('ElevenLabs limiti tugadi.', 429);
  if (response.status === 401) throw createError('ElevenLabs kaliti noto‘g‘ri yoki kreditlar tugagan.', 502);
  if (!response.ok) throw createError('ElevenLabs ovoz yarata olmadi. Model va ovoz ID sini tekshiring.', 502);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length) throw createError('ElevenLabs bo‘sh ovoz qaytardi.', 502);
  // ElevenLabs bills characters, so the row records characters as its "tokens".
  return { buffer, mimeType: 'audio/mpeg', inputTokens: text.length, outputTokens: 0, totalTokens: text.length, cost: text.length * config.elevenPricePerMChars / 1e6 };
}

// ─── Shared ──────────────────────────────────────────────────────────────────

export const PROVIDER_KEYS = { azure: 'azure_speech_key', openai: 'openai_api_key', elevenlabs: 'elevenlabs_api_key' } as const;
async function providerKey(row: string, env: string, name: string) {
  const stored = await prisma.siteConfiguration.findUnique({ where: { key: row } });
  const key = stored?.value.trim() || process.env[env]?.trim();
  if (!key) throw createError(`${name} TTS tanlangan, lekin API kaliti kiritilmagan. Administrator AI → Ovoz bo‘limida kalitni kiritsin.`, 503);
  return key;
}

/** Duration of an MP3 by walking its frames (MPEG-1/2/2.5 Layer III). */
export function mp3Seconds(buffer: Buffer): number {
  const BITRATES = { 1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
  const RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] } as Record<number, number[]>;
  let offset = 0, seconds = 0;
  // Skip an ID3v2 tag.
  if (buffer.subarray(0, 3).toString('latin1') === 'ID3' && buffer.length > 10) offset = 10 + ((buffer[6] & 0x7f) << 21 | (buffer[7] & 0x7f) << 14 | (buffer[8] & 0x7f) << 7 | (buffer[9] & 0x7f));
  while (offset + 4 <= buffer.length) {
    if (buffer[offset] !== 0xff || (buffer[offset + 1] & 0xe0) !== 0xe0) { offset++; continue; }
    const version = (buffer[offset + 1] >> 3) & 3, layer = (buffer[offset + 1] >> 1) & 3;
    const bitrateIndex = buffer[offset + 2] >> 4, rateIndex = (buffer[offset + 2] >> 2) & 3, padding = (buffer[offset + 2] >> 1) & 1;
    const rate = RATES[version]?.[rateIndex];
    const kbps = (version === 3 ? BITRATES[1] : BITRATES[2])[bitrateIndex];
    if (layer !== 1 || !rate || !kbps) { offset++; continue; }
    const samples = version === 3 ? 1152 : 576;
    const length = Math.floor(samples / 8 * kbps * 1000 / rate) + padding;
    if (length < 4) { offset++; continue; }
    seconds += samples / rate; offset += length;
  }
  return seconds;
}
