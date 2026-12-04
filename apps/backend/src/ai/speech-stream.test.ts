import { EventEmitter } from 'events';
import { describe, expect, it } from 'vitest';
import { ReplyStream } from './gemini';
import { SentenceCutter, SpeechStream, openSpeechStream, speechStreamByTicket } from './speech-stream';

describe('ReplyStream', () => {
  it('pulls the reply out of JSON as it arrives, escapes included', () => {
    const stream = new ReplyStream(); let out = '';
    for (const piece of ['{ "re', 'ply": "こんに', 'ちは！\\n今日は\\"', '何\\u3092', '\\', 'u52c9強?", "transcript": "x" }']) out += stream.push(piece);
    expect(out).toBe('こんにちは！\n今日は"何を勉強?');
    expect(stream.done).toBe(true);
  });
  it('reads the Japanese field, then the Uzbek one, joined by a space', () => {
    const stream = new ReplyStream(['japanese', 'uzbek']); let out = '';
    for (const piece of ['{"japanese": "学校は', 'どうでしたか？", "uz', 'bek": "Maktab qanday', ' o‘tdi?", "transcript": ""}']) out += stream.push(piece);
    expect(out).toBe('学校はどうでしたか？ Maktab qanday o‘tdi?');
    expect(stream.done).toBe(true);
  });
});

describe('SentenceCutter', () => {
  const cut = (pieces: string[]) => { const out: string[] = []; const c = new SentenceCutter(s => out.push(s)); pieces.forEach(p => c.push(p)); c.finish(); return out; };
  it('hands over each sentence as soon as the next one starts', () => {
    const out: string[] = []; const c = new SentenceCutter(s => out.push(s));
    c.push('こんにちは！今日'); expect(out).toEqual(['こんにちは！']);
    c.push('は何を勉強しましたか？ Bugun'); expect(out).toEqual(['こんにちは！', '今日は何を勉強しましたか？']);
    c.push(' nima qildingiz?'); c.finish();
    expect(out).toEqual(['こんにちは！', '今日は何を勉強しましたか？', 'Bugun nima qildingiz?']);
  });
  it('keeps a very short bit with the sentence after it and waits for a mark run to end', () => {
    expect(cut(['はい。', 'ラーメンが好きです?', '!', ' Yaxshi.'])).toEqual(['はい。ラーメンが好きです?!', 'Yaxshi.']);
  });
});

class FakeResponse extends EventEmitter {
  headersSent = false; statusCode = 200; body: Buffer[] = []; ended = false; json: unknown;
  writeHead(code: number) { this.statusCode = code; this.headersSent = true; return this; }
  status(code: number) { this.statusCode = code; return this; }
  write(chunk: Buffer) { this.body.push(chunk); return true; }
  end() { this.ended = true; return this; }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  jsonBody(v: unknown) { this.json = v; this.headersSent = true; this.ended = true; return this as any; }
}
const response = () => { const r = new FakeResponse(); (r as unknown as { json: (v: unknown) => unknown }).json = (v: unknown) => r.jsonBody(v); return r; };

describe('SpeechStream', () => {
  it('replays what was said so far to a late listener, then follows to the end', () => {
    const stream = new SpeechStream('u1');
    const early = response(); stream.pipe(early as never);
    expect(early.headersSent).toBe(false); // waits for the first sound
    stream.push(Buffer.from('a'));
    const late = response(); stream.pipe(late as never);
    stream.push(Buffer.from('b')); stream.end();
    for (const r of [early, late]) { expect(r.statusCode).toBe(200); expect(Buffer.concat(r.body).toString()).toBe('ab'); expect(r.ended).toBe(true); }
  });
  it('answers with the error when it fails before any sound', () => {
    const stream = new SpeechStream('u1'); const r = response(); stream.pipe(r as never);
    stream.fail({ statusCode: 429, message: 'limit' });
    expect(r.statusCode).toBe(429); expect(r.json).toEqual({ error: 'limit' });
  });
  it('is found by its ticket only', () => {
    const { ticket, stream } = openSpeechStream('u1');
    expect(ticket.length).toBeGreaterThanOrEqual(32);
    expect(speechStreamByTicket(ticket)).toBe(stream);
    expect(speechStreamByTicket('nope')).toBeNull();
  });
});
