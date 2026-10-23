import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { ERROR_SOURCES, deleteResolvedErrors, listErrors, setErrorResolved } from '../services/error-report.service';

const ListSchema = z.object({
  status: z.enum(['OPEN', 'RESOLVED', 'ALL']).default('OPEN'),
  source: z.enum(ERROR_SOURCES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

/** GET /api/admin/errors?status=OPEN|RESOLVED|ALL&source=WEB|APP|SERVER */
export const getErrors = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = ListSchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }
  res.json(await listErrors(parsed.data));
};

/** PATCH /api/admin/errors/:id — { resolved: boolean } */
export const patchError = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const parsed = z.object({ resolved: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }
  res.json(await setErrorResolved(req.params.id, parsed.data.resolved));
};

/** DELETE /api/admin/errors/resolved — clears the "Hal qilingan" list. */
export const clearResolvedErrors = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { count } = await deleteResolvedErrors();
  res.json({ deleted: count });
};
