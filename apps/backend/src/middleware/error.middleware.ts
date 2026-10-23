import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { recordError } from '../services/error-report.service';

export interface AppError extends Error {
  statusCode?: number;
  isOperational?: boolean;
  code?: string;
}

export const createError = (
  message: string,
  statusCode: number,
): AppError => {
  const error: AppError = new Error(message);
  error.statusCode = statusCode;
  error.isOperational = true;
  return error;
};

export const errorHandler = (
  err: AppError,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
): void => {
  // A schema .parse() that throws is bad input from the client, not a server
  // fault: answer 400 with the first problem instead of a generic 500.
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    res.status(400).json({ error: issue?.message ?? 'Noto‘g‘ri ma’lumot yuborildi' });
    return;
  }

  const statusCode = err.statusCode ?? 500;
  const message =
    err.isOperational
      ? err.message
      : process.env.NODE_ENV === 'development'
        ? err.message
        : 'Serverda xatolik yuz berdi. Birozdan keyin qayta urinib ko‘ring.';

  // Server faults land in the admin "Xatolar" page (and the journal), not
  // only in development. Expected 4xx answers are not faults; the test
  // suite triggers 500s on purpose and stays quiet.
  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('💥 Unhandled Error:', err);
    const route = (req as Request & { route?: { path?: string } }).route?.path;
    void recordError({
      source: 'SERVER',
      platform: 'server',
      message: err.message || 'Unknown error',
      stack: err.stack ?? null,
      location: `${req.method} ${route ? req.baseUrl + route : req.path}`,
      userId: (req as Request & { user?: { id?: string } }).user?.id ?? null,
    });
  }

  res.status(statusCode).json({
    error: message,
    ...(err.isOperational && err.code ? { code: err.code } : {}),
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};
