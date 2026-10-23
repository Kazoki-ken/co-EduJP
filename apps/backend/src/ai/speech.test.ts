import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('./gemini', () => ({ resolveApiKey: async () => 'server-only-key' }));
import { googleSpeech } from './speech';
afterEach(() => vi.unstubAllGlobals());
describe('separate Google text-to-speech tool', () => {
  it('sends exact speech text and character voice, disables storage and returns WAV plus usage', async () => {
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({ steps: [{ type: 'model_output', content: [{ type: 'audio', mime_type: 'audio/wav', data: Buffer.from('RIFF-test-audio').toString('base64') }] }], usage: { total_input_tokens: 10, total_output_tokens: 20, total_tokens: 30 } })));
    vi.stubGlobal('fetch', request);
    const result = await googleSpeech('こんにちは、barakalla!', 'gemini-3.8-flash-lite-tts', 'Charon', 'Stern but kind teacher.');
    expect(result).toMatchObject({ mimeType: 'audio/wav', totalTokens: 30, inputTokens: 10, outputTokens: 20 });
    const options = request.mock.calls[0][1], body = JSON.parse(options.body);
    expect(options.headers['x-goog-api-key']).toBe('server-only-key');
    expect(body.store).toBe(false); expect(body.input[0].content[0].text).toBe('こんにちは、barakalla!');
    expect(body.generation_config.speech_config[0].voice).toBe('Charon');
  });
  it('rejects non-audio results, unsupported formats and provider failures', async () => {
    const request = vi.fn(); vi.stubGlobal('fetch', request);
    for (const body of [{ steps: [] }, { steps: [{ type: 'model_output', content: [{ type: 'audio', mime_type: 'text/html', data: 'YWJj' }] }] }]) {
      request.mockResolvedValueOnce(new Response(JSON.stringify(body)));
      await expect(googleSpeech('hello', 'gemini-3.8-flash-lite-tts', 'Kore', 'calm')).rejects.toMatchObject({ statusCode: 502 });
    }
    request.mockResolvedValueOnce(new Response('never expose server-only-key', { status: 429 }));
    await expect(googleSpeech('hello', 'gemini-3.8-flash-lite-tts', 'Kore', 'calm')).rejects.toMatchObject({ statusCode: 429, message: expect.not.stringContaining('server-only-key') });
  });
});
