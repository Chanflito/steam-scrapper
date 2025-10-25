import { itemQueue, connection } from '../src/config/redis.js';
import logger from '../src/utils/logger.js';

/**
 * Check queue status
 */
async function checkStatus() {
  try {
    logger.info('=== Queue Status ===');

    const waiting = await itemQueue.getWaitingCount();
    const active = await itemQueue.getActiveCount();
    const completed = await itemQueue.getCompletedCount();
    const failed = await itemQueue.getFailedCount();

    logger.info(`Waiting: ${waiting}`);
    logger.info(`Active: ${active}`);
    logger.info(`Completed: ${completed}`);
    logger.info(`Failed: ${failed}`);

    const total = waiting + active + completed + failed;
    if (total > 0) {
      const percentage = ((completed + failed) / total) * 100;
      logger.info(`Progress: ${percentage.toFixed(2)}%`);
    }

    // Get failed jobs
    if (failed > 0) {
      logger.info('\n=== Failed Jobs ===');
      const failedJobs = await itemQueue.getFailed(0, 10);

      for (const job of failedJobs) {
        logger.info(`Job ${job.id}: ${job.data.item?.name || 'Unknown'}`);
        logger.info(`  Reason: ${job.failedReason}`);
        logger.info(`  Attempts: ${job.attemptsMade}/${job.opts.attempts}`);
      }
    }

    await connection.quit();
  } catch (error) {
    logger.error('Error checking status:', error);
    await connection.quit();
    process.exit(1);
  }
}

checkStatus();
