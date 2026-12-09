import { Router, type Response } from 'express';
import { z } from 'zod';
import { authenticate, optionalAuth, type AuthenticatedRequest } from '../middleware/auth.middleware';
import { createError } from '../middleware/error.middleware';
import * as kanji from './service';

function parse<T extends z.ZodTypeAny>(schema: T, value: unknown): z.infer<T> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw createError(parsed.error.errors[0]?.message ?? 'So‘rov noto‘g‘ri.', 400);
  return parsed.data;
}
const uid = (req: AuthenticatedRequest) => req.user!.id;
const optUid = (req: AuthenticatedRequest) => req.user?.id;

const setSchema = z.object({
  source: z.enum(['saved', 'due', 'level', 'category']).default('saved'),
  value: z.string().max(60).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
const quizSchema = setSchema.extend({ type: z.enum(['reading', 'meaning']).default('reading'), limit: z.coerce.number().int().min(1).max(30).default(10) });
const submitSchema = z.object({
  type: z.enum(['reading', 'meaning']),
  answers: z.array(z.object({ char: z.string().min(1).max(4), answer: z.string().max(80) })).min(1).max(50),
});

/** /api/kanji — reads work signed out (the website's dictionary is public); progress needs an account. */
const router = Router();

router.get('/summary', optionalAuth, async (req: AuthenticatedRequest, res: Response) => { res.json(await kanji.summary(optUid(req))); });
router.get('/levels/:level', optionalAuth, async (req: AuthenticatedRequest, res: Response) => { res.json(await kanji.levelDetail(req.params.level, optUid(req))); });
router.get('/categories/:id', optionalAuth, async (req: AuthenticatedRequest, res: Response) => { res.json(await kanji.categoryDetail(req.params.id, optUid(req))); });
router.get('/search', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const q = parse(z.object({ q: z.string().max(60).default(''), limit: z.coerce.number().int().min(1).max(60).default(30) }), req.query);
  res.json(await kanji.search(q.q, q.limit, optUid(req)));
});
router.get('/lookup', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  res.json(await kanji.lookup(parse(z.object({ text: z.string().max(400) }), req.query).text, optUid(req)));
});

router.get('/saved', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  res.json(await kanji.savedList(uid(req), parse(z.object({ filter: z.enum(['all', 'due', 'new']).default('all') }), req.query).filter));
});
router.get('/set', authenticate, async (req: AuthenticatedRequest, res: Response) => { res.json(await kanji.kanjiSet(uid(req), parse(setSchema, req.query))); });
router.get('/quiz', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  const q = parse(quizSchema, req.query);
  res.json(await kanji.quiz(uid(req), q.type, q));
});
router.post('/quiz/submit', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  const body = parse(submitSchema, req.body);
  res.json(await kanji.submitQuiz(uid(req), body.type, body.answers));
});

router.get('/:char', optionalAuth, async (req: AuthenticatedRequest, res: Response) => { res.json(await kanji.detail(req.params.char, optUid(req))); });
router.post('/:char/practice', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  res.json(await kanji.practice(uid(req), req.params.char, parse(z.object({ mode: z.enum(['guided', 'recall']) }), req.body).mode));
});
// PUT/DELETE, not a toggle: repeating a request changes nothing.
router.put('/:char/save', authenticate, async (req: AuthenticatedRequest, res: Response) => { res.json(await kanji.setSaved(uid(req), req.params.char, true)); });
router.delete('/:char/save', authenticate, async (req: AuthenticatedRequest, res: Response) => { res.json(await kanji.setSaved(uid(req), req.params.char, false)); });

export default router;
