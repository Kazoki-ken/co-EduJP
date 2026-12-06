import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { canShrink, shrinkForUpload, uploadForm } from './image-upload';

export type CardImageAsset = ImagePicker.ImagePickerAsset;
export const MAX_CARD_IMAGE_BYTES = 10 * 1024 * 1024;

/**
 * Let the learner choose a picture for a flashcard. Returns null when they
 * cancel and throws an error with a readable message when the file cannot be used.
 * The server re-encodes every upload to a small WebP, so the picker only
 * trims the worst of a phone photo before it travels.
 */
export async function pickCardImage(): Promise<CardImageAsset | null> {
  let result: ImagePicker.ImagePickerResult;
  try { result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 }); }
  catch { throw new Error('Rasmni tanlab bo‘lmadi. Qayta urinib ko‘ring.'); }
  if (result.canceled || !result.assets[0]) return null;
  const image = result.assets[0];
  const picked = image.file?.type || image.mimeType || (/\.png$/i.test(image.uri) ? 'image/png' : /\.webp$/i.test(image.uri) ? 'image/webp' : 'image/jpeg');
  // On the phone the picture is shrunk first (PNG/WebP keep transparency as PNG).
  if (canShrink()) {
    try { return { ...image, ...await shrinkForUpload({ ...image, mimeType: picked }, 1280) }; }
    catch { throw new Error('Rasmni tayyorlab bo‘lmadi. Boshqa rasm tanlang.'); }
  }
  const type = image.file?.type || image.mimeType || (/\.png$/i.test(image.uri) ? 'image/png' : /\.webp$/i.test(image.uri) ? 'image/webp' : 'image/jpeg');
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(type)) throw new Error('Rasm PNG, JPG yoki WebP formatida bo‘lsin.');
  if ((image.fileSize ?? image.file?.size ?? 0) > MAX_CARD_IMAGE_BYTES) throw new Error('Rasm 10 MB dan kichik bo‘lsin.');
  return { ...image, mimeType: type };
}

/** Upload a chosen picture and return the url a card can point at. */
export async function uploadCardImage(image: CardImageAsset, name = 'card'): Promise<string> {
  const uploaded = await uploadForm<{ imageUrl: string }>('/library/media', () => {
    const form = new FormData();
    if (Platform.OS === 'web' && image.file) form.append('file', image.file);
    else {
      const type = image.mimeType ?? 'image/jpeg';
      const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
      form.append('file', { uri: image.uri, name: `${name}.${ext}`, type } as unknown as Blob);
    }
    return form;
  });
  return uploaded.imageUrl;
}
