import { Upload } from 'tus-js-client';
import { isAxiosError } from 'axios';
import api, { errorMessage } from '@/lib/api';

export class CourseUploadInputError extends Error {}
export const courseUploadErrorMessage = (error: unknown) => error instanceof CourseUploadInputError ? error.message : errorMessage(error);

type Credentials = { assetId: string; endpoint: string; headers: Record<string, string> };
type Resume = Credentials | { assetId: string; completed: true };
/** The same fingerprint is used by the batch queue and a lesson's single-file picker. */
export async function uploadCourseVideo(courseId: string, file: File, signal: AbortSignal, progress: (value: number) => void, created: (assetId: string) => void) {
  if (signal.aborted) throw new DOMException('Yuklash to‘xtatildi.', 'AbortError');
  if (!file.type.startsWith('video/') || file.size > 5 * 1024 * 1024 * 1024 || !file.size) throw new CourseUploadInputError('Bo‘sh bo‘lmagan, 5 GB gacha video fayl tanlang.');
  const storageKey = `edujp.course.upload.${courseId}.${file.name}.${file.size}.${file.lastModified}`;
  let credentials: Credentials | undefined;
  const saved = localStorage.getItem(storageKey);
  if (saved) {
    try {
      const result = (await api.post<Resume>(`/courses/staff/${courseId}/media/${saved}/resign`, undefined, { signal })).data;
      if ('completed' in result) {
        localStorage.removeItem(storageKey); created(result.assetId); progress(100); return result.assetId;
      }
      credentials = result;
    } catch (error) {
      // A timeout, expired login or provider outage must not create a duplicate video.
      if (signal.aborted || !isAxiosError(error) || error.response?.status !== 404) throw error;
      localStorage.removeItem(storageKey);
    }
  }
  // Let the small creation request finish and retain its ID even if Pause is pressed.
  // Cancelling it after Bunny creates the video would lose the resume checkpoint.
  if (!credentials) credentials = (await api.post<Credentials>(`/courses/staff/${courseId}/media/video`, { title: file.name.slice(0, 160) })).data;
  localStorage.setItem(storageKey, credentials.assetId); created(credentials.assetId);
  if (signal.aborted) throw new DOMException('Yuklash to‘xtatildi.', 'AbortError');
  const proof = credentials;
  await new Promise<void>((resolve, reject) => {
    const finish = (error?: unknown) => { signal.removeEventListener('abort', cancel); error ? reject(error) : resolve(); };
    const transfer = new Upload(file, {
      endpoint: proof.endpoint, headers: proof.headers, chunkSize: 5 * 1024 * 1024,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      fingerprint: async () => `${courseId}:${proof.assetId}:${file.name}:${file.size}:${file.lastModified}`,
      metadata: { filetype: file.type, title: file.name }, removeFingerprintOnSuccess: true,
      onProgress: (done, total) => progress(Math.round(done / total * 100)),
      onError: error => finish(error), onSuccess: () => { localStorage.removeItem(storageKey); finish(); },
    });
    const cancel = () => { void transfer.abort().catch(() => {}); finish(new DOMException('Yuklash to‘xtatildi.', 'AbortError')); };
    signal.addEventListener('abort', cancel, { once: true });
    transfer.findPreviousUploads().then(previous => {
      if (signal.aborted) return;
      if (previous.length) transfer.resumeFromPreviousUpload(previous[0]);
      transfer.start();
    }, error => finish(error));
  });
  return credentials.assetId;
}
