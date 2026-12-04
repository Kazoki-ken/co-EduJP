import { getAiConfig, type TtsProvider } from './config';
import { speak, voiceFingerprint } from './voices';

/** The phrase every voice preview reads. */
export const SAMPLE_TEXT = 'こんにちは！いっしょに たのしく にほんごで はなしましょう。';

/** Admin preview of one voice with the selected TTS service. Kept in memory briefly. */
const previewCache = new Map<string, { buffer: Buffer; mimeType: string }>();
export async function previewVoice(ttsVoice: string, provider?: TtsProvider) {
  const saved = await getAiConfig();
  const config = provider ? { ...saved, ttsProvider: provider } : saved;
  const key = JSON.stringify([ttsVoice, ...voiceFingerprint(config)]);
  const cached = previewCache.get(key); if (cached) return cached;
  const result = await speak(config, SAMPLE_TEXT, { ttsVoice, ttsStyle: 'Warm, natural and clear, with brief pauses.' }, { fallback: false });
  if (previewCache.size >= 30) previewCache.delete(previewCache.keys().next().value!);
  const value = { buffer: result.buffer, mimeType: result.mimeType };
  previewCache.set(key, value); return value;
}
