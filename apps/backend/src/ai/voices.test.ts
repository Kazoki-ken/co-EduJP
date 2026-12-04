import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ dialogue: vi.fn(), google: vi.fn(), key: vi.fn() }));
vi.mock('../lib/prisma', () => ({ default: { siteConfiguration: { findUnique: mocks.key } } }));
vi.mock('../services/tts.service', async () => ({ ...(await vi.importActual<typeof import('../services/tts.service')>('../services/tts.service')), synthesiseDialogue: mocks.dialogue }));
vi.mock('./speech', () => ({ googleSpeech: mocks.google }));
import { configSchema, DEFAULT_CONFIG, buildPrompt, expressionRule, replyFields, stripExpressionTags } from './config';
import { azureSsml, mp3Seconds, speak } from './voices';

afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

/** One MPEG-1 Layer III frame at 128 kbps / 44.1 kHz (417 bytes, 1152 samples). */
const frame = () => { const b = Buffer.alloc(417); b[0] = 0xff; b[1] = 0xfb; b[2] = 0x90; return b; };

describe('AI config', () => {
  it('reads a config saved before the TTS services and mixed language existed', () => {
    const { ttsProvider: _t, priceAudioIn: _a, replyLanguage: _l, openaiTtsModel: _o, ...old } = DEFAULT_CONFIG;
    const parsed = configSchema.parse({ ...old, ttsProvider: undefined });
    expect(parsed).toMatchObject({ ttsProvider: 'gemini', replyLanguage: 'mix', priceAudioIn: 0.3, openaiTtsModel: 'gpt-4o-mini-tts' });
    expect(configSchema.parse({ ...old, ttsProvider: 'something-old' }).ttsProvider).toBe('gemini');
  });
  it('asks for both languages in mixed mode and Japanese only otherwise', () => {
    const persona = DEFAULT_CONFIG.personas[2];
    expect(buildPrompt({ ...DEFAULT_CONFIG, replyLanguage: 'mix' }, persona, false)).toContain('always starts in Japanese');
    expect(buildPrompt({ ...DEFAULT_CONFIG, replyLanguage: 'ja' }, persona, false)).not.toContain('always starts in Japanese');
  });
});

describe('Supertonic expression tags', () => {
  const supertonic = { ...DEFAULT_CONFIG, ttsProvider: 'supertonic' as const };
  it('teaches the model the tags only while Supertonic voices the replies', () => {
    expect(expressionRule(DEFAULT_CONFIG)).toBe('');
    expect(expressionRule({ ...supertonic, supertonicTags: false })).toBe('');
    const rule = expressionRule(supertonic);
    for (const tag of ['laugh', 'breath', 'sigh', 'surprise', 'scream', 'throatclear', 'sad', 'angry', 'cough', 'yawn']) expect(rule).toContain(`<${tag}>`);
    expect(rule).toContain('In Uzbek sentences use only <laugh>');
    expect(expressionRule({ ...supertonic, supertonicUzTags: [] })).toContain('Never put tags in Uzbek sentences');
    expect(replyFields(DEFAULT_CONFIG)[0].hint).not.toContain('tag');
    expect(replyFields(supertonic)[1].hint).toContain('only <laugh>');
  });
  it('reads old configs with the Supertonic defaults', () => {
    const { supertonicFallback: _f, supertonicVoices: _v, supertonicUzTags: _u, ...old } = DEFAULT_CONFIG;
    expect(configSchema.parse(old)).toMatchObject({ supertonicFallback: 'edge', supertonicUzTags: ['laugh'], supertonicVoices: {} });
    expect(() => configSchema.parse({ ...DEFAULT_CONFIG, supertonicUzTags: ['giggle'] })).toThrow();
    expect(() => configSchema.parse({ ...DEFAULT_CONFIG, supertonicVoices: { angry: { voice: 10, speed: 1 } } })).toThrow();
  });
  it('strips tags for the screen and other voices', () => {
    expect(stripExpressionTags('<sigh> また間違えましたね。 <laugh> Voy bo‘-e !')).toBe('また間違えましたね。 Voy bo‘-e!');
  });
});

describe('mp3Seconds', () => {
  it('adds up the frames after an ID3 tag', () => {
    const id3 = Buffer.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 5, 1, 2, 3, 4, 5]);
    expect(mp3Seconds(Buffer.concat([id3, frame(), frame(), frame()]))).toBeCloseTo(3 * 1152 / 44100, 5);
    expect(mp3Seconds(Buffer.from('not audio'))).toBe(0);
  });
});

