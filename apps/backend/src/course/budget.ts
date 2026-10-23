import { readFile, stat } from 'fs/promises';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';

const amount = z.number().finite().nonnegative().nullable();
const alert = z.object({ period:z.string().regex(/^\d{4}-\d{2}$/),thresholdUSD:z.union([z.literal(15),z.literal(20)]),amountUSD:z.number().finite().nonnegative(),sourceField:z.enum(['ThisMonthCharges','MonthlyCouponUsage']),createdAt:z.string().datetime() }).strict();
const status = z.object({ version:z.literal(1),status:z.enum(['READY','UNAVAILABLE']),source:z.literal('BUNNY_ACCOUNT'),period:z.string().regex(/^\d{4}-\d{2}$/),checkedAt:z.string().datetime().nullable(),attemptedAt:z.string().datetime(),stale:z.boolean(),chargesUSD:amount,couponUsageUSD:amount,balanceUSD:z.number().finite().nullable(),couponBalanceUSD:amount,billingEnabled:z.boolean().nullable(),alerts:z.array(alert).max(2) }).strict();
export async function courseBudget(actorId: string) {
  const owner = await prisma.courseStaff.findFirst({ where:{userId:actorId,role:'OWNER',user:{role:'ADMIN'}},select:{userId:true} });
  if (!owner) throw createError('Sarf ma’lumoti faqat kurs egasiga ochiladi.',403);
  try {
    const file = process.env.COURSE_BILLING_STATUS_FILE || '/var/lib/edujp-billing/status.json';
    if ((await stat(file)).size > 16384) throw new Error('Invalid budget state');
    const value = status.parse(JSON.parse(await readFile(file,'utf8')));
    const age = value.checkedAt ? Date.now()-Date.parse(value.checkedAt) : Infinity;
    return {...value,stale:value.stale||age>12*60_000||age < -120_000};
  } catch { return {version:1,status:'UNAVAILABLE' as const,source:'BUNNY_ACCOUNT',stale:true,chargesUSD:null,alerts:[]}; }
}
