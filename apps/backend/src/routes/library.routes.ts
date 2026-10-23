import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/auth.middleware';
import { requirePremium } from '../middleware/premium.middleware';
import {
  getSummary,
  getBooks,
  postBook,
  patchBook,
  removeBook,
  getTopics,
  postTopic,
  postTopicWithWords,
  patchTopic,
  putTopicWithWords,
  removeTopic,
  getTopicWords,
  postTopicWord,
  patchWord,
  removeWord,
} from '../controllers/library.controller';
import { cardMediaPath, encodeCardImage, MAX_CARD_UPLOAD_BYTES, saveCardImage } from '../services/card-image.service';

const router = Router();

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_CARD_UPLOAD_BYTES },
  fileFilter: (_req, file, cb) => {
    if (['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype)) return cb(null, true);
    cb(new Error('Faqat PNG, JPG yoki WebP rasm yuklash mumkin'));
  },
});

/**
 * "Mening lug'atim" — the learner's own books, topics and words.
 *
 * Every route is scoped to the authenticated user; the service layer re-checks
 * ownership on each id so nothing here can touch another learner's material.
 */
router.use(authenticate);

/** GET /api/library/summary — counts for the library landing screen */
router.get('/summary', getSummary);

/**
 * GET    /api/library/books      — my books
 * POST   /api/library/books      — create a book
 * PATCH  /api/library/books/:id  — rename / re-describe / change visibility
 * DELETE /api/library/books/:id  — delete (its topics survive, unparented)
 */
router.get('/books', getBooks);
router.post('/books', postBook);
router.patch('/books/:id', patchBook);
router.delete('/books/:id', removeBook);

/**
 * GET    /api/library/topics       — my topics (optional ?bookId=)
 * POST   /api/library/topics       — create a topic
 * PATCH  /api/library/topics/:id   — rename / move / change visibility
 * PUT    /api/library/topics/:id/with-words — replace details and cards together
 * DELETE /api/library/topics/:id   — delete, along with its own words
 */
router.get('/topics', getTopics);
router.post('/topics/with-words', postTopicWithWords);
router.post('/topics', postTopic);

/**
 * Card images are private: every request is authenticated and scoped to the
 * uploader. Uploads are re-encoded to small WebP files (see card-image.service).
 */
router.post('/media', requirePremium, imageUpload.single('file'), async (req: Request, res: Response) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'Rasm tanlanmadi' });
    return;
  }
  const ownerId = (req as Request & { user: { id: string } }).user.id;
  const image = await encodeCardImage(file.buffer, file.mimetype);
  res.status(201).json({ imageUrl: await saveCardImage(ownerId, image) });
});

router.get('/media/:filename', (req: Request, res: Response) => {
  const ownerId = (req as Request & { user: { id: string } }).user.id;
  const filePath = cardMediaPath(ownerId, req.params.filename);
  if (!filePath) {
    res.status(404).json({ error: 'Rasm topilmadi' });
    return;
  }
  // A filename never gets different bytes, so the viewer's own cache may keep
  // it for long; "private" stops shared proxies from storing someone's picture.
  res.setHeader('Cache-Control', 'private, max-age=2592000, immutable');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(filePath, { cacheControl: false }, (err) => {
    if (err && !res.headersSent) res.status(404).json({ error: 'Rasm topilmadi' });
  });
});
router.patch('/topics/:id', patchTopic);
router.put('/topics/:id/with-words', putTopicWithWords);
router.delete('/topics/:id', removeTopic);

/**
 * GET  /api/library/topics/:id/words — words in one of my topics
 * POST /api/library/topics/:id/words — add a word to it
 */
router.get('/topics/:id/words', getTopicWords);
router.post('/topics/:id/words', postTopicWord);

/**
 * PATCH  /api/library/words/:id — edit one of my words
 * DELETE /api/library/words/:id — delete it
 */
router.patch('/words/:id', patchWord);
router.delete('/words/:id', removeWord);

router.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Rasm 10 MB dan kichik bo‘lishi kerak' : err.message });
    return;
  }
  if (err instanceof Error && err.message.startsWith('Faqat PNG')) {
    res.status(400).json({ error: err.message });
    return;
  }
  next(err);
});

export default router;
