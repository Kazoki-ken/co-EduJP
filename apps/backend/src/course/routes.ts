import { Router, type Request, type Response, type NextFunction } from 'express';
import { recordStudyDay } from '../services/streak.service';
import { timezoneOffsetOf } from '../utils/timezone';
import { z, ZodError } from 'zod';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { assertCourseStaff } from './service';
import { courseCatalog } from './service';
import { previewQuestionImport, questionTemplate } from './question-import';
import { createVideoUpload, fileAccess, listMedia, playback, playbackProgress, refreshVideoAsset, resignVideoUpload, resolvePrivateFile, staffVideoPreview, uploadPrivateFile } from './media';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.middleware';
import { createError } from '../middleware/error.middleware';
import { assignStaff, assignVideoAssets, listCourseStaff, listDraftRevisions, listStaffCourses, lookupCourseUser, manualUnlock, releaseCourse, removeCourseStaff, restoreDraft, reviewLesson, saveDraft, staffLesson, studentLesson, studentMap, submitLesson, updateWordGate } from './service';
import { grantTrial } from './enrollment';
import { listReleases, restoreRelease } from './releases';
import { examAnswersSchema, examInfo, finishExam, getExamAttempt, heartbeatExam, interruptExam, reviewExam, saveExamAnswers, startExam } from './exam';
import { startCourseMixed, finishCourseMixed } from './mixed';
import { getReminderPreference, queueReleaseNotice, updateReminderPreference } from './notifications';
import { courseBudget } from './budget';

