import crypto from 'node:crypto';
import prisma from '../lib/prisma';

export const ERROR_SOURCES = ['WEB', 'APP', 'SERVER'] as const;
export type ErrorSource = (typeof ERROR_SOURCES)[number];

export interface ErrorInput {
  source: ErrorSource;
  platform?: string | null;
  message: string;
  stack?: string | null;
  location?: string | null;
  appVersion?: string | null;
  userAgent?: string | null;
  userId?: string | null;
}

const cut = (value: string | null | undefined, max: number) => (value ? value.slice(0, max) : null);

/**
 * Ids, numbers and hashes change between occurrences of the same bug
 * ("Word cmv96… not found", "chunk 4821.js"); masking them groups those
 * occurrences into one row.
 */
export const normaliseMessage = (message: string) =>
  message
    .replace(/\b[0-9a-f]{8,}\b/gi, '#')
    .replace(/\bc[a-z0-9]{20,}\b/g, '#')
    .replace(/\d+/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);

/** The first stack line that points into our own code, without line numbers. */
const firstFrame = (stack?: string | null) =>
  (stack ?? '')
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.startsWith('at ') && !line.includes('node_modules'))
    ?.replace(/:\d+:\d+\)?$/, '') ?? '';

export const fingerprintOf = (input: Pick<ErrorInput, 'source' | 'platform' | 'message' | 'stack'>) =>
  crypto
    .createHash('sha1')
    .update([input.source, input.platform ?? '', normaliseMessage(input.message), firstFrame(input.stack)].join('|'))
    .digest('hex');

/**
 * Stores one occurrence. Never throws: error reporting must not become the
 * reason a request fails.
 */
export async function recordError(input: ErrorInput): Promise<void> {
  try {
    const message = cut(input.message?.trim() || 'Nomaʼlum xato', 1000)!;
    const fingerprint = fingerprintOf({ ...input, message });
    const latest = {
      location: cut(input.location, 300),
      appVersion: cut(input.appVersion, 40),
      userAgent: cut(input.userAgent, 300),
      lastUserId: input.userId ?? null,
    };
    await prisma.errorReport.upsert({
      where: { fingerprint },
      create: {
        fingerprint,
        source: input.source,
        platform: cut(input.platform, 20),
        message,
        stack: cut(input.stack, 4000),
        ...latest,
      },
      // A fixed bug that comes back reopens itself.
      update: { count: { increment: 1 }, lastSeen: new Date(), resolved: false, ...latest },
    });
  } catch (error) {
    console.error('Could not record error report:', error);
  }
}

export async function listErrors(filter: { status: 'OPEN' | 'RESOLVED' | 'ALL'; source?: ErrorSource; page: number; limit: number }) {
  const where = {
    ...(filter.status === 'ALL' ? {} : { resolved: filter.status === 'RESOLVED' }),
    ...(filter.source ? { source: filter.source } : {}),
  };
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [data, total, openCount, lastDay] = await Promise.all([
    prisma.errorReport.findMany({ where, orderBy: { lastSeen: 'desc' }, skip: (filter.page - 1) * filter.limit, take: filter.limit }),
    prisma.errorReport.count({ where }),
    prisma.errorReport.count({ where: { resolved: false } }),
    prisma.errorReport.count({ where: { lastSeen: { gte: since } } }),
  ]);
  return { data, meta: { total, page: filter.page, limit: filter.limit, totalPages: Math.ceil(total / filter.limit), openCount, lastDay } };
}

export const setErrorResolved = (id: string, resolved: boolean) =>
  prisma.errorReport.update({ where: { id }, data: { resolved } });

export const deleteResolvedErrors = () => prisma.errorReport.deleteMany({ where: { resolved: true } });

/** Housekeeping for the daily cleanup job. */
export const pruneErrorReports = () =>
  prisma.errorReport.deleteMany({
    where: {
      OR: [
        { resolved: true, lastSeen: { lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } },
        { lastSeen: { lt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) } },
      ],
    },
  });
