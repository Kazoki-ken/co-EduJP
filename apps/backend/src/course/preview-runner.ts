/** Dedicated learner process. Never run against the production datasource. */
import { createHmac } from 'crypto';
const url = new URL(process.env.DATABASE_URL ?? 'file:missing');
if (url.pathname !== '/edujp_course_preview' || url.username !== 'edujp_preview' || !['127.0.0.1', 'localhost'].includes(url.hostname) || !process.env.COURSE_PREVIEW_SECRET) throw new Error('Independent preview database and credentials required.');
const derive = (purpose: string) => createHmac('sha256', process.env.COURSE_PREVIEW_SECRET!).update(`edujp-course-preview:${purpose}`).digest('hex');
process.env.JWT_ACCESS_SECRET = derive('inner'); process.env.JWT_REFRESH_SECRET = derive('refresh'); process.env.COURSE_MEDIA_TOKEN_SECRET = derive('media');
process.env.COURSE_PUBLIC_API_URL = 'https://edujp.uz/api/course-preview';
process.env.COURSES_ENABLED = 'true'; process.env.AUTH_SINGLE_SESSION_ENABLED = 'true'; process.env.COURSE_PUSH_ENABLED = 'false'; process.env.NODE_ENV = 'production';
for (const name of Object.keys(process.env)) if (/BOT|TELEGRAM|BILLING/.test(name)) delete process.env[name];
// app.ts, rather than index.ts: no notification/cleanup/payment/background jobs.
require('express-async-errors');
void import('../app').then(async ({ default: app }) => {
  const { default: db } = await import('../lib/prisma');
  const { cleanupStaffPreview } = await import('./preview-cleanup');
  let cleaning = false;
  const clean = async () => {
    if (cleaning) return;
    cleaning = true;
    try { await cleanupStaffPreview(db); }
    catch { console.error('Preview cleanup failed; retrying on the next interval.'); }
    finally { cleaning = false; }
  };
  await clean();
  setInterval(() => void clean(), 5 * 60_000).unref();
  app.listen(7510, '127.0.0.1');
});
