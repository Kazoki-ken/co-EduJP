import api from '@/lib/api';

export const CARD_IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp';
const CARD_IMAGE_TYPES = CARD_IMAGE_ACCEPT.split(',');
const MAX_SOURCE_BYTES = 20 * 1024 * 1024;
const MAX_SIDE = 1080;

/** Returns why a chosen file cannot be a card picture, or null when it can. */
export function cardImageError(file: File): string | null {
  if (!CARD_IMAGE_TYPES.includes(file.type)) return 'Rasm PNG, JPG yoki WebP formatida bo‘lsin.';
  if (file.size > MAX_SOURCE_BYTES) return 'Rasm 20 MB dan oshmasin.';
  return null;
}

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * Shrink a picture in the browser so a phone photo uploads in a moment. The
 * server re-encodes every upload to WebP anyway, so whenever shrinking is not
 * possible here the original file is sent unchanged.
 */
async function shrink(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) { bitmap.close(); return file; }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    let blob = await encode(canvas, 'image/webp', 0.82);
    // Older Safari cannot write WebP and hands back a PNG; JPEG is the next
    // best, except for PNGs whose transparency JPEG would paint black.
    if (!blob || blob.type !== 'image/webp') blob = file.type === 'image/png' ? null : await encode(canvas, 'image/jpeg', 0.85);
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

/** Shrink and upload a card picture; returns the url a card can point at. */
export async function uploadCardImage(file: File): Promise<string> {
  const problem = cardImageError(file);
  if (problem) throw new Error(problem);
  const blob = await shrink(file);
  const extension = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
  const form = new FormData();
  form.append('file', blob, `card.${extension}`);
  const { data } = await api.post<{ imageUrl: string }>('/library/media', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.imageUrl;
}
