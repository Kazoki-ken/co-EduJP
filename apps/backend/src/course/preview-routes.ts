import express, { Router, type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import { z } from 'zod';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.middleware';
import { createError } from '../middleware/error.middleware';
import { authorizePreview, authorizePreviewFile, innerPreviewToken, previewDatabase, previewTokens, startStaffPreview } from './preview';
import { cleanupStaffPreview } from './preview-cleanup';

const router = Router();
const handle = (fn: (req: AuthenticatedRequest, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => { Promise.resolve(fn(req as AuthenticatedRequest, res)).catch(next); };
router.use((_req, res, next) => { res.setHeader('Cache-Control', 'private, no-store'); res.setHeader('X-Robots-Tag', 'noindex, nofollow'); next(); });
router.use('/app', (req, res, next) => {
  const root = process.env.COURSE_PREVIEW_WEB_ROOT;
  if (!root) { next(createError('Sinov ilovasi hali yig‘ilmagan.', 503)); return; }
  // A separate Expo web export; this directory contains no env/config credentials.
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https:; media-src 'self' blob: https:; worker-src 'self' blob:; frame-src 'self' https:; frame-ancestors 'self'");
  express.static(root, { dotfiles: 'deny', index: 'index.html' })(req, res, error => {
    if (error) { next(error); return; }
    if (req.method !== 'GET' || path.extname(req.path)) { next(createError('Sinov resursi topilmadi.', 404)); return; }
    res.sendFile(path.join(root, 'index.html'));
  });
});
router.post('/start/:courseId', authenticate, handle(async (req, res) => res.json(await startStaffPreview(req.user!, z.string().min(1).max(80).parse(req.params.courseId)))));
router.post('/auth/refresh', handle(async (req, res) => {
  const body = z.object({ refreshToken: z.string().max(4000) }).parse(req.body);
  const claims = await authorizePreview(body.refreshToken, 'refresh');
  res.json(previewTokens(claims));
}));
router.delete('/session', handle(async (req, res) => {
  const value = req.headers.authorization;
  if (!value?.startsWith('Bearer ')) throw createError('Sinov ruxsati kerak.', 401);
  const claims = await authorizePreview(value.slice(7), 'refresh');
  await previewDatabase().user.deleteMany({ where: { id: claims.id } });
  await cleanupStaffPreview(previewDatabase());
  res.json({ message: 'Sinov natijalari tozalandi.' });
}));
router.use(handle(async (req, res) => {
  if (req.method === 'GET' && /^\/courses\/files\/[^/]+$/.test(req.path)) {
    await authorizePreviewFile(typeof req.query.ticket === 'string' ? req.query.ticket : '');
  } else {
    const authorization = req.headers.authorization;
    if (!authorization?.startsWith('Bearer ')) throw createError('Admin sinov ruxsati kerak.', 401);
    const claims = await authorizePreview(authorization.slice(7));
    if (req.path === '/auth/logout' && req.method === 'POST') {
      await previewDatabase().user.deleteMany({ where: { id: claims.id } });
      await cleanupStaffPreview(previewDatabase());
      res.json({ message: 'Sinov sessiyasi yopildi.' }); return;
    }
    // Learner APIs only. Staff/upload/payment/account-management APIs are excluded.
    const allowed = (req.method === 'GET' && /^\/auth\/(me|session)$/.test(req.path))
      || /^\/courses\/(n5(?:\/|$)|playback\/progress$|mixed\/finish$|attempts\/)/.test(req.path)
      || /^\/(vocabulary|games|library|books|topics|words|saved-words)(?:\/|$)/.test(req.path)
      || (req.method === 'GET' && /^\/users\/me\/(saved-words|saved-books|saved-topics|progress|badges)$/.test(req.path));
    if (!allowed || !['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) throw createError('Bu amal admin dars sinovida mavjud emas.', 403);
    req.headers.authorization = `Bearer ${innerPreviewToken(claims)}`;
  }
  const target = new URL(`/api${req.url}`, 'http://127.0.0.1:7510');
  if (target.hostname !== '127.0.0.1' || target.port !== '7510' || !target.pathname.startsWith('/api/')) throw createError('Sinov manzili noto‘g‘ri.', 400);
  const response = await fetch(target, { method: req.method, headers: { ...(req.headers.authorization ? { Authorization: req.headers.authorization } : {}), 'Content-Type': 'application/json', 'x-timezone-offset': String(req.headers['x-timezone-offset'] ?? -300), ...(req.headers.range ? { Range: req.headers.range } : {}) }, ...(!['GET', 'HEAD'].includes(req.method) ? { body: JSON.stringify(req.body ?? {}) } : {}), redirect: 'error', signal: AbortSignal.timeout(30_000) });
  res.status(response.status);
  for (const header of ['content-type', 'content-disposition', 'content-range', 'accept-ranges']) { const value = response.headers.get(header); if (value) res.setHeader(header, value); }
  res.send(Buffer.from(await response.arrayBuffer()));
}));
export default router;
