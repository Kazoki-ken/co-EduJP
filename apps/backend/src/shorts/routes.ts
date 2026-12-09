import { Router, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.middleware';
import { requireAdmin } from '../middleware/admin.middleware';
import { createError } from '../middleware/error.middleware';
import * as banners from './banners';
import { applyFile, applySchema, planForAdmin } from './import';
import { feedQuerySchema, progressSchema, reactionSchema, shortInputSchema, SHORT_STATUSES, speakSchema } from './policy';
import { segment, segmentSchema } from './segment';
import * as shorts from './service';
import { checkHeard, speakHeardSchema } from './speak';
import * as words from './words';

function parse<T extends z.ZodTypeAny>(schema: T, value: unknown): z.infer<T> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw createError(parsed.error.errors[0]?.message ?? 'So‘rov noto‘g‘ri.', 400);
  return parsed.data;
}
const uid = (req: AuthenticatedRequest) => req.user!.id;
const page = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(30) });
const range = z.object({ from: z.number().int().min(0).optional(), to: z.number().int().min(0).optional() });
const ids = z.object({ ids: z.string().max(8000).transform(v => v.split(',').filter(Boolean)) });

/** /api/public/shorts — the page a shared link opens on the website; no sign-in. */
export const publicShortsRoutes = Router();
publicShortsRoutes.get('/:id', async (req, res) => { res.json(await shorts.publicShort(req.params.id)); });

/** /api/shorts — learners. */
export const shortsRoutes = Router();
shortsRoutes.use(authenticate);
shortsRoutes.get('/feed', async (req: AuthenticatedRequest, res: Response) => { res.json(await shorts.feed(uid(req), parse(feedQuerySchema, req.query))); });
shortsRoutes.get('/banners', async (_req, res) => { res.json(await banners.liveBanners()); });
shortsRoutes.get('/saved', async (req: AuthenticatedRequest, res: Response) => { res.json(await shorts.savedShorts(uid(req))); });
shortsRoutes.get('/word-states', async (req: AuthenticatedRequest, res: Response) => { res.json(await words.wordStates(uid(req), parse(ids, req.query).ids)); });
shortsRoutes.get('/:id', async (req: AuthenticatedRequest, res: Response) => { res.json(await shorts.getShort(uid(req), req.params.id)); });
shortsRoutes.post('/:id/progress', async (req: AuthenticatedRequest, res: Response) => { res.json(await shorts.saveProgress(uid(req), req.params.id, parse(progressSchema, req.body))); });
shortsRoutes.post('/:id/reaction', async (req: AuthenticatedRequest, res: Response) => { res.json(await shorts.setReaction(uid(req), req.params.id, parse(reactionSchema, req.body))); });
// «Gapirib ko'r»: the phone writes down what it heard; the score is computed here, with no AI call.
shortsRoutes.post('/:id/speak/heard', async (req: AuthenticatedRequest, res: Response) => { res.json(await checkHeard(uid(req), req.params.id, parse(speakHeardSchema, req.body))); });
shortsRoutes.post('/:id/speak', async (req: AuthenticatedRequest, res: Response) => { res.json(await shorts.recordSpeak(uid(req), req.params.id, parse(speakSchema, req.body).score)); });
// PUT, not a toggle: saving the same word twice changes nothing.
shortsRoutes.put('/:id/words/:wordId', async (req: AuthenticatedRequest, res: Response) => { res.json(await words.saveWordFromShort(uid(req), req.params.id, req.params.wordId)); });
shortsRoutes.post('/:id/words/save-all', async (req: AuthenticatedRequest, res: Response) => { res.json(await words.saveAllFromShort(uid(req), req.params.id, parse(range, req.body ?? {}))); });

const adminListSchema = page.extend({ status: z.enum(SHORT_STATUSES).optional() });
const candidateListSchema = page.extend({ status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).default('PENDING') });

/** /api/admin/shorts — content team. */
export const shortsAdminRoutes = Router();
shortsAdminRoutes.use(authenticate, requireAdmin);
shortsAdminRoutes.get('/', async (req, res) => { res.json(await shorts.adminList(parse(adminListSchema, req.query))); });
shortsAdminRoutes.post('/youtube-check', async (req, res) => { res.json(await shorts.youtubePreview(parse(z.object({ source: z.string().min(1).max(300) }), req.body).source)); });

