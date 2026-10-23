import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import {
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGETS,
  createReport,
  listReports,
  resolveReport,
} from '../services/report.service';

const CreateReportSchema = z.object({
  targetType: z.enum(REPORT_TARGETS),
  targetId: z.string().min(1).max(64),
  reason: z.enum(REPORT_REASONS),
  details: z.string().max(500, 'Izoh ko‘pi bilan 500 belgi bo‘lsin.').optional().nullable(),
});

/** POST /api/reports — a learner reports a public topic, book, profile or a Sensei AI reply. */
export const postReport = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = CreateReportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }
  const result = await createReport(req.user!.id, parsed.data);
  res.status(result.updated ? 200 : 201).json({ ...result, message: 'Shikoyatingiz yuborildi. Rahmat!' });
};

const ListSchema = z.object({
  status: z.enum([...REPORT_STATUSES, 'ALL']).default('OPEN'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

/** GET /api/admin/reports?status=OPEN|RESOLVED|DISMISSED|ALL */
export const getReports = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = ListSchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }
  res.json(await listReports(parsed.data.status, parsed.data.page, parsed.data.limit));
};

const ResolveSchema = z.object({
  status: z.enum(['RESOLVED', 'DISMISSED']),
  action: z.enum(['NONE', 'HIDE', 'CLEAR_IMAGES']).default('NONE'),
  adminNote: z.string().max(500).optional().nullable(),
});

/** PATCH /api/admin/reports/:id — close a report, optionally acting on the content. */
export const patchReport = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = ResolveSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }
  res.json(await resolveReport(req.user!.id, req.params.id, parsed.data));
};
