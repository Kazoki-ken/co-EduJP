import { randomUUID } from 'crypto';
import { existsSync, promises as fs } from 'fs';
import path from 'path';
import sharp from 'sharp';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';

/**
 * Pictures on a learner's own flashcards.
 *
 * Every upload is re-encoded to WebP, scaled down so its longest side is at
 * most CARD_IMAGE_MAX_SIDE and stripped of metadata, so a 6 MB phone photo is
 * stored and served as a ~100 KB file. Older uploads kept their PNG/JPG
 * extension and are still readable.
 *
 * Files live under <root>/<userId>/<uuid>.webp and are only ever served to
 * their uploader. A file is removed as soon as no word points at it any more;
 * the daily sweep catches uploads whose card was never saved.
 */

export const LIBRARY_MEDIA_ROOT = path.resolve(process.env.LIBRARY_MEDIA_ROOT || path.join(process.cwd(), 'uploads', 'library'));
export const MAX_CARD_UPLOAD_BYTES = 10 * 1024 * 1024;
export const CARD_IMAGE_MAX_SIDE = 1080;
const MAX_INPUT_PIXELS = 50_000_000;
const MAX_OUTPUT_BYTES = 400 * 1024;
const MEDIA_PREFIX = '/api/library/media/';
const FILE_PATTERN = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(png|jpg|webp)$/;
export const CARD_IMAGE_URL_PATTERN = /^\/api\/library\/media\/[a-f0-9-]{36}\.(png|jpg|webp)$/;
const ORPHAN_GRACE_MS = 24 * 60 * 60 * 1000;

export function cardMediaPath(userId: string, filename: string): string | null {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(userId) || !FILE_PATTERN.test(filename)) return null;
  const resolved = path.resolve(LIBRARY_MEDIA_ROOT, userId, filename);
  return resolved.startsWith(LIBRARY_MEDIA_ROOT + path.sep) ? resolved : null;
}

const fileForUrl = (userId: string, url: string): string | null =>
  url.startsWith(MEDIA_PREFIX) ? cardMediaPath(userId, url.slice(MEDIA_PREFIX.length)) : null;

/** Throws unless the url names a picture this user uploaded. */
export function assertOwnedCardImage(userId: string, imageUrl?: string | null): void {
  if (!imageUrl) return;
  const file = fileForUrl(userId, imageUrl);
  if (!file || !existsSync(file)) throw createError('Rasm topilmadi yoki sizga tegishli emas', 400);
}

export async function encodeCardImage(buffer: Buffer, mimeType: string): Promise<Buffer> {
  if (buffer.length > MAX_CARD_UPLOAD_BYTES) throw createError('Rasm 10 MB dan kichik bo‘lishi kerak', 413);
  const png = buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpg = buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const webp = buffer.length > 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  if (!(png && mimeType === 'image/png' || jpg && mimeType === 'image/jpeg' || webp && mimeType === 'image/webp')) {
    throw createError('Rasm formati mos kelmadi', 400);
  }
  try {
    // Animated sources keep only their first frame.
    const image = sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'error', sequentialRead: true })
      .rotate()
      .resize(CARD_IMAGE_MAX_SIDE, CARD_IMAGE_MAX_SIDE, { fit: 'inside', withoutEnlargement: true });
    const output = await image.clone().webp({ quality: 78, effort: 4, smartSubsample: true }).timeout({ seconds: 10 }).toBuffer();
    if (output.length <= MAX_OUTPUT_BYTES) return output;
    // Busy photos can stay large at the first quality; one stronger pass is enough.
    return await image.webp({ quality: 60, effort: 4, smartSubsample: true }).timeout({ seconds: 10 }).toBuffer();
  } catch (error) {
    if ((error as { isOperational?: boolean }).isOperational) throw error;
    if ((error as Error).message.includes('pixel limit')) throw createError('Rasm o‘lchami juda katta. Kichikroq rasm tanlang.', 400);
    throw createError('Rasm buzilgan yoki o‘qib bo‘lmadi. Boshqa rasm tanlang.', 400);
  }
}

/** Store an already-encoded picture and return the url a word can point at. */
export async function saveCardImage(userId: string, image: Buffer): Promise<string> {
  const filename = `${randomUUID()}.webp`;
  const file = cardMediaPath(userId, filename);
  if (!file) throw createError('Rasm manzili noto‘g‘ri', 400);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, image, { flag: 'wx', mode: 0o644 });
  return `${MEDIA_PREFIX}${filename}`;
}

/**
 * Delete the given pictures unless some word still points at them. Called
 * after the database change has committed, so a failed save never loses a file.
 */
export async function removeUnusedCardImages(userId: string, urls: Array<string | null | undefined>): Promise<void> {
  const candidates = [...new Set(urls.filter((url): url is string => !!url))];
  if (candidates.length === 0) return;
  try {
    const stillUsed = await prisma.word.findMany({
      where: { imageUrl: { in: candidates } },
      select: { imageUrl: true },
    });
    const keep = new Set(stillUsed.map((word) => word.imageUrl));
    for (const url of candidates) {
      if (keep.has(url)) continue;
      const file = fileForUrl(userId, url);
      if (!file) continue;
      try { await fs.unlink(file); }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
    }
  } catch (error) {
    // The daily sweep retries anything left behind; the user's save already succeeded.
    console.error('[Card images] Cleanup failed:', (error as NodeJS.ErrnoException).code ?? error);
  }
}

/** Remove uploads that no word has pointed at for a day. Returns how many were deleted. */
export async function sweepOrphanCardImages(now = Date.now()): Promise<number> {
  let userDirs: string[];
  try { userDirs = await fs.readdir(LIBRARY_MEDIA_ROOT); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return 0;
    throw error;
  }

  let removed = 0;
  for (const userId of userDirs) {
    const dir = path.join(LIBRARY_MEDIA_ROOT, userId);
    let names: string[];
    try { names = await fs.readdir(dir); }
    catch { continue; }

    const old: Array<{ url: string; file: string }> = [];
    for (const name of names) {
      const file = cardMediaPath(userId, name);
      if (!file) continue;
      const stat = await fs.stat(file).catch(() => null);
      if (stat?.isFile() && now - stat.mtimeMs > ORPHAN_GRACE_MS) old.push({ url: `${MEDIA_PREFIX}${name}`, file });
    }

    for (let start = 0; start < old.length; start += 500) {
      const batch = old.slice(start, start + 500);
      const used = await prisma.word.findMany({
        where: { imageUrl: { in: batch.map((item) => item.url) } },
        select: { imageUrl: true },
      });
      const keep = new Set(used.map((word) => word.imageUrl));
      for (const item of batch) {
        if (keep.has(item.url)) continue;
        try { await fs.unlink(item.file); removed++; }
        catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
      }
    }

    // An emptied folder is removed too; rmdir refuses if anything is left.
    if (names.length > 0 && old.length > 0) await fs.rmdir(dir).catch(() => {});
  }
  return removed;
}
