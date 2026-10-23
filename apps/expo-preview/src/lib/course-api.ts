import { api, jsonBody } from './api';
import type { CourseSectionId } from './course-progress';
export type StudySection = Exclude<CourseSectionId, 'exam'>;
export type CourseCompletion = Record<CourseSectionId, boolean>;
export type CourseLesson = { id: string; title: string; subtitle: string; position: number; chapterId: string; unlocked: boolean; percent: number; examAvailable: boolean; completion: CourseCompletion; wordGate: { enabled: boolean; required: number; ready: number; passed: boolean } };
export type CourseCatalog = { id: string; slug: string; title: string; releaseVersion: number; requireWordLevel2: boolean; hasAccess: boolean; expiresAt: string | null; chapters: { id: string; title: string; position: number }[]; lessons: Pick<CourseLesson, 'id' | 'title' | 'subtitle' | 'position' | 'chapterId'>[] };
export type CourseMap = Omit<CourseCatalog, 'lessons' | 'hasAccess' | 'expiresAt'> & { lessons: CourseLesson[] };
export type CourseBlock = { id: string; enabled: boolean; title: string } & ({ type: 'text'; text: string } | { type: 'image' | 'pdf'; assetId: string });
export type LessonDetail = CourseLesson & { courseId: string; version: number; content: { title: string; subtitle: string; topicIds: string[]; sections: Record<StudySection, { title: string; description: string; videoAssetId: string | null; blocks: CourseBlock[] }>; exam: { title: string; minutes: number; questionCount: number } } };
export type Playback = { url: string; headers: Record<string, string>; lease: string; expiresAt: string; duration: number; position: number; watermark: string };
/** Thumbnail shares the existing video-directory token and its expiry. */
export function courseVideoPoster(source: Playback | null) {
  return source?.url.replace(/\/playlist\.m3u8(?=\?|$)/, '/thumbnail.jpg');
}
export type CourseReminder = { enabled: boolean; minuteOfDay: number; timeZone: string; enrolled: boolean; needsDeviceRegistration: boolean };
export type ExamQuestion = { id: string; stem: string; choices: { id: string; text: string }[]; type?: string; instruction?: string; instructionUz?: string; passage?: string; focus?: string; imageAssetId?: string; audioAssetId?: string };
export type ExamAttempt = { id: string; lessonId: string; state: 'ACTIVE' | 'PASSED' | 'FAILED' | 'INTERRUPTED'; number: number; correct: number | null; total: number | null; percent: number; passed: boolean; reason: string | null; startedAt: string; deadlineAt: string; finishedAt: string | null; serverNow: string };
export type ExamPolicy = { failed: number; remaining: number; allowed: boolean; unlockAt: string | null; serverNow: string };
export type ExamInfo = ExamPolicy & { title: string; lessonTitle: string; minutes: number; questionCount: number; available: boolean; passPercent: number };
export type ExamState = Partial<ExamPolicy> & { locked?: boolean; attempt?: ExamAttempt; answers?: Record<string, string | null>; paper?: { title: string; lessonTitle: string; questions: ExamQuestion[] } };
export type ExamReview = ExamState & { title: string; questions: (ExamQuestion & { explanation: string; transcript?: string; chosen: string | null; correctChoiceId: string; isCorrect: boolean })[] };
export const courseApi = {
  catalog: () => api<CourseCatalog>('/courses/n5/catalog'),
  reminder: () => api<CourseReminder>('/courses/n5/reminders'),
  saveReminder: (value: { enabled: boolean; minuteOfDay: number; timeZone: string; expoToken?: string }) => api<CourseReminder>('/courses/n5/reminders', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) }),
  map: () => api<CourseMap>('/courses/n5/map'),
  lesson: (id: string) => api<LessonDetail>(`/courses/n5/lessons/${id}`),
  playback: (id: string, section: StudySection) => api<Playback>(`/courses/n5/lessons/${id}/playback/${section}`, jsonBody({})),
  progress: (lease: string, position: number) => api<{ completed: boolean; section: StudySection }>('/courses/playback/progress', jsonBody({ lease, position })),
  asset: (lessonId: string, assetId: string) => api<{ url: string; expiresAt: string; kind: string }>(`/courses/n5/lessons/${lessonId}/assets/${assetId}/access`, jsonBody({})),
  examAsset: (attemptId: string, assetId: string) => api<{ url: string; expiresAt: string; kind: string }>(`/courses/attempts/${attemptId}/assets/${assetId}/access`, jsonBody({})),
  examInfo: (id: string) => api<ExamInfo>(`/courses/n5/lessons/${id}/exam/info`),
  startExam: (id: string, requestId: string) => api<ExamState>(`/courses/n5/lessons/${id}/exam/start`, jsonBody({ requestId })),
  exam: (id: string) => api<ExamState>(`/courses/attempts/${id}`),
  answers: (id: string, answers: Record<string, string | null>) => api<ExamState>(`/courses/attempts/${id}/answers`, jsonBody({ answers })),
  heartbeat: (id: string) => api<ExamState>(`/courses/attempts/${id}/heartbeat`, jsonBody({})),
  finish: (id: string, answers: Record<string, string | null>) => api<ExamState>(`/courses/attempts/${id}/finish`, jsonBody({ answers })),
  interrupt: (id: string) => api<ExamState>(`/courses/attempts/${id}/interrupt`, { ...jsonBody({}), keepalive: true }),
  review: (id: string) => api<ExamReview>(`/courses/attempts/${id}/review`),
};
