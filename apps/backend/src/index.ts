import 'dotenv/config';
import 'express-async-errors';
import app from './app';
import { registerLeagueResetJob } from './jobs/leagueReset.job';
import { registerCleanupJob } from './jobs/cleanup.job';
import { registerCourseExamJob } from './jobs/courseExam.job';
import { registerCoursePushJob } from './jobs/coursePush.job';
import { registerShortsCheckJob } from './jobs/shortsCheck.job';

const PORT = parseInt(process.env.PORT ?? '4000', 10);
const HOST = process.env.HOST ?? (process.env.NODE_ENV === 'production' ? '127.0.0.1' : '0.0.0.0');

const server = app.listen(PORT, HOST, () => {
  console.log(`\n🚀 KitsuGO API running on http://${HOST}:${PORT}`);
  console.log(`📚 Environment: ${process.env.NODE_ENV ?? 'development'}\n`);

  // Start background jobs
  registerLeagueResetJob();
  registerCleanupJob();
  registerCourseExamJob();
  registerCoursePushJob();
  registerShortsCheckJob();

  // Start the Telegram bots (each is a no-op without its own token).
  import('./services/bot.service').catch(console.error);
  import('./services/paymentBot.service').catch(console.error);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('\nSIGINT received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
});
