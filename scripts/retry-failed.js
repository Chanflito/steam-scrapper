import { itemQueue, connection } from '../src/config/redis.js';
import logger from '../src/utils/logger.js';

/**
 * Retry all failed jobs
 */
async function retryFailed() {
  try {
    logger.info('Retrying failed jobs...');

    const failedJobs = await itemQueue.getFailed();
    logger.info(`Found ${failedJobs.length} failed jobs`);

    for (const job of failedJobs) {
      await job.retry();
    }

    logger.info(`Retried ${failedJobs.length} jobs`);

    await connection.quit();
  } catch (error) {
    logger.error('Error retrying failed jobs:', error);
    await connection.quit();
    process.exit(1);
  }
}

retryFailed();
