import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';
import sharp from 'sharp';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { effectiveTier } from './entitlement.service';
import { premiumFeaturesOpen } from './free-launch.service';

export type ProfileImageKind = 'avatar' | 'cover';
export const PROFILE_MEDIA_ROOT = path.resolve(process.env.PROFILE_MEDIA_ROOT || path.join(process.cwd(), 'uploads', 'profiles'));
export const MAX_PROFILE_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_PROFILE_GIF_BYTES = 4 * 1024 * 1024;
export const PROFILE_GIF_LIMITS = { maxFrames: 60, maxDurationMs: 8000, maxPixels: 24_000_000, avatar: { width: 384, height: 384, bytes: 1024 * 1024 }, cover: { width: 960, height: 400, bytes: MAX_PROFILE_GIF_BYTES } } as const;
export const PROFILE_IMAGE_LIMITS = { avatar: { width: 512, height: 512, bytes: 512 * 1024 }, cover: { width: 1440, height: 600, bytes: 1024 * 1024 } } as const;
const MAX_INPUT_PIXELS = 16_000_000;
const MEDIA_PREFIX = '/api/profile/media/';
const FILE_PATTERN = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(webp|gif)$/;

export function profileMediaPath(userId: string, filename: string): string | null {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(userId) || !FILE_PATTERN.test(filename)) return null;
  const resolved = path.resolve(PROFILE_MEDIA_ROOT, userId, filename);
  return resolved.startsWith(PROFILE_MEDIA_ROOT + path.sep) ? resolved : null;
}