const router = Router();
router.use(rateLimit({ windowMs: 60_000, limit: 5000, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'So‘rovlar juda ko‘p. Birozdan keyin urinib ko‘ring.' } }));
router.use((_req, res, next) => {
  if (process.env.COURSES_ENABLED !== 'true') { res.status(503).json({ error: 'Darslar tizimi hali ishga tushirilmagan.', code: 'COURSES_DISABLED' }); return; }
  if (process.env.AUTH_SINGLE_SESSION_ENABLED !== 'true') { res.status(503).json({ error: 'Kurs sessiya tizimi hali sozlanmagan.', code: 'COURSES_NOT_READY' }); return; }
  next();
});
router.get('/files/:id', (req, res, next) => {
  const ticket = typeof req.query.ticket === 'string' ? req.query.ticket : '';
  if (ticket.length > 4000) { next(createError('Fayl ruxsati noto‘g‘ri.', 400)); return; }
  resolvePrivateFile(req.params.id, ticket).then(file => {
    res.setHeader('Cache-Control', 'private, no-store'); res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline'); res.type(file.mime);
    res.sendFile(file.path, error => { if (error && !res.headersSent) next(createError('Fayl topilmadi.', 404)); });
  }, next);
});
router.use(authenticate);
router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
router.use(rateLimit({ windowMs: 60_000, limit: 180, standardHeaders: 'draft-7', legacyHeaders: false, keyGenerator: req => (req as AuthenticatedRequest).user!.id, message: { error: 'So‘rovlar juda ko‘p. Biroz kuting.' } }));
type Handler = (req: AuthenticatedRequest, res: Response) => Promise<unknown>;
const handle = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req as AuthenticatedRequest, res)).catch(error => {
    next(error instanceof ZodError ? createError(error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join(' '), 400) : error);
  });
};
const reason = z.string().trim().min(5).max(1000);
const id = z.string().min(1).max(80);
const version = z.number().int().positive();
const timezone = (req: Request) => { const value = Number(req.headers['x-timezone-offset'] ?? 0); return Number.isFinite(value) && Math.abs(value) <= 840 ? value : 0; };
const importFile = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 } }).single('file');
const authorizeImport = (req: Request, res: Response, next: NextFunction) => {
  assertCourseStaff(req.params.courseId, (req as AuthenticatedRequest).user!.id, 'edit').then(() => next(), next);
};
const uploadFile = multer({ storage: multer.memoryStorage(), limits: { fileSize: 30 * 1024 * 1024, files: 1, fields: 0 } }).single('file');
router.get('/staff/billing', handle(async (req,res) => res.json(await courseBudget(req.user!.id))));
router.get('/staff/:courseId/media', authorizeImport, handle(async (req, res) => res.json({ assets: await listMedia(req.user!.id, req.params.courseId) })));
router.post('/staff/:courseId/media/video', authorizeImport, handle(async (req, res) => {
  const { title } = z.object({ title: z.string().trim().min(1).max(160) }).strict().parse(req.body);
  res.json(await createVideoUpload(req.user!.id, req.params.courseId, title));
}));
router.post('/staff/:courseId/media/assign', authorizeImport, handle(async (req, res) => {
  const body = z.object({ assignments: z.array(z.object({ lessonId: id, expectedVersion: version, section: z.enum(['vocabulary', 'grammar', 'examples']), assetId: id }).strict()).min(1).max(75), reason }).strict().parse(req.body);
  res.json(await assignVideoAssets(req.user!.id, req.params.courseId, body.assignments, body.reason));
}));
router.post('/staff/:courseId/media/:assetId/resign', authorizeImport, handle(async (req, res) => res.json(await resignVideoUpload(req.user!.id, req.params.courseId, req.params.assetId))));
router.post('/staff/:courseId/media/:assetId/status', authorizeImport, handle(async (req, res) => {
  const assets = await listMedia(req.user!.id, req.params.courseId);
  if (!assets.some(asset => asset.id === req.params.assetId)) throw createError('Fayl kursga tegishli emas.', 404);
  res.json(await refreshVideoAsset(req.params.assetId));
}));
router.post('/staff/:courseId/media/:assetId/preview', authorizeImport, handle(async (req, res) => res.json(await staffVideoPreview(req.user!.id, req.params.courseId, req.params.assetId))));
router.post('/staff/:courseId/media/upload/:kind', authorizeImport, (req, res, next) => {
  if (!['IMAGE', 'PDF', 'AUDIO'].includes(req.params.kind)) { next(createError('Fayl turi noto‘g‘ri.', 400)); return; }
  uploadFile(req, res, error => next(error ? createError('Fayl yuklanmadi; limit 30 MB.', 400) : undefined));
}, handle(async (req, res) => {
  if (!req.file) throw createError('Fayl tanlang.', 400);
  res.json(await uploadPrivateFile(req.user!.id, req.params.courseId, req.params.kind as 'IMAGE' | 'PDF' | 'AUDIO', req.file.buffer, req.file.originalname));
}));
router.post('/staff/:courseId/media/:assetId/access', authorizeImport, handle(async (req, res) => res.json(await fileAccess(req.user!, req.params.courseId, req.params.assetId, 'STAFF'))));
router.post('/:slug/lessons/:lessonId/assets/:assetId/access', handle(async (req, res) => {
  const map = await studentMap(req.user!.id, req.params.slug);
  res.json(await fileAccess(req.user!, map.id, req.params.assetId, 'LESSON', req.params.lessonId));
}));
router.post('/attempts/:id/assets/:assetId/access', handle(async (req, res) => {
  const attempt = await getExamAttempt(req.user!, req.params.id);
  const lesson = await studentLesson(req.user!.id, 'n5', attempt.attempt.lessonId);
  res.json(await fileAccess(req.user!, lesson.courseId, req.params.assetId, 'EXAM', attempt.attempt.lessonId, req.params.id));
}));
router.post('/:slug/lessons/:lessonId/playback/:section', handle(async (req, res) => {
  const section = z.enum(['vocabulary', 'grammar', 'examples']).parse(req.params.section);
  res.json(await playback(req.user!, req.params.slug, req.params.lessonId, section));
}));
router.post('/playback/progress', handle(async (req, res) => {
  const body = z.object({ lease: z.string().max(4000), position: z.number().finite().nonnegative() }).strict().parse(req.body);
  const progress = await playbackProgress(req.user!, body.lease, body.position);
  // Watching a video lesson to the end counts as a study day for the streak.
  if (progress.completed) await recordStudyDay(req.user!.id, timezoneOffsetOf(req));
  res.json(progress);
}));
router.get('/staff/:courseId/questions/template', authorizeImport, handle(async (_req, res) => {
  res.setHeader('Content-Disposition', 'attachment; filename="edujp-course-questions.xlsx"');
  res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').send(questionTemplate());
}));
router.post('/staff/:courseId/questions/preview', authorizeImport, (req, res, next) => {
  importFile(req, res, error => next(error ? createError('Fayl yuklanmadi; limit 5 MB.', 400) : undefined));
}, handle(async (req, res) => {
  if (!req.file) throw createError('Excel faylini tanlang.', 400);
  res.json(previewQuestionImport(req.file.buffer, req.file.originalname));
}));
router.get('/staff/courses', handle(async (req, res) => res.json({ courses: await listStaffCourses(req.user!.id) })));
router.get('/staff/:courseId/user', handle(async (req, res) => {
  const username = z.string().trim().min(1).max(128).parse(req.query.username);
  res.json(await lookupCourseUser(req.user!.id, req.params.courseId, username));
}));
router.get('/staff/:courseId/members', handle(async (req, res) => res.json({ members: await listCourseStaff(req.user!.id, req.params.courseId) })));
router.delete('/staff/:courseId/members/:userId', handle(async (req, res) => {
  const body = z.object({ reason }).strict().parse(req.body);
  res.json(await removeCourseStaff(req.user!.id, req.params.courseId, req.params.userId, body.reason));
}));
router.get('/staff/:courseId/releases', handle(async (req, res) => res.json({ releases: await listReleases(req.user!.id, req.params.courseId) })));
router.post('/staff/:courseId/restore', handle(async (req, res) => {
  const body = z.object({ version, expectedRelease: z.number().int().min(0), reason }).strict().parse(req.body);
  res.json(await restoreRelease(req.user!.id, req.params.courseId, body.version, body.expectedRelease, body.reason));
}));
router.get('/staff/:courseId/lessons/:lessonId', handle(async (req, res) => res.json(await staffLesson(req.user!.id, req.params.courseId, req.params.lessonId))));
router.get('/staff/:courseId/lessons/:lessonId/revisions', handle(async (req, res) => res.json(await listDraftRevisions(req.user!.id, req.params.courseId, req.params.lessonId))));
router.post('/staff/:courseId/lessons/:lessonId/restore', handle(async (req, res) => {
  const body = z.object({ version, expectedVersion: version, reason }).strict().parse(req.body);
  res.json(await restoreDraft(req.user!.id, req.params.courseId, req.params.lessonId, body.version, body.expectedVersion, body.reason));
}));
router.put('/staff/:courseId/lessons/:lessonId', handle(async (req, res) => {
  const body = z.object({ expectedVersion: version, content: z.unknown() }).strict().parse(req.body);
  res.json(await saveDraft(req.user!.id, req.params.courseId, req.params.lessonId, body.expectedVersion, body.content));
}));
router.post('/staff/:courseId/lessons/:lessonId/submit', handle(async (req, res) => {
  const body = z.object({ expectedVersion: version }).strict().parse(req.body);
  res.json(await submitLesson(req.user!.id, req.params.courseId, req.params.lessonId, body.expectedVersion));
}));
router.post('/staff/:courseId/lessons/:lessonId/review', handle(async (req, res) => {
  const body = z.object({ expectedVersion: version, approve: z.boolean(), reason }).strict().parse(req.body);
  res.json(await reviewLesson(req.user!.id, req.params.courseId, req.params.lessonId, body.expectedVersion, body.approve, body.reason));
}));
router.post('/staff/:courseId/release', handle(async (req, res) => {
  const body = z.object({ expectedRelease: z.number().int().min(0), reason }).strict().parse(req.body);
  res.json(await releaseCourse(req.user!.id, req.params.courseId, body.expectedRelease, body.reason));
}));
router.post('/staff/:courseId/notify-release', handle(async (req, res) => {
  const body = z.object({ releaseVersion: version, reason }).strict().parse(req.body);
  res.json(await queueReleaseNotice(req.user!.id, req.params.courseId, body.releaseVersion, body.reason));
}));
router.patch('/staff/:courseId/settings', handle(async (req, res) => {
  const body = z.object({ requireWordLevel2: z.boolean(), reason }).strict().parse(req.body);
  res.json(await updateWordGate(req.user!.id, req.params.courseId, body.requireWordLevel2, body.reason));
}));
router.put('/staff/:courseId/members/:userId', handle(async (req, res) => {
  const body = z.object({ role: z.enum(['OPERATOR', 'REVIEWER']), reason }).strict().parse(req.body);
  res.json(await assignStaff(req.user!.id, req.params.courseId, req.params.userId, body.role, body.reason));
}));
router.post('/staff/:courseId/unlock', handle(async (req, res) => {
  const body = z.object({ lessonId: id, studentId: id, reason }).strict().parse(req.body);
  res.json(await manualUnlock(req.user!.id, req.params.courseId, body.lessonId, body.studentId, body.reason));
}));
router.post('/staff/:courseId/trial', handle(async (req, res) => {
  const body = z.object({ studentId: id, days: z.number().int().min(1).max(14), requestId: z.string().uuid(), reason }).strict().parse(req.body);
  res.json(await grantTrial(req.user!.id, req.params.courseId, body.studentId, body.days, body.requestId, body.reason));
}));
router.get('/:slug/catalog', handle(async (req, res) => res.json(await courseCatalog(req.user!.id, req.params.slug))));
router.get('/:slug/reminders', handle(async (req, res) => res.json(await getReminderPreference(req.user!, req.params.slug))));
router.put('/:slug/reminders', handle(async (req, res) => {
  const body = z.object({ enabled: z.boolean(), minuteOfDay: z.number().int().min(0).max(1439), timeZone: z.string().min(1).max(80), expoToken: z.string().max(256).optional() }).strict().parse(req.body);
  res.json(await updateReminderPreference(req.user!, req.params.slug, body));
}));
router.get('/:slug/map', handle(async (req, res) => res.json(await studentMap(req.user!.id, req.params.slug))));
router.post('/:slug/lessons/:lessonId/mixed/start', handle(async (req, res) => res.json(await startCourseMixed(req.user!, req.params.slug, req.params.lessonId, timezone(req)))));
router.post('/mixed/finish', handle(async (req, res) => {
  const body = z.object({ sessionId: id, answers: z.array(z.object({ wordId: id, answer: z.string().max(4000), roundIndex: z.number().int().nonnegative().optional() }).strict()).max(400) }).strict().parse(req.body);
  res.json(await finishCourseMixed(req.user!, body, timezone(req)));
}));
router.get('/:slug/lessons/:lessonId/exam/info', handle(async (req, res) => res.json(await examInfo(req.user!.id, req.params.slug, req.params.lessonId))));
router.post('/:slug/lessons/:lessonId/exam/start', handle(async (req, res) => {
  const { requestId } = z.object({ requestId: z.string().uuid() }).strict().parse(req.body);
  res.json(await startExam(req.user!, req.params.slug, req.params.lessonId, requestId));
}));
router.get('/attempts/:id', handle(async (req, res) => res.json(await getExamAttempt(req.user!, req.params.id))));
router.post('/attempts/:id/answers', handle(async (req, res) => res.json(await saveExamAnswers(req.user!, req.params.id, examAnswersSchema.parse(req.body.answers)))));
router.post('/attempts/:id/heartbeat', handle(async (req, res) => res.json(await heartbeatExam(req.user!, req.params.id))));
router.post('/attempts/:id/finish', handle(async (req, res) => {
  const result = await finishExam(req.user!, req.params.id, examAnswersSchema.parse(req.body.answers));
  await recordStudyDay(req.user!.id, timezoneOffsetOf(req));
  res.json(result);
}));
router.post('/attempts/:id/interrupt', handle(async (req, res) => res.json(await interruptExam(req.user!, req.params.id))));
router.get('/attempts/:id/review', handle(async (req, res) => res.json(await reviewExam(req.user!, req.params.id))));
router.get('/:slug/lessons/:lessonId', handle(async (req, res) => res.json(await studentLesson(req.user!.id, req.params.slug, req.params.lessonId))));
export default router;