// Video fayli (Claude Code, .claude/skills/video-paket): plan changes nothing; apply writes a DRAFT video
// (or replaces the draft of the same video) and sends words the dictionary lacks to «Yangi so‘zlar».
shortsAdminRoutes.post('/import/plan', async (req, res) => { res.json(await planForAdmin(req.body)); });
shortsAdminRoutes.post('/import/apply', async (req: AuthenticatedRequest, res: Response) => {
  const body = parse(applySchema, req.body);
  res.status(201).json(await applyFile(uid(req), body.file, body.replacePublished));
});

shortsAdminRoutes.get('/banners', async (_req, res) => { res.json(await banners.adminBanners()); });
shortsAdminRoutes.post('/banners', async (req, res) => { res.status(201).json(await banners.createBanner(parse(banners.bannerSchema, req.body))); });
shortsAdminRoutes.put('/banners/:bannerId', async (req, res) => { res.json(await banners.updateBanner(req.params.bannerId, parse(banners.bannerSchema, req.body))); });
shortsAdminRoutes.delete('/banners/:bannerId', async (req, res) => { res.json(await banners.deleteBanner(req.params.bannerId)); });

// «Avtomatik ajratish»: a line split into pieces matched to the dictionary; suggests only.
shortsAdminRoutes.post('/segment', async (req, res) => { res.json(await segment(parse(segmentSchema, req.body))); });
// «Yangi so‘z» in the editor: reuses an existing card or waiting candidate, else creates a candidate.
shortsAdminRoutes.post('/candidates', async (req, res) => { res.status(201).json(await words.quickCandidate(parse(words.quickCandidateSchema, req.body))); });
// The waiting words as a table to fill outside (soz-kartalari skill), and the filled table back.
const wordTable = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
shortsAdminRoutes.get('/candidates/export', async (_req, res) => {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="yangi-sozlar.csv"');
  res.send(await words.candidateExport());
});
shortsAdminRoutes.post('/candidates/import', wordTable.single('file'), async (req: AuthenticatedRequest, res: Response) => {
  if (!req.file) throw createError('Fayl tanlanmagan.', 400);
  res.json(await words.candidateImport(uid(req), req.file.buffer, req.body?.approve === 'true'));
});
shortsAdminRoutes.get('/candidates', async (req, res) => { res.json(await words.candidateList(parse(candidateListSchema, req.query))); });
shortsAdminRoutes.get('/candidates/:candidateId', async (req, res) => { res.json(await words.candidateGet(req.params.candidateId)); });
shortsAdminRoutes.put('/candidates/:candidateId', async (req, res) => { res.json(await words.candidateUpdate(req.params.candidateId, parse(words.wordDataSchema, req.body))); });
shortsAdminRoutes.post('/candidates/:candidateId/approve', async (req: AuthenticatedRequest, res: Response) => { res.json(await words.candidateApprove(uid(req), req.params.candidateId, parse(z.object({ linkWordId: z.string().min(1).max(64).optional() }), req.body ?? {}).linkWordId)); });
shortsAdminRoutes.post('/candidates/:candidateId/reject', async (req, res) => { res.json(await words.candidateReject(req.params.candidateId)); });

shortsAdminRoutes.get('/:id', async (req, res) => { res.json(await shorts.adminGet(req.params.id)); });
shortsAdminRoutes.post('/', async (req: AuthenticatedRequest, res: Response) => { res.status(201).json(await shorts.adminCreate(uid(req), parse(shortInputSchema, req.body))); });
shortsAdminRoutes.put('/:id', async (req, res) => { res.json(await shorts.adminUpdate(req.params.id, parse(shortInputSchema, req.body))); });
shortsAdminRoutes.post('/:id/publish', async (req, res) => { res.json(await shorts.adminPublish(req.params.id)); });
shortsAdminRoutes.post('/:id/unpublish', async (req, res) => { res.json(await shorts.adminUnpublish(req.params.id)); });
shortsAdminRoutes.delete('/:id', async (req, res) => { res.json(await shorts.adminDelete(req.params.id)); });
