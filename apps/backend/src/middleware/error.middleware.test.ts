import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { errorHandler } from './error.middleware';

const response = () => {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  return res;
};

describe('errorHandler', () => {
  it('answers a failed schema parse with 400 and its message, not 500', () => {
    const res = response();
    let error: unknown;
    try { z.object({ name: z.string().min(1, 'Nom kiritilishi shart') }).parse({ name: '' }); } catch (e) { error = e; }

    errorHandler(error as never, {} as never, res as never, vi.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Nom kiritilishi shart' });
  });
});
