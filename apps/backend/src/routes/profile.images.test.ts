import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import 'express-async-errors';
import type { Server } from 'http';
import { promises as fs } from 'fs';
import path from 'path';
import sharp from 'sharp';

const database = vi.hoisted(() => {
  const root = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'edujp-profile-test-'));
  process.env.PROFILE_MEDIA_ROOT = root;
  const users = new Map<string, { avatarUrl: string | null; coverUrl: string | null; tier: 'FREE' | 'PREMIUM'; premiumUntil: Date | null; profileGifEnabled?: boolean; role?: string }>();
  const user = {
    findUnique: vi.fn(async ({ where }: { where: { id: string } }) => users.get(where.id) ?? null),
    update: vi.fn(async ({ where, data, select }: { where: { id: string }; data: Record<string, unknown>; select?: Record<string, boolean> }) => {
      const updated = { ...users.get(where.id)!, ...data }; users.set(where.id, updated);
      return Object.fromEntries(Object.keys(select ?? updated).map(key => [key, ({ ...updated, id: where.id, username: where.id } as Record<string, unknown>)[key]]));
    }),
  };
  const changes: Record<string, unknown>[] = [];
  const profileGifPermissionChange = { create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { changes.push(data); return data; }), findMany: vi.fn(async () => changes) };
  const tx = { user, profileGifPermissionChange, $queryRaw: vi.fn(async () => []) };
  return { root, users, user, changes, prisma: { user, profileGifPermissionChange, $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)) } };
});
vi.mock('../lib/prisma', () => ({ default: database.prisma }));
vi.mock('../middleware/auth.middleware', () => ({
  authenticate: (req: express.Request & { user?: { id: string } }, res: express.Response, next: express.NextFunction) => {
    const id = req.headers.authorization?.replace('Bearer ', '');
    if (!id || !database.users.has(id)) { res.status(401).json({ error: 'Avval tizimga kiring.' }); return; }
    req.user = { id, role: database.users.get(id)?.role ?? 'USER' } as { id: string }; next();
  },
}));
import router from './profile.routes';
import adminRouter from './profile-gif-admin.routes';
import { errorHandler } from '../middleware/error.middleware';
import { encodeProfileGif, encodeProfileImage, MAX_PROFILE_UPLOAD_BYTES, MAX_PROFILE_GIF_BYTES, profileMediaPath } from '../services/profile-image.service';

