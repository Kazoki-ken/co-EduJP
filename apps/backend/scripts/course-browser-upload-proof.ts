/** Verify browser-created fixture persisted only in the isolated preview draft. */
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
async function main() {
  const url = process.env.COURSE_LOCAL_PREVIEW_DATABASE_URL;
  const parsed = url ? new URL(url) : null;
  if (!parsed || parsed.hostname !== '127.0.0.1' || parsed.port !== '5439' || !/^\/course_preview_\d{8}$/.test(parsed.pathname)) throw new Error('Isolated preview database required.');
  process.env.DATABASE_URL = url; process.env.NODE_ENV = 'test';
  const db = (await import('../src/lib/prisma')).default;
  try {
    const assets = await db.courseMediaAsset.findMany({ where: { title: 'EduJP-browser-upload-test.ts', provider: 'BUNNY', course: { slug: 'n5' } } });
    if (assets.length !== 1) throw new Error('Expected exactly one browser test upload.');
    const asset = assets[0];
    const lesson = await db.courseLesson.findFirstOrThrow({ where: { courseId: asset.courseId, position: 1 } });
    const { lessonContentSchema } = await import('../src/course/content');
    const draft = lessonContentSchema.parse(lesson.draft), published = lessonContentSchema.parse(lesson.published);
    const assignedInDraft = draft.sections.examples.videoAssetId === asset.id;
    const publishedPreserved = published.sections.examples.videoAssetId !== asset.id;
    const audit = await db.courseAudit.count({ where: { courseId: asset.courseId, targetId: lesson.id, action: 'ASSIGN_VIDEOS' } });
    const report = { testedAt: new Date().toISOString(), passed: assignedInDraft && publishedPreserved && asset.status === 'READY' && asset.durationSeconds === 4 && audit > 0,
      uploadCount: assets.length, status: asset.status, durationSeconds: asset.durationSeconds, assignedInDraft, publishedPreserved, assignmentAudits: audit,
      browserEvidence: 'browser-upload-playback.png',
      scope: 'Read-only isolated preview DB proof for the upload made through the real browser queue. The provider now retains one additional clearly named four-second UI test video. Small upload finished before the pause click; mid-transfer browser resume remains unverified.' };
    const target = path.resolve('../../artifacts/course-platform/bunny/browser-upload-check.json');
    await mkdir(path.dirname(target), { recursive: true }); await writeFile(target, JSON.stringify(report, null, 2));
    process.stdout.write(JSON.stringify(report, null, 2) + '\n'); if (!report.passed) process.exitCode = 1;
  } finally { await db.$disconnect(); }
}
main().catch(() => { process.stderr.write('Browser upload persistence proof failed; raw data suppressed.\n'); process.exitCode = 1; });
