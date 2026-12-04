import 'express-async-errors';
import express from 'express';
import type { AddressInfo } from 'net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const sendTurn = vi.hoisted(() => vi.fn(async () => ({ id: 'turn-1', speechParts: 2 })));
vi.mock('../middleware/auth.middleware', () => ({ authenticate: (req: { user?: unknown }, _res: unknown, next: () => void) => { req.user = { id: 'user-1' }; next(); } }));
vi.mock('../middleware/admin.middleware', () => ({ requireAdmin: (_req: unknown, _res: unknown, next: () => void) => next() }));
const saved = vi.hoisted(() => ({ config: null as string | null }));
vi.mock('../lib/prisma', () => ({ default: { siteConfiguration: { findUnique: async ({ where }: { where: { key: string } }) => where.key === 'sensei_ai_v2' && saved.config ? { value: saved.config } : null } } }));
vi.mock('./companions', () => ({}));
vi.mock('./service', async () => ({ ...(await vi.importActual<typeof import('./service')>('./service')), sendTurn }));
import router from './routes';
import { DEFAULT_CONFIG } from './config';

let base = '';
let server: ReturnType<express.Express['listen']>;
beforeAll(async () => {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use('/api/ai', router);
  app.use((error: { statusCode?: number; message: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => { res.status(error.statusCode || 500).json({ error: error.message }); });
  server = app.listen(0); await new Promise(r => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/ai`;
});
afterAll(() => { server.close(); });

/** A minimal M4A: its "ftyp" box is what audioMime recognises. */
const m4a = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypM4A '), Buffer.alloc(64)]);
const requestId = '5f0c8f8e-2b1a-4c7e-9d3e-1a2b3c4d5e6f';

describe('POST /sessions/:id/audio', () => {
  it('takes the phone recording as base64 JSON', async () => {
    const response = await fetch(`${base}/sessions/s1/audio`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-speech-parts': '1' }, body: JSON.stringify({ requestId, audio: m4a.toString('base64') }) });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id: 'turn-1' });
    expect(sendTurn).toHaveBeenCalledWith('user-1', 's1', requestId, undefined, { buffer: m4a, mimeType: 'audio/mp4' }, true);
  });
  it('still takes a multipart file (web)', async () => {
    const form = new FormData(); form.append('requestId', requestId); form.append('audio', new Blob([m4a]), 'voice.m4a');
    const response = await fetch(`${base}/sessions/s1/audio`, { method: 'POST', body: form });
    expect(response.status).toBe(200);
    expect(sendTurn).toHaveBeenLastCalledWith('user-1', 's1', requestId, undefined, { buffer: m4a, mimeType: 'audio/mp4' }, false);
  });
  it('refuses JSON without audio or with extra fields', async () => {
    for (const body of [{ requestId }, { requestId, audio: m4a.toString('base64'), extra: 1 }]) {
      const response = await fetch(`${base}/sessions/s1/audio`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      expect(response.status).toBe(400);
    }
  });
  it('asks for text only when the admin picked the phone voice and the app can do it', async () => {
    saved.config = JSON.stringify({ ...DEFAULT_CONFIG, ttsProvider: 'device' });
    try {
      const body = JSON.stringify({ requestId, audio: m4a.toString('base64') });
      await fetch(`${base}/sessions/s1/audio`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-speech-parts': '1', 'x-speech-device': '1' }, body });
      expect(sendTurn).toHaveBeenLastCalledWith('user-1', 's1', requestId, undefined, { buffer: m4a, mimeType: 'audio/mp4' }, false, 'device');
      // An older app (no x-speech-device) still gets audio.
      await fetch(`${base}/sessions/s1/audio`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-speech-parts': '1' }, body });
      expect(sendTurn).toHaveBeenLastCalledWith('user-1', 's1', requestId, undefined, { buffer: m4a, mimeType: 'audio/mp4' }, true);
    } finally { saved.config = null; }
  });
  it('asks for Supertonic text only from an app that has the model ready', async () => {
    saved.config = JSON.stringify({ ...DEFAULT_CONFIG, ttsProvider: 'supertonic' });
    try {
      const body = JSON.stringify({ requestId, audio: m4a.toString('base64') });
      await fetch(`${base}/sessions/s1/audio`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-speech-parts': '1', 'x-speech-device': '1', 'x-speech-supertonic': '1' }, body });
      expect(sendTurn).toHaveBeenLastCalledWith('user-1', 's1', requestId, undefined, { buffer: m4a, mimeType: 'audio/mp4' }, false, 'supertonic');
      // Build 15 (phone voice only) and apps still downloading the model get the server's fallback voice.
      await fetch(`${base}/sessions/s1/audio`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-speech-parts': '1', 'x-speech-device': '1' }, body });
      expect(sendTurn).toHaveBeenLastCalledWith('user-1', 's1', requestId, undefined, { buffer: m4a, mimeType: 'audio/mp4' }, true);
    } finally { saved.config = null; }
  });
});
