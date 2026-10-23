import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { lessonContentSchema } from './content';

export const releaseSnapshotSchema = z.object({
  title: z.string(),
  chapters: z.array(z.object({ id: z.string(), position: z.number().int(), title: z.string() })),
  lessons: z.array(z.object({ id: z.string(), chapterId: z.string(), position: z.number().int(), version: z.number().int(), content: lessonContentSchema })),
});
export type ReleaseSnapshot = z.infer<typeof releaseSnapshotSchema>;
export async function recordRelease(db: Prisma.TransactionClient, courseId: string, version: number, actorId: string, snapshot: ReleaseSnapshot, restoredFrom?: number) {
  await db.courseRelease.create({ data: { courseId, version, createdById: actorId, snapshot, restoredFrom: restoredFrom ?? null } });
}
