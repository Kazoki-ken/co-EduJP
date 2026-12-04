import { randomBytes } from 'crypto';
import type { Response } from 'express';

/**
 * One reply's voice as a single, growing MP3 file. The voice service adds
 * sentence after sentence while the model is still answering, and the app's
 * player reads it as one continuous stream: no gap between sentences and no
 * wait for the whole reply.
 *
 * MP3 is a frame format, so pieces from several voice requests join into one
 * valid file. A stream is found by a one-time ticket in its URL, because the
 * players (AVPlayer, <audio>) cannot send an Authorization header everywhere.
 */
type Failure = { status: number; message: string };
export class SpeechStream {
  readonly chunks: Buffer[] = [];
  done = false;
  failure: Failure | null = null;
  private readonly listeners = new Set<() => void>();
  constructor(readonly userId: string, readonly mimeType = 'audio/mpeg') {}
  push(chunk: Buffer) { if (this.done || !chunk.length) return; this.chunks.push(chunk); this.notify(); }
  end() { if (this.done) return; this.done = true; this.notify(); }
  fail(error: unknown) {
    if (this.done) return;
    const e = error as { statusCode?: number; message?: string };
    this.failure = { status: e?.statusCode || 502, message: e?.message || 'Ovoz yaratilmadi.' };
    this.end();
  }
  private notify() { this.listeners.forEach(listener => listener()); }
  /** Sends everything so far, then each new piece, until the stream ends or the client leaves. */
  pipe(res: Response) {
    let sent = 0, open = true;
    const flush = () => {
      if (!open) return;
      if (!res.headersSent) {
        if (!this.chunks.length && this.failure) { res.status(this.failure.status).json({ error: this.failure.message }); finish(); return; }
        if (!this.chunks.length && !this.done) return; // headers wait for the first sound
        res.writeHead(200, { 'Content-Type': this.mimeType, 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
      }
      while (sent < this.chunks.length) res.write(this.chunks[sent++]);
      if (this.done) { res.end(); finish(); }
    };
    const finish = () => { open = false; this.listeners.delete(flush); };
    res.on('close', finish);
    this.listeners.add(flush);
    flush();
  }
}

const STREAM_TTL_MS = 10 * 60000;
const streams = new Map<string, { stream: SpeechStream; expires: number }>();
/** Creates the stream for one reply and the ticket the app plays it by. */
export function openSpeechStream(userId: string): { ticket: string; stream: SpeechStream } {
  const now = Date.now();
  for (const [key, entry] of streams) if (entry.expires < now) streams.delete(key);
  const ticket = randomBytes(24).toString('base64url');
  const stream = new SpeechStream(userId);
  streams.set(ticket, { stream, expires: now + STREAM_TTL_MS });
  return { ticket, stream };
}
export function speechStreamByTicket(ticket: string): SpeechStream | null {
  const entry = streams.get(ticket);
  return entry && entry.expires > Date.now() ? entry.stream : null;
}

/**
 * Cuts a reply arriving piece by piece into sentences: a sentence is handed
 * over as soon as its end mark arrives. Very short bits wait for the next one.
 */
export class SentenceCutter {
  private pending = '';
  constructor(private readonly emit: (sentence: string) => void) {}
  push(text: string) {
    this.pending += text;
    for (;;) {
      // The first end mark (or run of marks) that closes at least a few
      // letters and has text after it: a mark at the very end may still grow ("?!").
      let cut = -1;
      for (const match of this.pending.matchAll(/[。！？!?.\n]+/g)) {
        const end = match.index + match[0].length;
        if (end >= this.pending.length) break;
        if (this.pending.slice(0, end).replace(/[\s。！？!?.]/g, '').length >= 4) { cut = end; break; }
      }
      if (cut < 0) return;
      const sentence = this.pending.slice(0, cut).trim();
      this.pending = this.pending.slice(cut);
      if (sentence) this.emit(sentence);
    }
  }
  finish() { const rest = this.pending.trim(); this.pending = ''; if (rest) this.emit(rest); }
}
