import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('../lib/prisma', () => ({ default: { siteConfiguration: { findUnique: vi.fn() } } }));
import { generateReply } from './gemini';
import { audioMime } from './service';
import { buildPrompt, DEFAULT_CONFIG, periodStart } from './config';

afterEach(() => vi.unstubAllGlobals());
describe('Gemini audio adapter', () => {
  const args = { key: 'test-key', model: 'gemini-2.5-flash', prompt: 'tutor', contents: [{ role: 'user' as const, parts: [{ text: 'hello' }] }], maxTokens: 1024 };
  const response = (patch = {}) => new Response(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ transcript: '', reply: 'こんにちは！' }) }] } }], usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 50, totalTokenCount: 150 }, ...patch }), { status: 200 });
  it('sends a server-held key and text-only structured output to the Google REST API', async () => {
    const request = vi.fn().mockResolvedValue(response()); vi.stubGlobal('fetch', request);
    expect(await generateReply(args)).toMatchObject({ reply: 'こんにちは！', totalTokens: 150 });
    expect(request.mock.calls[0][0]).toContain('generativelanguage.googleapis.com');
    const options = request.mock.calls[0][1]; expect(options.headers['x-goog-api-key']).toBe('test-key');
    const body = JSON.parse(options.body); expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.generationConfig.thinkingConfig.thinkingBudget).toBe(0);
  });
  it('counts input before capped requests and rejects insufficient budgets', async () => {
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({ totalTokens: 1000 })));
    vi.stubGlobal('fetch', request);
    await expect(generateReply({ ...args, remainingTokens: 1100 })).rejects.toMatchObject({ statusCode: 429 });
    expect(request).toHaveBeenCalledTimes(1); expect(request.mock.calls[0][0]).toContain(':countTokens');
    request.mockReset().mockResolvedValueOnce(new Response(JSON.stringify({ totalTokens: 1000 }))).mockResolvedValueOnce(response());
    await generateReply({ ...args, remainingTokens: 1500 });
    expect(JSON.parse(request.mock.calls[1][1].body).generationConfig.maxOutputTokens).toBe(500);
  });
  it('rejects empty, malformed, blocked, truncated and quota failures without leaking secrets', async () => {
    const request = vi.fn(); vi.stubGlobal('fetch', request);
    for (const candidate of [[], [{ finishReason: 'MAX_TOKENS' }], [{ finishReason: 'SAFETY' }], [{ finishReason: 'STOP', content: { parts: [{ text: '{bad json' }] } }]]) {
      request.mockResolvedValueOnce(response({ candidates: candidate }));
      await expect(generateReply(args)).rejects.toMatchObject({ statusCode: 502 });
    }
    request.mockResolvedValueOnce(new Response('test-key must never escape', { status: 429 }));
    await expect(generateReply(args)).rejects.toMatchObject({ statusCode: 429, message: expect.not.stringContaining('test-key') });
  });
  it('checks audio bytes instead of trusting a file extension', () => {
    expect(audioMime(Buffer.from('1a45dfa300', 'hex'))).toBe('audio/webm');
    expect(audioMime(Buffer.from('00000018667479704d3441', 'hex'))).toBe('audio/mp4');
    expect(() => audioMime(Buffer.from('<script>not audio</script>'))).toThrow();
  });
  it('keeps standard/adult prompts distinct and uses Tashkent budget boundaries', () => {
    expect(buildPrompt(DEFAULT_CONFIG, DEFAULT_CONFIG.personas[0], false)).toContain('Standard mode');
    expect(buildPrompt(DEFAULT_CONFIG, DEFAULT_CONFIG.personas[0], true)).toContain('self-declared 18+');
    expect(periodStart('day', new Date('2026-10-16T20:00:00Z')).toISOString()).toBe('2026-10-16T19:00:00.000Z');
    expect(periodStart('week', new Date('2026-10-16T10:00:00Z')).toISOString()).toBe('2026-10-11T19:00:00.000Z');
    expect(periodStart('month', new Date('2026-10-16T10:00:00Z')).toISOString()).toBe('2026-09-30T19:00:00.000Z');
  });
});
