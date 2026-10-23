import { beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, promises as fs } from 'fs';
import path from 'path';
import sharp from 'sharp';

const state = vi.hoisted(() => {
  const root = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'edujp-card-test-'));
  process.env.LIBRARY_MEDIA_ROOT = root;
  return { root, used: new Set<string>() };
});

vi.mock('../lib/prisma', () => ({
  default: {
    word: {
      findMany: vi.fn(async ({ where }: { where: { imageUrl: { in: string[] } } }) =>
        where.imageUrl.in.filter((url) => state.used.has(url)).map((imageUrl) => ({ imageUrl }))),
    },
  },
}));

import {
  assertOwnedCardImage,
  CARD_IMAGE_MAX_SIDE,
  encodeCardImage,
  removeUnusedCardImages,
  saveCardImage,
  sweepOrphanCardImages,
} from './card-image.service';

const fileOf = (userId: string, url: string) => path.join(state.root, userId, url.split('/').pop()!);

describe('flashcard pictures', () => {
  beforeEach(() => state.used.clear());

  it('re-encodes a large photo to a small WebP without metadata', async () => {
    const photo = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#7A9E5B' } })
      .withExif({ IFD0: { Artist: 'Private artist metadata' } })
      .jpeg({ quality: 95 })
      .toBuffer();

    const output = await encodeCardImage(photo, 'image/jpeg');
    const meta = await sharp(output).metadata();

    expect(meta.format).toBe('webp');
    expect(Math.max(meta.width!, meta.height!)).toBe(CARD_IMAGE_MAX_SIDE);
    expect(meta.exif).toBeUndefined();
    expect(output.length).toBeLessThan(photo.length);
  });

  it('never enlarges a small picture', async () => {
    const icon = await sharp({ create: { width: 200, height: 120, channels: 4, background: '#00000000' } }).png().toBuffer();
    const meta = await sharp(await encodeCardImage(icon, 'image/png')).metadata();
    expect([meta.width, meta.height]).toEqual([200, 120]);
  });

  it('rejects a file whose bytes do not match its declared type', async () => {
    const png = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#fff' } }).png().toBuffer();
    await expect(encodeCardImage(png, 'image/jpeg')).rejects.toMatchObject({ statusCode: 400 });
  });

  it('stores pictures as .webp files the uploader owns', async () => {
    const url = await saveCardImage('user-a', Buffer.from('webp-bytes'));
    expect(url).toMatch(/^\/api\/library\/media\/[a-f0-9-]{36}\.webp$/);
    expect(() => assertOwnedCardImage('user-a', url)).not.toThrow();
    expect(() => assertOwnedCardImage('user-b', url)).toThrow();
  });

  it('deletes a replaced picture only when no word uses it any more', async () => {
    const unused = await saveCardImage('user-a', Buffer.from('a'));
    const stillUsed = await saveCardImage('user-a', Buffer.from('b'));
    state.used.add(stillUsed);

    await removeUnusedCardImages('user-a', [unused, stillUsed, null]);

    expect(existsSync(fileOf('user-a', unused))).toBe(false);
    expect(existsSync(fileOf('user-a', stillUsed))).toBe(true);
  });

  it('sweeps day-old uploads that no word points at, and leaves fresh ones', async () => {
    const orphan = await saveCardImage('user-c', Buffer.from('orphan'));
    const fresh = await saveCardImage('user-c', Buffer.from('fresh'));
    const kept = await saveCardImage('user-c', Buffer.from('kept'));
    state.used.add(kept);
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    await fs.utimes(fileOf('user-c', orphan), twoDaysAgo, twoDaysAgo);
    await fs.utimes(fileOf('user-c', kept), twoDaysAgo, twoDaysAgo);

    const removed = await sweepOrphanCardImages();

    expect(removed).toBeGreaterThanOrEqual(1);
    expect(existsSync(fileOf('user-c', orphan))).toBe(false);
    expect(existsSync(fileOf('user-c', fresh))).toBe(true);
    expect(existsSync(fileOf('user-c', kept))).toBe(true);
  });
});