let server: Server, base: string, png: Buffer;
async function upload(kind = 'avatar', buffer = png, type = 'image/png', user = 'premium') {
  const form = new FormData(); form.append('file', new Blob([new Uint8Array(buffer)], { type }), '../../untrusted-name.png');
  return fetch(`${base}/images/${kind}`, { method: 'POST', headers: user ? { Authorization: `Bearer ${user}` } : {}, body: form });
}
beforeAll(async () => {
  png = await sharp({ create: { width: 900, height: 750, channels: 3, background: '#C97842' } }).withExif({ IFD0: { Artist: 'Private artist metadata' } }).png().toBuffer();
  const app = express(); app.use(express.json()); app.use('/api/profile', router); app.use('/api/admin', adminRouter); app.use(errorHandler);
  server = app.listen(0, '127.0.0.1'); await new Promise<void>(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/profile`;
});
beforeEach(() => {
  database.users.set('premium', { avatarUrl: null, coverUrl: null, tier: 'PREMIUM', premiumUntil: null });
  database.users.set('free', { avatarUrl: null, coverUrl: null, tier: 'FREE', premiumUntil: null });
  database.users.set('expired', { avatarUrl: null, coverUrl: null, tier: 'PREMIUM', premiumUntil: new Date('2000-01-01') });
  database.users.set('admin', { avatarUrl: null, coverUrl: null, tier: 'FREE', premiumUntil: null, role: 'ADMIN' });
});

async function animatedGif(frames = 3, delay = 100) {
  const pixels = Buffer.alloc(32 * 32 * frames * 3);
  for (let frame = 0; frame < frames; frame++) {
    for (let pixel = frame * 32 * 32 * 3; pixel < (frame + 1) * 32 * 32 * 3; pixel += 3) {
      pixels[pixel] = frame % 2 ? 220 : 20; pixels[pixel + 2] = frame % 2 ? 20 : 220;
    }
  }
  return sharp(pixels, { raw: { width: 32, height: 32 * frames, channels: 3, pageHeight: 32 } }).gif({ delay: Array(frames).fill(delay), loop: 0, keepDuplicateFrames: true }).toBuffer();
}

describe('Admin-approved profile GIFs', () => {
  it('does not grant GIF access through Premium, enforces size, frames, duration and file signature', async () => {
    const gif = await animatedGif();
    expect((await upload('avatar', gif, 'image/gif')).status).toBe(403);
    const commentBlock = Buffer.concat([Buffer.from([255]), Buffer.alloc(255)]);
    const threeMbGif = Buffer.concat([gif.subarray(0, -1), Buffer.from([0x21, 0xfe]), ...Array(12_288).fill(commentBlock), Buffer.from([0, 0x3b])]);
    expect(threeMbGif.length).toBeGreaterThan(3 * 1024 * 1024);
    await expect(encodeProfileGif(threeMbGif, 'avatar')).resolves.toBeInstanceOf(Buffer);
    await expect(encodeProfileGif(Buffer.concat([gif, Buffer.alloc(MAX_PROFILE_GIF_BYTES)]), 'avatar')).rejects.toMatchObject({ statusCode: 413 });
    await expect(encodeProfileGif(png, 'avatar')).rejects.toMatchObject({ statusCode: 400 });
    await expect(encodeProfileGif(await animatedGif(61), 'avatar')).rejects.toMatchObject({ statusCode: 400, message: expect.stringContaining('60 kadr') });
    await expect(encodeProfileGif(await animatedGif(3, 3000), 'avatar')).rejects.toMatchObject({ statusCode: 400, message: expect.stringContaining('8 soniya') });
  });
  it('only allows admins to grant/revoke, preserves animation for free recipients, records history and removes revoked files', async () => {
    const permissionUrl = base.replace('/profile', '/admin') + '/users/free/profile-gif';
    const put = (enabled: boolean, actor: string) => fetch(permissionUrl, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${actor}` }, body: JSON.stringify({ enabled, note: 'Test learning centre' }) });
    expect((await put(true, 'premium')).status).toBe(403);
    expect(database.users.get('free')?.profileGifEnabled).not.toBe(true);
    expect((await put(true, 'admin')).status).toBe(200);
    expect(database.changes.at(-1)).toMatchObject({ userId: 'free', changedById: 'admin', enabled: true, note: 'Test learning centre' });
    const gif = await animatedGif();
    const avatar = await upload('avatar', gif, 'image/gif', 'free'); expect(avatar.status).toBe(201);
    const initial = await avatar.json() as { avatarUrl: string };
    const cover = await upload('cover', gif, 'image/gif', 'free'); expect(cover.status).toBe(201);
    const images = await cover.json() as { avatarUrl: string; coverUrl: string }; expect(images.avatarUrl).toBe(initial.avatarUrl);
    const visible = await fetch(base.replace('/api/profile', '') + images.coverUrl); expect(visible.status).toBe(200); expect(visible.headers.get('content-type')).toContain('image/gif');
    expect(await sharp(Buffer.from(await visible.arrayBuffer()), { animated: true }).metadata()).toMatchObject({ format: 'gif', width: 960, pageHeight: 400, pages: 3 });
    expect((await upload('avatar', png, 'image/png', 'free')).status).toBe(402);
    expect((await put(false, 'admin')).status).toBe(200);
    expect(database.users.get('free')).toMatchObject({ profileGifEnabled: false, avatarUrl: null, coverUrl: null });
    expect(database.changes.at(-1)).toMatchObject({ enabled: false, changedById: 'admin' });
    expect((await fs.readdir(path.join(database.root, 'free'))).filter(file => file.endsWith('.gif'))).toHaveLength(0);
    expect((await fetch(base.replace('/api/profile', '') + images.coverUrl)).status).toBe(404);
    expect((await upload('avatar', gif, 'image/gif', 'free')).status).toBe(402);
  });
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  if (!path.basename(database.root).startsWith('edujp-profile-test-')) throw new Error('Unexpected temporary directory');
  await fs.rm(database.root, { recursive: true, force: true });
});

