import api from '@/lib/api';
import { CourseUploadInputError } from './courseVideoUpload';

export type CourseFileKind = 'IMAGE' | 'PDF' | 'AUDIO';
export async function uploadCourseFile(courseId: string, kind: CourseFileKind, file: File, signal: AbortSignal, progress: (percent: number) => void) {
  const limit = kind === 'IMAGE' ? 10 : 30;
  if (!file.size || file.size > limit * 1024 * 1024) throw new CourseUploadInputError(`Bo‘sh bo‘lmagan, ${limit} MB gacha fayl tanlang.`);
  const form = new FormData(); form.append('file', file);
  const { data } = await api.post<{ id: string; kind: CourseFileKind; status: string }>(`/courses/staff/${courseId}/media/upload/${kind}`, form, {
    // Override the API client's JSON default. Axios/browser supplies the multipart boundary.
    headers: { 'Content-Type': undefined }, timeout: 10 * 60_000, signal,
    onUploadProgress: event => { if (event.total) progress(Math.min(99, Math.round(event.loaded / event.total * 100))); },
  });
  progress(100);
  return data;
}
