import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.middleware';
import prisma from '../lib/prisma';
import { effectiveTier } from '../services/entitlement.service';
import { premiumFeaturesOpen } from '../services/free-launch.service';
import { createError } from '../middleware/error.middleware';
import { changeProfileImage, encodeProfileGif, encodeProfileImage, MAX_PROFILE_UPLOAD_BYTES, profileMediaPath, ProfileImageKind } from '../services/profile-image.service';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PROFILE_UPLOAD_BYTES, files: 1, fields: 0, parts: 2 },
  fileFilter: (_req, file, callback) => {
    if (['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.mimetype)) return callback(null, true);
    callback(createError('Rasm JPG, PNG yoki WebP formatida bo‘lsin.', 400));
  },
});
const imageLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, keyGenerator: req => (req as AuthenticatedRequest).user!.id, message: { error: 'Bir soatda 20 marta rasm yuklash mumkin. Birozdan keyin urinib ko‘ring.' } });
const inFlight = new Set<string>();
const activeWork = new WeakSet<Request>();
const releaseSlots = new WeakMap<Request, () => void>();
const imageSlot = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const id = req.user!.id;
  if (inFlight.has(id) || inFlight.size >= 2) return next(createError('Rasm yuklanmoqda. Birozdan keyin yana urinib ko‘ring.', 429));
  inFlight.add(id);
  let released = false;
  const release = () => { if (!released) { released = true; inFlight.delete(id); releaseSlots.delete(req); } };
  releaseSlots.set(req, release);
  res.once('finish', release);
  // Keep the decoder slot until processing finishes even if a client disconnects.
  res.once('close', () => { if (!activeWork.has(req)) release(); });
  next();
};
const validateKind = (req: Request, _res: Response, next: NextFunction) => {
  if (!['avatar', 'cover'].includes(req.params.kind)) return next(createError('Rasm turi noto‘g‘ri.', 400));
  next();
};
const requireProfileUpload = async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { tier: true, premiumUntil: true, profileGifEnabled: true } });
  if (!user) return next(createError('Foydalanuvchi topilmadi.', 404));
  if (!(await premiumFeaturesOpen(effectiveTier(user) !== 'FREE')) && !user.profileGifEnabled) return next(createError('Profil rasmi uchun Premium yoki GIFga admin ruxsati kerak.', 402));
  next();
};

// Profile photos are intentionally public, just like a public author profile.
router.get('/design-access', authenticate, async (req: AuthenticatedRequest, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { tier: true, premiumUntil: true, profileGifEnabled: true, avatarUrl: true, coverUrl: true } });
  if (!user) throw createError('Foydalanuvchi topilmadi.', 404);
  const isPremium = effectiveTier(user) !== 'FREE';
  // designOpen: pictures are allowed (Premium, or the free launch period).
  res.json({ isPremium, designOpen: await premiumFeaturesOpen(isPremium), profileGifEnabled: user.profileGifEnabled, avatarUrl: user.avatarUrl, coverUrl: user.coverUrl });
});
router.get('/media/:userId/:filename', (req, res) => {
  const file = profileMediaPath(req.params.userId, req.params.filename);
  if (!file) { res.status(404).json({ error: 'Rasm topilmadi.' }); return; }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.type(req.params.filename.endsWith('.gif') ? 'image/gif' : 'image/webp');
  res.sendFile(file, { maxAge: '7d', immutable: true }, error => { if (error && !res.headersSent) res.status(404).json({ error: 'Rasm topilmadi.' }); });
});
router.post('/images/:kind', authenticate, validateKind, requireProfileUpload, imageLimiter, imageSlot, upload.single('file'), async (req: AuthenticatedRequest, res) => {
  activeWork.add(req);
  try {
    if (!req.file) throw createError('Rasm tanlanmadi.', 400);
    const kind = req.params.kind as ProfileImageKind;
    const gif = req.file.mimetype === 'image/gif';
    const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { tier: true, premiumUntil: true, profileGifEnabled: true } });
    if (!user) throw createError('Foydalanuvchi topilmadi.', 404);
    if (gif && !user.profileGifEnabled) throw createError('GIF uchun adminning alohida ruxsati kerak.', 403);
    if (!gif && !(await premiumFeaturesOpen(effectiveTier(user) !== 'FREE'))) throw createError('Oddiy profil rasmi Premium imkoniyati.', 402);
    const image = gif ? await encodeProfileGif(req.file.buffer, kind) : await encodeProfileImage(req.file.buffer, req.file.mimetype, kind);
    res.status(201).json(await changeProfileImage(req.user!.id, kind, image, gif ? 'gif' : 'webp'));
  } finally { activeWork.delete(req); releaseSlots.get(req)?.(); }
});
// Removing an existing photo remains available after Premium expires.
router.delete('/images/:kind', authenticate, validateKind, imageLimiter, imageSlot, async (req: AuthenticatedRequest, res) => {
  activeWork.add(req);
  try { res.json(await changeProfileImage(req.user!.id, req.params.kind as ProfileImageKind, null)); }
  finally { activeWork.delete(req); releaseSlots.get(req)?.(); }
});
router.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (error instanceof multer.MulterError) {
    res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'Har bir rasm ko‘pi bilan 5 MB bo‘lishi mumkin.' : 'Bitta rasmni file maydonida yuboring.' });
    return;
  }
  next(error);
});
export default router;
