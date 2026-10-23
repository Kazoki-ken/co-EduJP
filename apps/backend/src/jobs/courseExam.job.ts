import cron from 'node-cron';
import { sweepCourseExams } from '../course/exam';

/**
 * Closes exams whose time ran out or whose phone stopped sending heartbeats.
 * Every request a student makes already checks its own deadline, and the
 * close is stamped with the moment the deadline passed — not when this job
 * notices — so a sweep every 30 seconds is enough. (It ran every 5 seconds,
 * a table scan 17 000 times a day.)
 */
export function registerCourseExamJob() {
  if (process.env.COURSES_ENABLED !== 'true') return;
  let running = false;
  cron.schedule('*/30 * * * * *', async () => {
    if (running) return;
    running = true;
    try { await sweepCourseExams(); }
    catch (error) { console.error('Course exam cleanup failed:', error instanceof Error ? error.message : 'unknown error'); }
    finally { running = false; }
  });
}