export async function removeOwnedProfileImage(userId: string, url: string | null) {
  const prefix = `${MEDIA_PREFIX}${userId}/`;
  if (!url?.startsWith(prefix)) return;
  const file = profileMediaPath(userId, url.slice(prefix.length));
  if (!file) return;
  try { await fs.unlink(file); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') console.error('Profile image cleanup failed', (error as NodeJS.ErrnoException).code); }
}

export async function encodeProfileGif(buffer: Buffer, kind: ProfileImageKind): Promise<Buffer> {
  if (buffer.length > MAX_PROFILE_GIF_BYTES) throw createError('GIF ko‘pi bilan 4 MB bo‘lishi mumkin.', 413);
  if (!['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6))) throw createError('Haqiqiy GIF fayl tanlang.', 400);
  try {
    const image = sharp(buffer, { animated: true, limitInputPixels: PROFILE_GIF_LIMITS.maxPixels, failOn: 'warning' });
    const metadata = await image.metadata();
    const frames = metadata.pages ?? 1, height = metadata.pageHeight ?? metadata.height ?? 0;
    if (metadata.format !== 'gif' || !metadata.width || !height || metadata.width * height * frames > PROFILE_GIF_LIMITS.maxPixels) throw createError('GIF o‘lchami juda katta. Kichikroq GIF tanlang.', 400);
    if (frames > PROFILE_GIF_LIMITS.maxFrames) throw createError('GIF ko‘pi bilan 60 kadr bo‘lsin.', 400);
    const delays = Array.from({ length: frames }, (_, i) => Math.max(50, metadata.delay?.[i] ?? 100));
    if (delays.reduce((sum, delay) => sum + delay, 0) > PROFILE_GIF_LIMITS.maxDurationMs) throw createError('GIFning bir aylanishi ko‘pi bilan 8 soniya bo‘lsin.', 400);
    const limits = PROFILE_GIF_LIMITS[kind];
    const output = await image.resize(limits.width, limits.height, { fit: 'cover', position: 'centre' }).gif({ colours: 128, effort: 3, dither: 0.2, loop: 0, delay: delays }).timeout({ seconds: 8 }).toBuffer();
    if (output.length > limits.bytes) throw createError('GIFni yetarlicha siqib bo‘lmadi. Kichikroq GIF tanlang.', 400);
    return output;
  } catch (error) {
    if ((error as { isOperational?: boolean }).isOperational) throw error;
    throw createError('GIF buzilgan yoki o‘lchami juda katta. Boshqa GIF tanlang.', 400);
  }
}

export async function encodeProfileImage(buffer: Buffer, mimeType: string, kind: ProfileImageKind): Promise<Buffer> {
  if (buffer.length > MAX_PROFILE_UPLOAD_BYTES) throw createError('Har bir rasm ko‘pi bilan 5 MB bo‘lishi mumkin.', 413);
  const png = buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpg = buffer.length > 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
  const webp = buffer.length > 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  if (!(png && mimeType === 'image/png' || jpg && mimeType === 'image/jpeg' || webp && mimeType === 'image/webp')) throw createError('Faqat haqiqiy JPG, PNG yoki WebP rasm tanlang.', 400);
  if (png || webp) {
    for (let offset = png ? 8 : 12; offset + 8 <= buffer.length;) {
      const length = png ? buffer.readUInt32BE(offset) : buffer.readUInt32LE(offset + 4);
      const chunk = buffer.toString('ascii', offset + (png ? 4 : 0), offset + (png ? 8 : 4));
      if (['acTL', 'ANIM', 'ANMF'].includes(chunk)) throw createError('Animatsiyali rasm qabul qilinmaydi.', 400);
      const next = offset + (png ? 12 + length : 8 + length + (length % 2));
      if (next <= offset || next > buffer.length) break;
      offset = next;
    }
  }
  const limits = PROFILE_IMAGE_LIMITS[kind];
  try {
    const image = sharp(buffer, { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'warning', sequentialRead: true });
    const metadata = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(metadata.format ?? '') || (metadata.pages ?? 1) !== 1) throw createError('Animatsiyali rasm qabul qilinmaydi.', 400);
    if (!metadata.width || !metadata.height || metadata.width * metadata.height > MAX_INPUT_PIXELS) throw createError('Rasm ko‘pi bilan 16 megapiksel bo‘lishi mumkin.', 400);
    const output = await image.rotate().resize(limits.width, limits.height, { fit: 'cover', position: 'centre' }).webp({ quality: 82, effort: 3 }).timeout({ seconds: 8 }).toBuffer();
    if (output.length > limits.bytes) throw createError('Bu rasmni siqib bo‘lmadi. Soddaroq yoki kichikroq rasm tanlang.', 400);
    return output;
  } catch (error) {
    if ((error as { isOperational?: boolean }).isOperational) throw error;
    if ((error as Error).message.includes('pixel limit')) throw createError('Rasm ko‘pi bilan 16 megapiksel bo‘lishi mumkin.', 400);
    throw createError('Rasm buzilgan yoki o‘qib bo‘lmadi. Boshqa rasm tanlang.', 400);
  }
}

/** A database row lock serializes changes even if the backend has several workers. */
export async function changeProfileImage(userId: string, kind: ProfileImageKind, image: Buffer | null, format: 'webp' | 'gif' = 'webp') {
  const field = kind === 'avatar' ? 'avatarUrl' : 'coverUrl';
  const filename = image ? `${randomUUID()}.${format}` : null;
  const url = filename ? `${MEDIA_PREFIX}${userId}/${filename}` : null;
  const file = filename ? profileMediaPath(userId, filename) : null;
  if (image && !file) throw createError('Profil manzili noto‘g‘ri.', 400);
  let previous: string | null = null;
  try {
    const result = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
      const user = await tx.user.findUnique({ where: { id: userId }, select: { avatarUrl: true, coverUrl: true, tier: true, premiumUntil: true, profileGifEnabled: true } });
      if (!user) throw createError('Foydalanuvchi topilmadi.', 404);
      if (image && format === 'gif' && !user.profileGifEnabled) throw createError('GIF uchun adminning alohida ruxsati kerak.', 403);
      if (image && format !== 'gif' && !(await premiumFeaturesOpen(effectiveTier(user) !== 'FREE'))) throw createError('Profil rasmini o‘zgartirish Premium imkoniyati.', 402);
      previous = user[field];
      if (image && file) {
        await fs.mkdir(path.dirname(file), { recursive: true });
        await fs.writeFile(file, image, { flag: 'wx', mode: 0o644 });
      }
      return tx.user.update({ where: { id: userId }, data: { [field]: url }, select: { avatarUrl: true, coverUrl: true } });
    }, { timeout: 10_000 });
    await removeOwnedProfileImage(userId, previous);
    return result;
  } catch (error) {
    // A failed database write must not leave an unreferenced upload behind.
    if (url) await removeOwnedProfileImage(userId, url);
    throw error;
  }
}
