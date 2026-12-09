import { describe, expect, it, vi } from 'vitest';
import { lineProblems, lineWordSchema, parseYoutubeId, playbackFor, reachedCompletion, shortInputProblems, shortInputSchema, toCategory } from './policy';
import { checkYoutube } from './youtube';

const line = (over: Record<string, unknown> = {}) => ({
  startMs: 0, endMs: 3000, jp: 'これ、温めてください', kana: 'これ、あたためてください', romaji: null, uz: 'Buni isitib bering',
  furigana: null, shadowing: true, words: [], ...over,
});

describe('sections', () => {
  it('takes a code or a usual name, and leaves anything else uncategorised', () => {
    expect(toCategory('ANIME')).toBe('ANIME');
    expect(toCategory('food')).toBe('FOOD');
    expect(toCategory('Sayohat')).toBe('TRAVEL');
    expect(toCategory('Musiqa')).toBe('MUSIC');
    expect(toCategory('Kundalik hayot')).toBe('DAILY');
    expect(toCategory('Sport')).toBeNull();
    expect(toCategory('')).toBeNull();
    expect(toCategory(null)).toBeNull();
  });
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
  it('passes the YouTube id and clip window through', () => {
    expect(playbackFor({ externalId: 'dQw4w9WgXcQ', startSec: 5, endSec: 20 })).toEqual({ kind: 'youtube', videoId: 'dQw4w9WgXcQ', start: 5, end: 20 });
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
  it('keeps word times inside the line and pieces apart', () => {
    // 私は名前はサイドです: the second は is its own piece, said word by word.
    const timed = line({
      jp: '私は名前はサイドです', kana: 'わたしはなまえはさいどです', endMs: 4000,
      words: [
        { wordId: 'w-watashi', surface: '私', charStart: 0, charEnd: 1, startMs: 0, endMs: 600 },
        { surface: 'は', charStart: 1, charEnd: 2, note: 'mavzu belgisi', startMs: 600, endMs: 900 },
        { candidateId: 'c-namae', surface: '名前', charStart: 2, charEnd: 4, startMs: 1200, endMs: 1800 },
        { surface: 'は', charStart: 4, charEnd: 5, note: 'mavzu belgisi', startMs: 1800, endMs: 2100 },
        { surface: 'サイド', charStart: 5, charEnd: 8, note: 'ism', startMs: 2500, endMs: 3200 },
      ],
    });
    expect(lineProblems([timed], 10)).toEqual([]);
    const problems = lineProblems([line({
      jp: '私は名前', kana: 'わたしはなまえ', startMs: 1000, endMs: 3000,
      words: [
        { wordId: 'w1', surface: '私は', charStart: 0, charEnd: 2, startMs: 500, endMs: 900 },
        { wordId: 'w2', surface: 'は名', charStart: 1, charEnd: 3 },
        { wordId: 'w3', surface: '名前', charStart: 2, charEnd: 4, startMs: 2000, endMs: 1900 },
      ],
    })], 10).join('\n');
    expect(problems).toMatch(/«私は» vaqti gap vaqtidan/);
    expect(problems).toMatch(/«は名» boshqa so‘z bilan ustma-ust/);
    expect(problems).toMatch(/«名前» vaqtining oxiri/);
  });
});

describe('admin input', () => {
  const base = { provider: 'YOUTUBE', source: 'https://youtu.be/dQw4w9WgXcQ', format: 'VERTICAL', title: 'Konbinida', durationSec: 18, lines: [line()] };
  it('resolves the YouTube id and allows a clip window', () => {
    const input = shortInputSchema.parse({ ...base, startSec: 10, endSec: 28 });
    expect(shortInputProblems(input)).toEqual({ externalId: 'dQw4w9WgXcQ', problems: [] });
  });
  it('refuses other sites, a reversed clip window and an answer outside the choices', () => {
    const input = shortInputSchema.parse({ ...base, source: 'https://vimeo.com/123', startSec: 20, endSec: 10, questions: [{ prompt: 'Nima?', choices: ['a', 'b'], correctIdx: 2 }] });
    const { externalId, problems } = shortInputProblems(input);
    expect(externalId).toBeNull();
    expect(problems).toHaveLength(3);
  });
  it('defaults to Oson, keeps drafts untranslated and checks every question', () => {
    const input = shortInputSchema.parse({ ...base, lines: [line({ uz: undefined })], questions: [
      { prompt: 'Birinchi?', choices: ['a', 'b'], correctIdx: 1, lineIdx: 0 },
      { prompt: 'Ikkinchi?', choices: ['a', 'b'], correctIdx: 0, lineIdx: 4 },
    ] });
    expect(input.difficulty).toBe('EASY');
    expect(input.lines[0].uz).toBe('');
    expect(shortInputProblems(input).problems).toEqual(['2-savol: bunday gap yo‘q.']);
  });
  it('takes only YouTube videos and refuses unknown formats and difficulty', () => {
    expect(shortInputSchema.safeParse({ ...base, provider: 'R2' }).success).toBe(false);
    expect(shortInputSchema.safeParse({ ...base, format: 'AUDIO' }).success).toBe(false);
    expect(shortInputSchema.safeParse({ ...base, difficulty: 'N5' }).success).toBe(false);
  });
  it('links a piece to at most one card; a note or a time alone is allowed', () => {
    const word = { surface: '温めて', charStart: 3, charEnd: 6 };
    expect(lineWordSchema.safeParse({ ...word, wordId: 'w1' }).success).toBe(true);
    expect(lineWordSchema.safeParse({ ...word, candidateId: 'c1' }).success).toBe(true);
    expect(lineWordSchema.safeParse({ ...word, note: 'て-shakl' }).success).toBe(true);
    expect(lineWordSchema.safeParse({ ...word, startMs: 10, endMs: 200 }).success).toBe(true);
    expect(lineWordSchema.safeParse({ ...word, wordId: 'w1', candidateId: 'c1' }).success).toBe(false);
    expect(lineWordSchema.safeParse({ ...word, wordId: 'w1', startMs: 10 }).success).toBe(false);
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
