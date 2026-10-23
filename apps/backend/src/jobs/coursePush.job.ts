import cron from 'node-cron';
import { checkCoursePushReceipts, deliverCourseNotifications, pushEnabled, queueDailyReminders } from '../course/notifications';

let running = false;
export function registerCoursePushJob() {
  if (!pushEnabled()) return;
  cron.schedule('*/1 * * * *', async () => {
    if (running) return;
    running = true;
    try { await queueDailyReminders(); await deliverCourseNotifications(50); await checkCoursePushReceipts(); }
    catch (error) { console.error('Course push job:', error); }
    finally { running = false; }
  });
}
