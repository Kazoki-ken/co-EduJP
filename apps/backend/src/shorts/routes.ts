import { Router, type Response } from 'express';
import { z } from 'zod';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.middleware';
import { requireAdmin } from '../middleware/admin.middleware';
import { createError } from '../middleware/error.middleware';
import { feedQuerySchema, progressSchema, reactionSchema, shortInputSchema, SHORT_STATUSES, speakSchema } from './policy';
import * as shorts from './service';

function parse<T extends z.ZodTypeAny>(schema: T, value: unknown): z.infer<T> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw createError(parsed.error.errors[0]?.message ?? 'So‘rov noto‘g‘ri.', 400);
  return parsed.data;
}
const uid = (req: AuthenticatedRequest) => req.user!.id;

/** /api/shorts — learners. */
export const shortsRoutes = Router();
shortsRoutes.use(authenticate);
shortsRoutes.get('/feed', async (req: AuthenticatedRequest, res: Response) => { res.json(await shorts.feed(uid(req), parse(feedQuerySchema, req.query))); });
shortsRoutes.get('/saved', async (req: AuthenticatedRequest, res: Response) => { res.json(await shorts.savedShorts(uid(req))); });
shortsRoutes.get('/:id', async (req: AuthenticatedRequest, res: Response) => { res.json(await shorts.getShort(uid(req), req.params.id)); });
shortsRoutes.post('/:id/progress', async (req: AuthenticatedRequest, res: Response) => { res.json(await shorts.saveProgress(uid(req), req.params.id, parse(progressSchema, req.body))); });
shortsRoutes.post('/:id/reaction', async (req: AuthenticatedRequest, res: Response) => { res.json(await shorts.setReaction(uid(req), req.params.id, parse(reactionSchema, req.body))); });
shortsRoutes.post('/:id/speak', async (req: AuthenticatedRequest, res: Response) => { res.json(await shorts.recordSpeak(uid(req), req.params.id, parse(speakSchema, req.body).score)); });

const adminListSchema = z.object({
  status: z.enum(SHORT_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

/** /api/admin/shorts — content team. */
export const shortsAdminRoutes = Router();
shortsAdminRoutes.use(authenticate, requireAdmin);
shortsAdminRoutes.get('/', async (req, res) => { res.json(await shorts.adminList(parse(adminListSchema, req.query))); });
shortsAdminRoutes.post('/youtube-check', async (req, res) => { res.json(await shorts.youtubePreview(parse(z.object({ source: z.string().min(1).max(300) }), req.body).source)); });
shortsAdminRoutes.get('/:id', async (req, res) => { res.json(await shorts.adminGet(req.params.id)); });
shortsAdminRoutes.post('/', async (req: AuthenticatedRequest, res: Response) => { res.status(201).json(await shorts.adminCreate(uid(req), parse(shortInputSchema, req.body))); });
shortsAdminRoutes.put('/:id', async (req, res) => { res.json(await shorts.adminUpdate(req.params.id, parse(shortInputSchema, req.body))); });
shortsAdminRoutes.post('/:id/publish', async (req, res) => { res.json(await shorts.adminPublish(req.params.id)); });
shortsAdminRoutes.post('/:id/unpublish', async (req, res) => { res.json(await shorts.adminUnpublish(req.params.id)); });
shortsAdminRoutes.delete('/:id', async (req, res) => { res.json(await shorts.adminDelete(req.params.id)); });
