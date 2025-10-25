import dotenv from 'dotenv';
import logger from './utils/logger.js';
import { fetchAllItems, parseListingItem } from './scrapers/listingScraper.js';
import { itemQueue, connection } from './config/redis.js';
import { CONFIG } from './config/constants.js';
import Storage from './utils/storage.js';

dotenv.config();

/**
 * Main function to orchestrate the scraping process
 */
async function main() {
  logger.info('=== Steam Market Scraper Started ===');
  logger.info(`Target items: ${CONFIG.TARGET_ITEMS}`);
  logger.info(`Workers: ${CONFIG.WORKERS_COUNT}`);
  logger.info(`Output file: ${CONFIG.OUTPUT_FILE}`);

  try {
    // Step 1: Initialize storage
    logger.info('Initializing storage...');
    const storage = new Storage(CONFIG.OUTPUT_FILE);
    await storage.init();

    // Step 2: Fetch all items from Steam Market API
    logger.info('Fetching items from Steam Market API...');
    const rawItems = await fetchAllItems(CONFIG.TARGET_ITEMS);

    if (!rawItems || rawItems.length === 0) {
      logger.error('No items fetched from Steam Market');
      process.exit(1);
    }

    logger.info(`Successfully fetched ${rawItems.length} items from API`);

    // Step 3: Parse items
    logger.info('Parsing items...');
    const items = rawItems.map((item) => parseListingItem(item));

    logger.info(`Parsed ${items.length} items`);

    // Step 4: Clear existing jobs in queue
    logger.info('Clearing existing jobs in queue...');
    await itemQueue.drain();
    await itemQueue.clean(0, 0, 'completed');
    await itemQueue.clean(0, 0, 'failed');

    // Step 5: Add jobs to BullMQ queue
    logger.info('Adding items to processing queue...');

    const jobs = items.map((item, index) => ({
      name: `item-${index}`,
      data: {
        item,
        index,
        totalItems: items.length,
      },
      opts: {
        attempts: CONFIG.MAX_RETRIES,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      },
    }));

    await itemQueue.addBulk(jobs);

    logger.info(`Added ${jobs.length} jobs to the queue`);

    // Step 6: Monitor progress
    logger.info('Jobs added to queue. Workers will process them now.');
    logger.info('Start workers with: npm run worker');
    logger.info('');
    logger.info('=== Queue Status ===');

    // Monitor queue status
    const monitorInterval = setInterval(async () => {
      try {
        const waiting = await itemQueue.getWaitingCount();
        const active = await itemQueue.getActiveCount();
        const completed = await itemQueue.getCompletedCount();
        const failed = await itemQueue.getFailedCount();

        const total = items.length;
        const processed = completed + failed;
        const percentage = ((processed / total) * 100).toFixed(2);

        logger.info(
          `Progress: ${processed}/${total} (${percentage}%) | Waiting: ${waiting} | Active: ${active} | Completed: ${completed} | Failed: ${failed}`
        );

        // Stop monitoring when all jobs are done
        if (processed >= total) {
          logger.info('All jobs processed!');

          // Load final data and show stats
          await storage.load();
          const stats = storage.getStats();

          logger.info('=== Final Statistics ===');
          logger.info(`Total items: ${stats.total}`);
          logger.info(`Items with description: ${stats.withDescription}`);
          logger.info(`Items with image: ${stats.withImage}`);
          logger.info('Items by type:');
          Object.entries(stats.byType)
            .sort((a, b) => b[1] - a[1])
            .forEach(([type, count]) => {
              logger.info(`  ${type}: ${count}`);
            });

          logger.info('');
          logger.info(`Output saved to: ${CONFIG.OUTPUT_FILE}`);

          clearInterval(monitorInterval);

          // Wait a bit before closing to ensure all logs are written
          setTimeout(async () => {
            await connection.quit();
            process.exit(0);
          }, 2000);
        }
      } catch (error) {
        logger.error('Error monitoring queue:', error);
      }
    }, 10000); // Check every 10 seconds

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      logger.info('Shutting down...');
      clearInterval(monitorInterval);
      await connection.quit();
      process.exit(0);
    });
  } catch (error) {
    logger.error('Fatal error in main process:', error);
    await connection.quit();
    process.exit(1);
  }
}

// Run main function
main().catch((error) => {
  logger.error('Unhandled error:', error);
  process.exit(1);
});
