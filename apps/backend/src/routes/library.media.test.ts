import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import express from 'express';
import 'express-async-errors';
import type { Server } from 'http';
import { promises as fs } from 'fs';
import path from 'path';
import sharp from 'sharp';

const state = vi.hoisted(() => {
  const root = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'edujp-library-media-test-'));
  process.env.LIBRARY_MEDIA_ROOT = root;
  return { root };
});

vi.mock('../lib/prisma', () => ({ default: {} }));
vi.mock('../middleware/auth.middleware', () => ({
  authenticate: (req: express.Request & { user?: { id: string } }, res: express.Response, next: express.NextFunction) => {
    const id = req.headers.authorization?.replace('Bearer ', '');
    if (!id) { res.status(401).json({ error: 'Avval tizimga kiring.' }); return; }
    req.user = { id }; next();
  },
}));
vi.mock('../middleware/premium.middleware', () => ({
  requirePremium: (req: express.Request & { user?: { id: string } }, res: express.Response, next: express.NextFunction) => {
    if (req.user?.id !== 'premium') { res.status(402).json({ error: 'Premium kerak' }); return; }
    next();
  },
}));

import router from './library.routes';
import { errorHandler } from '../middleware/error.middleware';

let server: Server, base: string;
const upload = (buffer: Buffer, type: string, user = 'premium') => {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(buffer)], { type }), 'photo');
  return fetch(`${base}/media`, { method: 'POST', headers: { Authorization: `Bearer ${user}` }, body: form });
};

beforeAll(async () => {
  const app = express();
  app.use('/api/library', router);
  app.use(errorHandler);
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/library`;
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  if (!path.basename(state.root).startsWith('edujp-library-media-test-')) throw new Error('Unexpected temporary directory');
  await fs.rm(state.root, { recursive: true, force: true });
});

describe('flashcard picture upload', () => {
  it('stores a phone-sized JPG as a small WebP and serves it privately with a long cache', async () => {
    const photo = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: '#C97842' } }).jpeg({ quality: 95 }).toBuffer();

    const response = await upload(photo, 'image/jpeg');
    expect(response.status).toBe(201);
    const { imageUrl } = await response.json() as { imageUrl: string };
    expect(imageUrl).toMatch(/^\/api\/library\/media\/[a-f0-9-]{36}\.webp$/);

    const served = await fetch(`${base}/media/${imageUrl.split('/').pop()}`, { headers: { Authorization: 'Bearer premium' } });
    expect(served.status).toBe(200);
    expect(served.headers.get('content-type')).toContain('image/webp');
    expect(served.headers.get('cache-control')).toBe('private, max-age=2592000, immutable');
    const meta = await sharp(Buffer.from(await served.arrayBuffer())).metadata();
    expect(meta).toMatchObject({ format: 'webp', width: 1080, height: 810 });

    // Someone else asking for the same filename finds nothing.
    const stranger = await fetch(`${base}/media/${imageUrl.split('/').pop()}`, { headers: { Authorization: 'Bearer other' } });
    expect(stranger.status).toBe(404);
  });

  it('accepts photos up to 10 MB and refuses larger ones and free accounts', async () => {
    const jpg = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#fff' } }).jpeg().toBuffer();
    expect((await upload(jpg, 'image/jpeg', 'free')).status).toBe(402);
    expect((await upload(Buffer.concat([jpg, Buffer.alloc(11 * 1024 * 1024)]), 'image/jpeg')).status).toBe(400);
    expect((await upload(Buffer.from('not an image at all'), 'image/png')).status).toBe(400);
  });
});
