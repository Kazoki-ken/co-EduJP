import { describe, expect, it, vi } from 'vitest';
import { lineProblems, parseYoutubeId, playbackFor, reachedCompletion, shortInputProblems, shortInputSchema } from './policy';
import { checkYoutube } from './youtube';

const line = (over: Record<string, unknown> = {}) => ({
  startMs: 0, endMs: 3000, jp: 'これ、温めてください', kana: 'これ、あたためてください', romaji: null, uz: 'Buni isitib bering',
  furigana: null, shadowing: true, words: [], ...over,
});

describe('YouTube ids', () => {
  it('reads every usual link form and a bare id', () => {
    for (const input of [
      'dQw4w9WgXcQ',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12s',
      'https://youtube.com/shorts/dQw4w9WgXcQ?feature=share',
      'youtu.be/dQw4w9WgXcQ',
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
      'https://www.youtube.com/live/dQw4w9WgXcQ',
    ]) expect(parseYoutubeId(input)).toBe('dQw4w9WgXcQ');
  });
  it('rejects other sites and malformed ids', () => {
    for (const input of ['https://vimeo.com/123', 'https://evil.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com/watch?v=short', '', 'not a link']) {
      expect(parseYoutubeId(input)).toBeNull();
    }
  });
});

describe('playback', () => {
  it('passes YouTube start/end through and builds R2 HLS urls from the base', () => {
    expect(playbackFor({ provider: 'YOUTUBE', externalId: 'dQw4w9WgXcQ', startSec: 5, endSec: 20 }, undefined)).toEqual({ kind: 'youtube', videoId: 'dQw4w9WgXcQ', start: 5, end: 20 });
    expect(playbackFor({ provider: 'R2', externalId: 'shorts/konbini-01', startSec: null, endSec: null }, 'https://v.example.dev/'))
      .toEqual({ kind: 'hls', url: 'https://v.example.dev/shorts/konbini-01/index.m3u8' });
  });
  it('has no R2 playback without a base or with a path escape', () => {
    expect(playbackFor({ provider: 'R2', externalId: 'shorts/a', startSec: null, endSec: null }, undefined)).toBeNull();
    expect(playbackFor({ provider: 'R2', externalId: 'shorts/../x', startSec: null, endSec: null }, 'https://v.example.dev')).toBeNull();
  });
});

describe('subtitle lines', () => {
  it('accepts ordered lines whose words match their characters', () => {
    const lines = [
      line({ words: [{ wordId: 'w1', surface: '温めて', charStart: 3, charEnd: 6 }], furigana: [{ text: 'これ、' }, { text: '温', reading: 'あたた' }, { text: 'めてください' }] }),
      line({ startMs: 3000, endMs: 6000 }),
    ];
    expect(lineProblems(lines, 10)).toEqual([]);
  });
  it('reports overlap, reversed times, word offsets, furigana mismatch and overrun', () => {
    const problems = lineProblems([
      line({ endMs: 4000 }),
      line({ startMs: 3500, endMs: 3000, words: [{ wordId: 'w1', surface: '温める', charStart: 3, charEnd: 6 }], furigana: [{ text: 'これ' }] }),
      line({ startMs: 5000, endMs: 30000 }),
    ], 10);
    expect(problems.join('\n')).toMatch(/2-gap: tugash vaqti/);
    expect(problems.join('\n')).toMatch(/2-gap oldingi gap bilan/);
    expect(problems.join('\n')).toMatch(/«温める» so‘zi/);
    expect(problems.join('\n')).toMatch(/2-gap: furigana/);
    expect(problems.join('\n')).toMatch(/3-gap video davomiyligidan/);
  });
});

describe('admin input', () => {
  const base = { provider: 'YOUTUBE', source: 'https://youtu.be/dQw4w9WgXcQ', format: 'VERTICAL', title: 'Konbinida', durationSec: 18, lines: [line()] };
  it('resolves the YouTube id and allows a clip window', () => {
    const input = shortInputSchema.parse({ ...base, startSec: 10, endSec: 28 });
    expect(shortInputProblems(input)).toEqual({ externalId: 'dQw4w9WgXcQ', problems: [] });
  });
  it('refuses clip windows on R2, bad folders and an answer outside the choices', () => {
    const input = shortInputSchema.parse({ ...base, provider: 'R2', source: '../secret', startSec: 1, question: { prompt: 'Nima?', choices: ['a', 'b'], correctIdx: 2 } });
    const { externalId, problems } = shortInputProblems(input);
    expect(externalId).toBeNull();
    expect(problems).toHaveLength(3);
  });
});

describe('completion', () => {
  it('counts 90% as watched and ignores unknown duration', () => {
    expect(reachedCompletion(16_200, 18)).toBe(true);
    expect(reachedCompletion(16_000, 18)).toBe(false);
    expect(reachedCompletion(99_000, 0)).toBe(false);
  });
});

describe('YouTube embed check', () => {
  const reply = (status: number, body: unknown = {}) => vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
  it('reads title, channel and only i.ytimg.com thumbnails', async () => {
    const result = await checkYoutube('dQw4w9WgXcQ', reply(200, { title: 'Konbini', author_name: 'Kanal', thumbnail_url: 'https://i.ytimg.com/vi/x/hqdefault.jpg' }));
    expect(result).toEqual({ ok: true, title: 'Konbini', channelName: 'Kanal', thumbnailUrl: 'https://i.ytimg.com/vi/x/hqdefault.jpg' });
    const other = await checkYoutube('dQw4w9WgXcQ', reply(200, { title: 'x', thumbnail_url: 'https://evil.example/x.jpg' }));
    expect(other.ok && other.thumbnailUrl).toBeNull();
  });
  it('maps 401 to not embeddable, 404 to not found and network failure to unreachable', async () => {
    expect((await checkYoutube('dQw4w9WgXcQ', reply(401))).ok).toBe(false);
    expect(await checkYoutube('dQw4w9WgXcQ', reply(401))).toMatchObject({ reason: 'NOT_EMBEDDABLE' });
    expect(await checkYoutube('dQw4w9WgXcQ', reply(404))).toMatchObject({ reason: 'NOT_FOUND' });
    const failing = vi.fn(async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    expect(await checkYoutube('dQw4w9WgXcQ', failing)).toMatchObject({ reason: 'UNREACHABLE' });
  });
});
