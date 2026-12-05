import cron from 'node-cron';
import { recheckYoutubeShorts } from '../shorts/service';

/** Nightly YouTube embed check for published shorts (04:10 Tashkent). */
export const registerShortsCheckJob = (): void => {
  cron.schedule('10 4 * * *', async () => {
    try {
      const result = await recheckYoutubeShorts();
      if (result.broken || result.restored) console.log(`[Shorts] checked ${result.checked}, hidden ${result.broken}, restored ${result.restored}`);
    } catch (error) {
      console.error('[Shorts] YouTube check failed:', error);
    }
  }, { timezone: 'Asia/Tashkent' });
};
