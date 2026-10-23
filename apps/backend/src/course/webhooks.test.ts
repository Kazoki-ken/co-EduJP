import { createHmac } from 'crypto';
import express from 'express';
import type { Server } from 'http';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createError, errorHandler } from '../middleware/error.middleware';

const state = vi.hoisted(() => ({ find: vi.fn(), refresh: vi.fn() }));
vi.mock('../lib/prisma', () => ({ default: { courseMediaAsset: { findFirst: state.find } } }));
vi.mock('./media', () => ({ refreshVideoAsset: state.refresh }));
import router from './webhooks';

const videoId = '657bb740-a71b-4529-a012-528021c31a92';
const raw = `{ "VideoLibraryId": 133, "VideoGuid": "${videoId}", "Status": 3 }`;
const signature = (body: string) => createHmac('sha256', 'isolated-webhook-secret').update(body).digest('hex');
let server: Server, base: string;
const send = (body = raw, headers: Record<string, string> = {}) => fetch(base, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-BunnyStream-Signature': signature(body),
    'X-BunnyStream-Signature-Version': 'v1', 'X-BunnyStream-Signature-Algorithm': 'hmac-sha256', ...headers },
  body,
});

beforeAll(async () => {
  const app = express();
  // Match production: signature middleware must receive bytes before the JSON parser.
  app.use('/api/course-webhooks', router);
  app.use(express.json());
  app.use(errorHandler);
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/course-webhooks/bunny`;
});
beforeEach(() => {
  vi.stubEnv('COURSES_ENABLED', 'true');
  vi.stubEnv('BUNNY_STREAM_LIBRARY_ID', '133');
  vi.stubEnv('BUNNY_STREAM_READ_ONLY_KEY', 'isolated-webhook-secret');
  state.find.mockReset().mockResolvedValue({ id: 'isolated-asset' });
  state.refresh.mockReset().mockResolvedValue({ status: 'PROCESSING' });
});
afterEach(() => vi.unstubAllEnvs());
afterAll(async () => { await new Promise<void>(resolve => server.close(() => resolve())); });

describe('Bunny webhook over HTTP', () => {
  it('accepts exact signed bytes and refreshes provider state rather than trusting Finished in the event', async () => {
    const response = await send();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ received: true });
    expect(state.find).toHaveBeenCalledWith({ where: { provider: 'BUNNY', providerId: videoId } });
    expect(state.refresh).toHaveBeenCalledWith('isolated-asset');
    // Duplicate/late events are safe: both re-read current provider state.
    expect((await send()).status).toBe(200);
    expect(state.refresh).toHaveBeenCalledTimes(2);
  });
  it('rejects altered bytes, missing signatures and unsupported signature formats before touching data', async () => {
    expect((await send(raw.replace(': 133', ':133'), { 'X-BunnyStream-Signature': signature(raw) })).status).toBe(401);
    expect((await send(raw, { 'X-BunnyStream-Signature': '' })).status).toBe(401);
    expect((await send(raw, { 'X-BunnyStream-Signature-Version': 'v2' })).status).toBe(401);
    expect((await send(raw, { 'X-BunnyStream-Signature-Algorithm': 'sha256' })).status).toBe(401);
    expect(state.find).not.toHaveBeenCalled(); expect(state.refresh).not.toHaveBeenCalled();
  });
  it('rejects signed malformed content and a different library before touching data', async () => {
    expect((await send('{')).status).toBe(400);
    expect((await send(JSON.stringify({ VideoLibraryId: 133, VideoGuid: '../bad', Status: 3 }))).status).toBe(400);
    expect((await send(raw.replace('133', '999'))).status).toBe(403);
    expect(state.find).not.toHaveBeenCalled();
  });
  it('acknowledges a valid event for an untracked video without creating an asset', async () => {
    state.find.mockResolvedValue(null);
    expect((await send()).status).toBe(200);
    expect(state.refresh).not.toHaveBeenCalled();
  });
  it('returns a retryable failure when current provider state cannot be fetched', async () => {
    state.refresh.mockRejectedValueOnce(createError('Provider unavailable', 502));
    expect((await send()).status).toBe(502);
    expect((await send()).status).toBe(200);
    expect(state.refresh).toHaveBeenCalledTimes(2);
  });
  it('refuses events when disabled or when the server verification key is missing', async () => {
    vi.stubEnv('COURSES_ENABLED', 'false'); expect((await send()).status).toBe(503);
    vi.stubEnv('COURSES_ENABLED', 'true'); vi.stubEnv('BUNNY_STREAM_READ_ONLY_KEY', '');
    expect((await send()).status).toBe(401);
    expect(state.find).not.toHaveBeenCalled();
  });
  it('bounds raw request size and rejects non-JSON payloads', async () => {
    expect((await send(' '.repeat(9000))).status).toBe(413);
    expect((await send(raw, { 'Content-Type': 'text/plain' })).status).toBe(401);
    expect(state.find).not.toHaveBeenCalled();
  });
});
