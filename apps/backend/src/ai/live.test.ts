import { describe, expect, it, vi } from 'vitest';
vi.mock('../lib/prisma', () => ({ default: {} }));
import { buildPrompt, DEFAULT_CONFIG } from './config';
import { closeError, frameText, isLiveUnavailable, livePrompt, Mp3Writer } from './live';

describe('frameText', () => {
  it('reads Google’s JSON from text and binary frames', () => {
    const json = JSON.stringify({ setupComplete: {} });
    expect(frameText(json)).toBe(json);
    expect(frameText(new TextEncoder().encode(json).buffer)).toBe(json);
    expect(frameText(Buffer.from('xx' + json).subarray(2))).toBe(json);
    expect(frameText(new Blob([json]))).toBeNull();
  });
});

describe('closeError', () => {
  it('turns Google’s close reason into a message the admin can act on', () => {
    expect(closeError(1011, 'You exceeded your current quota')).toMatchObject({ statusCode: 429, message: expect.stringContaining('limiti tugadi (You exceeded your current quota)') });
    expect(closeError(1007, 'Request contains an invalid argument.')).toMatchObject({ statusCode: 502, message: expect.stringContaining('invalid argument') });
    expect(closeError(1006, '').message).toBe('Live aloqasi uzildi (1006).');
    expect(isLiveUnavailable(closeError(1006, ''))).toBe(true);
    expect(isLiveUnavailable(new Error('x'))).toBe(false);
  });
});
import { mp3Seconds } from './voices';

describe('Mp3Writer', () => {
  it('turns Live’s 24 kHz PCM, piece by piece, into one valid MP3', () => {
    const writer = new Mp3Writer();
    const pcm = Buffer.alloc(24000 * 2 * 2); // two seconds of 16-bit mono
    for (let i = 0; i < pcm.length / 2; i++) pcm.writeInt16LE(Math.round(Math.sin(i / 10) * 8000), i * 2);
    const parts = [];
    for (let at = 0; at < pcm.length; at += 4801) parts.push(writer.write(pcm.subarray(at, at + 4801))); // odd sizes on purpose
    parts.push(writer.flush());
    const mp3 = Buffer.concat(parts);
    expect(mp3[0]).toBe(0xff);
    expect(mp3Seconds(mp3)).toBeGreaterThan(1.8);
    expect(mp3Seconds(mp3)).toBeLessThan(2.3);
  });
});

describe('livePrompt', () => {
  it('drops the JSON and transcript rules of the text engines', () => {
    const text = buildPrompt(DEFAULT_CONFIG, DEFAULT_CONFIG.personas[2], false);
    expect(text).toContain('Return JSON');
    const live = livePrompt(text);
    expect(live).not.toContain('Return JSON');
    expect(live).not.toContain('For audio:');
    expect(live).toContain('real-time voice call');
    expect(live).toContain('always starts in Japanese');
  });
});
