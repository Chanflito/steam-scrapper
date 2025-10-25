import { itemQueue, connection } from '../src/config/redis.js';
import logger from '../src/utils/logger.js';

/**
 * Clear all jobs from queue
 */
async function clearQueue() {
  try {
    logger.info('Clearing queue...');

    await itemQueue.drain();
    await itemQueue.clean(0, 0, 'completed');
    await itemQueue.clean(0, 0, 'failed');
    await itemQueue.clean(0, 0, 'active');
    await itemQueue.clean(0, 0, 'wait');
    await itemQueue.clean(0, 0, 'delayed');

    logger.info('Queue cleared successfully');

    await connection.quit();
  } catch (error) {
    logger.error('Error clearing queue:', error);
    await connection.quit();
    process.exit(1);
  }
}

clearQueue();
