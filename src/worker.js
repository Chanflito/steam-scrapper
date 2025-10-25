import { Worker } from 'bullmq';
import dotenv from 'dotenv';
import logger from './utils/logger.js';
import { fetchItemDetails, sleep } from './scrapers/detailScraper.js';
import Storage from './utils/storage.js';
import { CONFIG } from './config/constants.js';

dotenv.config();

// Redis connection configuration
const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT) || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: null,
};

// Initialize storage
const storage = new Storage(CONFIG.OUTPUT_FILE);
await storage.init();

// Load existing items if any
await storage.load();

let processedCount = 0;
let successCount = 0;
let failureCount = 0;
let lastSaveTime = Date.now();
const SAVE_INTERVAL = 60000; // Save every 60 seconds

/**
 * Process a single item job
 */
async function processItemJob(job) {
  const { item } = job.data;

  try {
    logger.info(
      `[Worker ${job.id}] Processing item: ${item.name} (${processedCount + 1}/${job.data.totalItems})`
    );

    // Add delay to respect rate limiting
    await sleep(CONFIG.REQUEST_DELAY_MS);

    // Fetch item details
    const result = await fetchItemDetails(item);

    if (result.success) {
      storage.addItem(result.item);
      successCount++;
      logger.info(`[Worker ${job.id}] Successfully processed: ${item.name}`);
    } else {
      // Still add the item even if we couldn't get all details
      storage.addItem(result.item);
      failureCount++;
      logger.warn(`[Worker ${job.id}] Partial data for: ${item.name} - ${result.error}`);
    }

    processedCount++;

    // Periodic save (every 60 seconds)
    const now = Date.now();
    if (now - lastSaveTime > SAVE_INTERVAL) {
      await storage.save();
      lastSaveTime = now;
      logger.info(
        `[Progress] ${processedCount}/${job.data.totalItems} (${successCount} success, ${failureCount} partial)`
      );
    }

    return {
      success: result.success,
      itemName: item.name,
      processed: processedCount,
      total: job.data.totalItems,
    };
  } catch (error) {
    logger.error(`[Worker ${job.id}] Error processing ${item.name}:`, error);
    failureCount++;

    // Add item with error state
    storage.addItem({
      name: item.name,
      gameId: CONFIG.STEAM_APPID,
      itemTypeId: 'Unknown',
      description: null,
      imageUrl: item.imageUrl,
      metadata: {
        hashName: item.hashName,
        error: error.message,
      },
    });

    throw error; // Let BullMQ handle retry logic
  }
}

// Create workers
const workers = [];
const workerCount = CONFIG.WORKERS_COUNT;

logger.info(`Starting ${workerCount} workers...`);

for (let i = 0; i < workerCount; i++) {
  const worker = new Worker('item-details', processItemJob, {
    connection: redisConfig,
    concurrency: 1, // Each worker processes one job at a time
    limiter: {
      max: 1,
      duration: CONFIG.REQUEST_DELAY_MS,
    },
  });

  worker.on('completed', (job) => {
    logger.debug(`[Worker ${i}] Job ${job.id} completed`);
  });

  worker.on('failed', (job, err) => {
    logger.error(`[Worker ${i}] Job ${job.id} failed:`, err.message);
  });

  worker.on('error', (err) => {
    logger.error(`[Worker ${i}] Error:`, err);
  });

  workers.push(worker);
}

logger.info(`${workerCount} workers started and ready`);

// Graceful shutdown
process.on('SIGINT', async () => {
  logger.info('Shutting down workers...');

  // Save final data
  await storage.save();
  logger.info('Final save completed');

  // Close all workers
  await Promise.all(workers.map((w) => w.close()));

  logger.info('All workers closed');

  // Show final stats
  const stats = storage.getStats();
  logger.info('Final Statistics:', stats);

  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('Received SIGTERM, shutting down...');

  await storage.save();
  await Promise.all(workers.map((w) => w.close()));

  process.exit(0);
});

// Keep the process running
logger.info('Workers are running. Press Ctrl+C to stop.');
