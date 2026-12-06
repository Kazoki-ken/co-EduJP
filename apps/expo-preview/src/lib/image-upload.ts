import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import { api, ApiError } from './api';

/**
 * Phone photos are large (12–48 MP, 3–10 MB, sometimes HEIC). Sent as they
 * are, they hit the size and megapixel limits, take longer than the request
 * timeout on a mobile network, and can outrun the server's 8 s encode limit.
 * So every picture is shrunk on the phone first: at most `maxSide` px on its
 * longer side, re-encoded as JPEG (PNG when it may be transparent). The server
 * still makes its own small WebP from it.
 */
export type UploadImage = { uri: string; mimeType: string; width: number; height: number };

export async function shrinkForUpload(asset: { uri: string; mimeType?: string | null; width: number; height: number }, maxSide: number): Promise<UploadImage> {
  const transparent = asset.mimeType === 'image/png' || asset.mimeType === 'image/webp';
  const scale = Math.min(1, maxSide / Math.max(asset.width || maxSide, asset.height || maxSide));
  const context = ImageManipulator.manipulate(asset.uri);
  if (scale < 1) context.resize(asset.width >= asset.height ? { width: Math.round(asset.width * scale), height: null } : { width: null, height: Math.round(asset.height * scale) });
  const image = await context.renderAsync();
  try {
    const saved = await image.saveAsync({ format: transparent ? SaveFormat.PNG : SaveFormat.JPEG, compress: 0.82 });
    return { uri: saved.uri, width: saved.width, height: saved.height, mimeType: transparent ? 'image/png' : 'image/jpeg' };
  } finally {
    context.release(); image.release();
  }
}

/** Uploads a form with a longer timeout than ordinary requests, trying once more if the network dropped. */
export async function uploadForm<T>(path: string, makeForm: () => FormData): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await api<T>(path, { method: 'POST', body: makeForm(), timeoutMs: 60_000 });
    } catch (error) {
      const network = error instanceof ApiError && error.status === 0;
      if (!network || attempt >= 1) throw network ? new ApiError('Rasm yuklanmadi: internet aloqasi uzildi. Qayta urinib ko‘ring.', 0) : error;
    }
  }
}

export const canShrink = () => Platform.OS !== 'web';