describe('speak', () => {
  const voice = { ttsVoice: 'Kore', ttsStyle: 'Warm.' };
  it('gives apps without the Supertonic model the fallback voice, without the tags', async () => {
    mocks.dialogue.mockResolvedValue(Buffer.from('edge'));
    await speak({ ...DEFAULT_CONFIG, ttsProvider: 'supertonic', supertonicFallback: 'edge' }, '<laugh> こんにちは！ <sigh> Salom!', voice);
    expect(mocks.dialogue).toHaveBeenCalledWith('こんにちは！ Salom!', 'ja-JP-NanamiNeural', 'uz-UZ-MadinaNeural', undefined, 1500);
    mocks.google.mockResolvedValue({ buffer: Buffer.from('a'), mimeType: 'audio/mpeg', inputTokens: 1, outputTokens: 1, totalTokens: 2 });
    await speak({ ...DEFAULT_CONFIG, ttsProvider: 'supertonic', supertonicFallback: 'gemini' }, 'はい <laugh> 。', voice);
    expect(mocks.google).toHaveBeenCalledWith('はい。', DEFAULT_CONFIG.ttsModel, 'Kore', 'Warm.');
  });
  it('gives Edge to app versions that cannot use the phone voice', async () => {
    mocks.dialogue.mockResolvedValue(Buffer.from('edge'));
    const result = await speak({ ...DEFAULT_CONFIG, ttsProvider: 'device' }, 'こんにちは', { ttsVoice: 'Puck', ttsStyle: '' });
    expect(result).toMatchObject({ cost: 0, mimeType: 'audio/mpeg' });
    expect(mocks.dialogue).toHaveBeenCalledWith('こんにちは', 'ja-JP-KeitaNeural', 'uz-UZ-SardorNeural', undefined, 1500);
    expect(mocks.google).not.toHaveBeenCalled();
  });
  it('speaks with Edge when Gemini TTS is over its daily limit, but not for the admin preview', async () => {
    const limit = Object.assign(new Error('Google TTS limiti tugadi.'), { statusCode: 429 });
    mocks.google.mockRejectedValue(limit);
    mocks.dialogue.mockResolvedValue(Buffer.from('edge'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const result = await speak({ ...DEFAULT_CONFIG, ttsProvider: 'gemini' }, 'こんにちは', voice);
    expect(result).toMatchObject({ fallback: true, cost: 0, mimeType: 'audio/mpeg' });
    expect(mocks.dialogue).toHaveBeenCalledWith('こんにちは', 'ja-JP-NanamiNeural', 'uz-UZ-MadinaNeural', undefined, 1500);
    await expect(speak({ ...DEFAULT_CONFIG, ttsProvider: 'gemini' }, 'x', voice, { fallback: false })).rejects.toBe(limit);
    mocks.google.mockRejectedValue(Object.assign(new Error('bad'), { statusCode: 502 }));
    // Any failure (here an outage) is covered by Edge too, so the call never goes silent.
    mocks.google.mockRejectedValue(new TypeError('fetch failed'));
    expect(await speak({ ...DEFAULT_CONFIG, ttsProvider: 'gemini' }, 'x', voice)).toMatchObject({ fallback: true });
    // When Edge fails as well, its error is the one reported.
    mocks.dialogue.mockRejectedValue(new Error('edge down'));
    await expect(speak({ ...DEFAULT_CONFIG, ttsProvider: 'gemini' }, 'x', voice)).rejects.toMatchObject({ statusCode: 502 });
  });
  it('uses Gemini prices for Gemini TTS', async () => {
    mocks.google.mockResolvedValue({ buffer: Buffer.from('a'), mimeType: 'audio/mpeg', inputTokens: 100, outputTokens: 1000, totalTokens: 1100 });
    const result = await speak({ ...DEFAULT_CONFIG, ttsProvider: 'gemini' }, 'こんにちは', voice);
    expect(result.cost).toBeCloseTo((100 * 0.5 + 1000 * 6) / 1e6);
  });
  it('voices Edge with native Japanese and Uzbek voices of the character’s gender, one call at a time', async () => {
    let running = 0, most = 0;
    mocks.dialogue.mockImplementation(async () => { running++; most = Math.max(most, running); await new Promise(r => setTimeout(r, 5)); running--; return Buffer.from('mp3'); });
    const config = { ...DEFAULT_CONFIG, ttsProvider: 'edge' as const };
    const results = await Promise.all([speak(config, 'こんにちは。Salom!', voice), speak(config, 'はい', { ttsVoice: 'Charon', ttsStyle: '' })]);
    expect(most).toBe(1);
    expect(mocks.dialogue).toHaveBeenNthCalledWith(1, 'こんにちは。Salom!', 'ja-JP-NanamiNeural', 'uz-UZ-MadinaNeural', undefined, 1500);
    expect(mocks.dialogue).toHaveBeenNthCalledWith(2, 'はい', 'ja-JP-KeitaNeural', 'uz-UZ-SardorNeural', undefined, 1500);
    expect(results[0]).toMatchObject({ mimeType: 'audio/mpeg', cost: 0 });
  });
  it('sends OpenAI the gendered voice and estimates the cost from the audio length', async () => {
    mocks.key.mockResolvedValue({ value: 'sk-test-key' });
    const request = vi.fn().mockResolvedValue(new Response(Buffer.concat(Array.from({ length: 106 }, frame))));
    vi.stubGlobal('fetch', request);
    const result = await speak({ ...DEFAULT_CONFIG, ttsProvider: 'openai' }, 'こんにちは', { ttsVoice: 'Puck', ttsStyle: 'Calm.' });
    const body = JSON.parse(request.mock.calls[0][1].body);
    expect(body).toMatchObject({ model: 'gpt-4o-mini-tts', voice: 'ash', input: 'こんにちは', response_format: 'mp3' });
    expect(request.mock.calls[0][1].headers.Authorization).toBe('Bearer sk-test-key');
    expect(result.outputTokens).toBe(Math.round(106 * 1152 / 44100 * 1250 / 60));
    expect(result.cost).toBeGreaterThan(0);
  });
  it('sends Azure one SSML with each language in its own voice and bills the characters', async () => {
    mocks.key.mockResolvedValue({ value: 'azure-test-key' });
    const request = vi.fn().mockResolvedValue(new Response(Buffer.concat([frame(), frame()])));
    vi.stubGlobal('fetch', request);
    const config = { ...DEFAULT_CONFIG, ttsProvider: 'azure' as const, azureRegion: 'germanywestcentral', azureRate: 0.9 };
    const text = 'こんにちは！ Salom, qalaysiz? <test> & "ok"';
    const result = await speak(config, text, { ttsVoice: 'Kore', ttsStyle: '' });
    const [url, init] = request.mock.calls[0];
    expect(url).toBe('https://germanywestcentral.tts.speech.microsoft.com/cognitiveservices/v1');
    expect(init.headers).toMatchObject({ 'Ocp-Apim-Subscription-Key': 'azure-test-key', 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3' });
    expect(init.body).toBe(azureSsml(config, text, { ttsVoice: 'Kore', ttsStyle: '' }));
    expect(init.body).toContain('<voice name="ja-JP-NanamiNeural"><prosody rate="-10%">こんにちは！</prosody></voice>');
    expect(init.body).toContain('<voice name="uz-UZ-MadinaNeural"><prosody rate="-10%">Salom, qalaysiz? &lt;test&gt; &amp; &quot;ok&quot;</prosody></voice>');
    expect(result).toMatchObject({ mimeType: 'audio/mpeg', cost: text.length * 15 / 1e6 });
    expect(azureSsml({ ...config, azureRate: 1 }, 'はい', { ttsVoice: 'Puck', ttsStyle: '' })).toContain('<voice name="ja-JP-KeitaNeural"><prosody rate="+0%">');
  });
  it('falls back to Edge when the Azure free quota is used up', async () => {
    mocks.key.mockResolvedValue({ value: 'azure-test-key' });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('quota', { status: 429 })));
    mocks.dialogue.mockResolvedValue(Buffer.from('edge'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await speak({ ...DEFAULT_CONFIG, ttsProvider: 'azure' }, 'こんにちは', voice)).toMatchObject({ fallback: true, cost: 0 });
  });
  it('never calls a paid service without its key: the preview shows why, a call speaks with Edge', async () => {
    mocks.key.mockResolvedValue(null);
    const request = vi.fn(); vi.stubGlobal('fetch', request);
    await expect(speak({ ...DEFAULT_CONFIG, ttsProvider: 'elevenlabs' }, 'こんにちは', voice, { fallback: false })).rejects.toMatchObject({ statusCode: 503 });
    mocks.dialogue.mockResolvedValue(Buffer.from('edge'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await speak({ ...DEFAULT_CONFIG, ttsProvider: 'azure' }, 'こんにちは', voice)).toMatchObject({ fallback: true });
    expect(request).not.toHaveBeenCalled();
  });
});