describe('Premium profile image uploads', () => {
  it('requires authentication and an active Premium grant before reading uploads', async () => {
    expect((await upload('avatar', png, 'image/png', '')).status).toBe(401);
    expect((await upload('avatar', png, 'image/png', 'free')).status).toBe(402);
    expect((await upload('avatar', png, 'image/png', 'expired')).status).toBe(402);
  });
  it('rejects oversized files, MIME spoofing, SVG, and invalid kinds', async () => {
    expect((await upload('avatar', Buffer.alloc(MAX_PROFILE_UPLOAD_BYTES + 1))).status).toBe(413);
    expect((await upload('avatar', png, 'image/jpeg')).status).toBe(400);
    expect((await upload('avatar', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/svg+xml')).status).toBe(400);
    expect((await upload('other')).status).toBe(400);
  });
  it('rejects corrupt data and images with more than 16 million input pixels', async () => {
    await expect(encodeProfileImage(Buffer.from([137,80,78,71,13,10,26,10,0,1,2]), 'image/png', 'avatar')).rejects.toMatchObject({ statusCode:400 });
    const huge = await sharp({ create: { width: 8000, height: 2200, channels: 3, background: 'white' } }).png().toBuffer();
    await expect(encodeProfileImage(huge, 'image/png', 'avatar')).rejects.toMatchObject({ statusCode:400 });
  });
  it('re-encodes to WebP, strips metadata, replaces old files, and preserves the other image', async () => {
    const first = await upload(); expect(first.status).toBe(201);
    const original = await first.json() as { avatarUrl:string; coverUrl:null };
    const firstPath = path.join(database.root, original.avatarUrl.split('/').slice(-2).join('/'));
    const avatar = await sharp(await fs.readFile(firstPath)).metadata();
    expect(avatar).toMatchObject({ format:'webp', width:512, height:512 }); expect(avatar.exif).toBeUndefined();
    const coverResponse = await upload('cover'); expect(coverResponse.status).toBe(201);
    const cover = await coverResponse.json() as { avatarUrl:string; coverUrl:string }; expect(cover.avatarUrl).toBe(original.avatarUrl);
    const coverFile = path.join(database.root, cover.coverUrl.split('/').slice(-2).join('/'));
    expect(await sharp(await fs.readFile(coverFile)).metadata()).toMatchObject({ format:'webp', width:1440, height:600 });
    const replacement = await upload(); const updated = await replacement.json() as { avatarUrl:string; coverUrl:string };
    expect(updated.avatarUrl).not.toBe(original.avatarUrl); expect(updated.coverUrl).toBe(cover.coverUrl);
    await expect(fs.access(firstPath)).rejects.toMatchObject({ code:'ENOENT' });
    expect((await fs.readdir(path.dirname(coverFile))).filter(file=>file.endsWith('.webp'))).toHaveLength(2);
    const visible = await fetch(base.replace('/api/profile','')+updated.avatarUrl);
    expect(visible.status).toBe(200); expect(visible.headers.get('content-type')).toContain('image/webp'); expect(visible.headers.get('x-content-type-options')).toBe('nosniff');
    database.users.get('premium')!.tier = 'FREE';
    const removal = await fetch(`${base}/images/cover`, { method:'DELETE',headers:{Authorization:'Bearer premium'} });
    expect(removal.status).toBe(200); expect(await removal.json()).toEqual({avatarUrl:updated.avatarUrl,coverUrl:null});
    await expect(fs.access(coverFile)).rejects.toMatchObject({ code:'ENOENT' });
  });
  it('never accepts paths outside profile storage and cleans files after a database failure', async () => {
    expect(profileMediaPath('../someone','x.webp')).toBeNull(); expect(profileMediaPath('premium','../../secret')).toBeNull();
    database.user.update.mockRejectedValueOnce(new Error('QA database unavailable'));
    const response=await upload('avatar',png,'image/png','free'); expect(response.status).toBe(402);
    database.users.set('rollback',{avatarUrl:null,coverUrl:null,tier:'PREMIUM',premiumUntil:null});
    expect((await upload('avatar',png,'image/png','rollback')).status).toBe(500);
    expect(await fs.readdir(path.join(database.root,'rollback'))).toEqual([]);
  });
});
