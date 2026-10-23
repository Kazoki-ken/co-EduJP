import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';
import { assertLoginSession, singleSessionEnabled } from '../services/single-session.service';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string | null;
    username: string;
    role: string;
    sessionId?: string;
  };
}

export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token =
      authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      res.status(401).json({ error: 'Avval tizimga kiring.' });
      return;
    }

    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret) throw new Error('JWT_ACCESS_SECRET not configured');

    const decoded = jwt.verify(token, secret) as {
      id: string;
      sid?: string;
      email: string;
      username: string;
      role: string;
    };

    // Verify user still exists in DB
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, email: true, username: true, role: true },
    });

    if (!user) {
      res.status(401).json({ error: 'Foydalanuvchi topilmadi.' });
      return;
    }

    if (singleSessionEnabled()) await assertLoginSession(user.id, decoded.sid);
    req.user = { ...user, sessionId: decoded.sid };
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      res.status(401).json({ error: 'Sessiya muddati tugadi. Qayta kiring.' });
      return;
    }
    if (err instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ error: 'Sessiya yaroqsiz. Qayta kiring.' });
      return;
    }
    next(err);
  }
};

/**
 * Optional auth — extracts user from JWT if a valid Bearer token is present,
 * but does NOT reject the request when there is no token or the token is invalid.
 * `req.user` will simply be undefined for unauthenticated callers.
 */
export const optionalAuth = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token =
      authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (token) {
      const secret = process.env.JWT_ACCESS_SECRET;
      if (secret) {
        const decoded = jwt.verify(token, secret) as {
          id: string;
          sid?: string;
          email: string;
          username: string;
          role: string;
        };

        const user = await prisma.user.findUnique({
          where: { id: decoded.id },
          select: { id: true, email: true, username: true, role: true },
        });

        if (user) {
          if (singleSessionEnabled()) await assertLoginSession(user.id, decoded.sid);
          req.user = { ...user, sessionId: decoded.sid };
        }
      }
    }
  } catch {
    // Silently ignore — user stays undefined
  }
  next();
};

