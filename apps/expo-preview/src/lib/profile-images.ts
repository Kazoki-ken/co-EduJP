import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Platform } from 'react-native';
import { apiBaseUrl } from './api';
import { canShrink, shrinkForUpload, uploadForm } from './image-upload';

export type ProfileImageKind = 'avatar' | 'cover';
export interface ProfileImages { avatarUrl: string | null; coverUrl: string | null }
export const MAX_PROFILE_IMAGE_BYTES = 5 * 1024 * 1024;
export interface ProfileUploadAsset { uri: string; mimeType?: string | null; file?: File; fileName?: string | null }

export async function pickProfileGif(): Promise<ProfileUploadAsset | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: 'image/gif', multiple: false, copyToCacheDirectory: true, base64: false });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset || !/\.gif$/i.test(asset.name)) throw new Error('GIF fayl tanlang.');
  if ((asset.size ?? asset.file?.size ?? 0) > 4 * 1024 * 1024) throw new Error('GIF ko‘pi bilan 4 MB bo‘lishi mumkin.');
  return { uri: asset.uri, mimeType: 'image/gif', file: asset.file, fileName: asset.name };
}

export function publicProfileImageUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('/api/profile/media/')) return new URL(url, apiBaseUrl()).href;
  return /^https?:\/\//i.test(url) ? url : undefined;
}

export async function pickProfileImage(kind: ProfileImageKind): Promise<ImagePicker.ImagePickerAsset | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: kind === 'avatar', aspect: [1, 1], quality: 0.9, exif: false });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  // On the phone every picture (HEIC and 48 MP photos too) is shrunk to a small JPEG before upload.
  if (canShrink()) {
    try { return { ...asset, ...await shrinkForUpload({ ...asset, mimeType: 'image/jpeg' }, kind === 'avatar' ? 1024 : 2048) }; }
    catch { throw new Error('Rasmni tayyorlab bo‘lmadi. Boshqa rasm tanlang.'); }
  }
  const mimeType = asset.file?.type || asset.mimeType || (/\.png$/i.test(asset.uri) ? 'image/png' : /\.webp$/i.test(asset.uri) ? 'image/webp' : 'image/jpeg');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) throw new Error('Rasm JPG, PNG yoki WebP formatida bo‘lsin.');
  if ((asset.fileSize ?? asset.file?.size ?? 0) > MAX_PROFILE_IMAGE_BYTES) throw new Error('Har bir rasm ko‘pi bilan 5 MB bo‘lishi mumkin.');
  if (asset.width * asset.height > 16_000_000) throw new Error('Rasm ko‘pi bilan 16 megapiksel bo‘lishi mumkin.');
  return { ...asset, mimeType };
}

export async function uploadProfileImage(kind: ProfileImageKind, asset: ProfileUploadAsset): Promise<ProfileImages> {
  return uploadForm<ProfileImages>(`/profile/images/${kind}`, () => {
    const form = new FormData();
    if (Platform.OS === 'web' && asset.file) form.append('file', asset.file);
    else {
      const type = asset.mimeType ?? 'image/jpeg';
      form.append('file', { uri: asset.uri, name: `profile.${type === 'image/gif' ? 'gif' : type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg'}`, type } as unknown as Blob);
    }
    return form;
  });
}
