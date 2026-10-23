import { createHash, createHmac } from 'crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bunnyHlsUrl, bunnyRequest, bunnyUploadCredentials, bunnyVideoReadiness, validBunnyWebhook } from './bunny';

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const id = '657bb740-a71b-4529-a012-528021c31a92';
describe('Bunny private stream adapter', () => {
  it('distinguishes GET Video processing states from webhook event numbers', () => {
    expect(bunnyVideoReadiness(3, 300)).toBe('PROCESSING'); // API: still transcoding, not webhook Finished.
    expect(bunnyVideoReadiness(4, 300)).toBe('READY');
    expect(bunnyVideoReadiness(4, 0)).toBe('PROCESSING');
    expect(bunnyVideoReadiness(6, 300)).toBe('FAILED'); // API: upload failed.
    expect(bunnyVideoReadiness(8, 300)).toBe('PROCESSING'); // JIT playlists are not an upload failure.
  });
  it('issues a bounded video-scoped TUS signature without the API key', () => {
    vi.stubEnv('BUNNY_STREAM_LIBRARY_ID', '133'); vi.stubEnv('BUNNY_STREAM_API_KEY', 'server-secret');
    const proof = bunnyUploadCredentials(id, 1_700_000_000_000);
    expect(proof.expires).toBe(1700003600);
    expect(proof.headers.AuthorizationSignature).toBe(createHash('sha256').update(`133server-secret1700003600${id}`).digest('hex'));
    expect(JSON.stringify(proof)).not.toContain('server-secret');
  });
  it('uses a path token for relative HLS segments and refuses arbitrary hosts/paths', () => {
    vi.stubEnv('BUNNY_STREAM_CDN_HOST', 'course-test.b-cdn.net'); vi.stubEnv('BUNNY_STREAM_TOKEN_KEY', 'cdn-secret');
    const expires = 1700003600, path = `/${id}/`;
    const expected = createHmac('sha256', 'cdn-secret').update(`${path}${expires}token_path=${path}`).digest('base64url');
    expect(bunnyHlsUrl(id, expires)).toBe(`https://course-test.b-cdn.net/bcdn_token=HS256-${expected}&expires=${expires}&token_path=${encodeURIComponent(path)}${path}playlist.m3u8`);
    expect(() => bunnyHlsUrl('../outside', expires)).toThrow('identifikatori');
    vi.stubEnv('BUNNY_STREAM_CDN_HOST', 'attacker.com'); expect(() => bunnyHlsUrl(id, expires)).toThrow('sozlanmagan');
  });
  it('validates exact webhook bytes, algorithm and constant-length signature', () => {
    vi.stubEnv('BUNNY_STREAM_READ_ONLY_KEY', 'readonly-secret');
    const body = Buffer.from('{ "VideoGuid": "example" }');
    const signature = createHmac('sha256', 'readonly-secret').update(body).digest('hex');
    expect(validBunnyWebhook(body, signature, 'v1', 'hmac-sha256')).toBe(true);
    expect(validBunnyWebhook(Buffer.from('{"VideoGuid":"example"}'), signature, 'v1', 'hmac-sha256')).toBe(false);
    expect(validBunnyWebhook(body, signature, 'v2', 'hmac-sha256')).toBe(false);
    expect(validBunnyWebhook(body, 'a', 'v1', 'hmac-sha256')).toBe(false);
  });
  it('uses the fixed provider API and validates ownership of the returned library', async () => {
    vi.stubEnv('BUNNY_STREAM_LIBRARY_ID', '133'); vi.stubEnv('BUNNY_STREAM_API_KEY', 'server-secret');
    const transport = vi.fn().mockResolvedValue(new Response(JSON.stringify({ guid: id, videoLibraryId: 133, status: 3, length: 120 })));
    vi.stubGlobal('fetch', transport);
    expect(await bunnyRequest(id)).toMatchObject({ status: 3, length: 120 });
    expect(transport.mock.calls[0][0]).toBe(`https://video.bunnycdn.com/library/133/videos/${id}`);
    transport.mockResolvedValue(new Response(JSON.stringify({ guid: id, videoLibraryId: 999 })));
    await expect(bunnyRequest(id)).rejects.toMatchObject({ statusCode: 502 });
  });
});
