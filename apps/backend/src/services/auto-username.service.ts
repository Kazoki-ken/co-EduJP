import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import prisma from '../lib/prisma';
import { assertCleanText } from '../lib/moderation';

/**
 * New Google, Apple and Telegram accounts get a readable name straight away
 * instead of a "choose a name" screen: the part of the email before the @
 * (kenkazoki@… → kenkazoki), the Telegram @username, or "kitsu" plus digits.
 * Names follow the same rule as a typed one: 3–30 of a-z, 0-9 and _.
 */
const FALLBACK = 'kitsu';

function baseFrom(seed?: string | null): string {
  const local = (seed ?? '').split('@')[0].toLowerCase();
  const cleaned = local
    .replace(/[.\-+\s]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  return cleaned.length >= 3 ? cleaned : FALLBACK;
}

async function isClean(name: string): Promise<boolean> {
  try {
    await assertCleanText([name], 'Loginda');
    return true;
  } catch {
    return false;
  }
}

type Db = Prisma.TransactionClient | typeof prisma;

/** A free username built from the seed; never throws for a taken name. */
export async function pickAutoUsername(seed?: string | null, db: Db = prisma): Promise<string> {
  let base = baseFrom(seed);
  if (base !== FALLBACK && !(await isClean(base))) base = FALLBACK;

  const candidates = base === FALLBACK ? [] : [base];
  for (let i = 0; i < 8; i++) {
    const digits = String(crypto.randomInt(10 ** (2 + Math.min(i, 3)), 10 ** (3 + Math.min(i, 3))));
    candidates.push(`${base}_${digits}`.slice(0, 30));
  }
  for (const name of candidates) {
    const taken = await db.user.findUnique({ where: { username: name }, select: { id: true } });
    if (!taken) return name;
  }
  return `user_${crypto.randomBytes(6).toString('hex')}`;
}

/**
 * Gives an account that still carries a placeholder name (made before names
 * were automatic) a real one, and clears the pending flag.
 */
export async function settlePendingUsername(userId: string, seed?: string | null): Promise<string> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const username = await pickAutoUsername(seed);
    try {
      const user = await prisma.user.update({
        where: { id: userId },
        data: { username, googleProfilePending: false },
        select: { username: true },
      });
      return user.username;
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
    }
  }
  throw new Error('Could not assign a username');
}
