import { Queue, Worker, QueueEvents } from 'bullmq';
import Redis from 'ioredis';
import dotenv from 'dotenv';
import logger from '../utils/logger.js';

dotenv.config();

// Redis connection configuration
const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT) || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
};

// Create Redis connection
export const connection = new Redis(redisConfig);

connection.on('connect', () => {
  logger.info('Redis connected successfully');
});

connection.on('error', (err) => {
  logger.error('Redis connection error:', err);
});

// Create BullMQ Queue
export const itemQueue = new Queue('item-details', {
  connection: redisConfig,
  defaultJobOptions: {
    attempts: parseInt(process.env.MAX_RETRIES) || 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
    removeOnComplete: {
      count: 1000, // Keep last 1000 completed jobs
      age: 3600, // Keep for 1 hour
    },
    removeOnFail: {
      count: 5000, // Keep last 5000 failed jobs
    },
  },
});

// Queue events for monitoring
export const queueEvents = new QueueEvents('item-details', {
  connection: redisConfig,
});

queueEvents.on('completed', ({ jobId }) => {
  logger.debug(`Job ${jobId} completed`);
});

queueEvents.on('failed', ({ jobId, failedReason }) => {
  logger.error(`Job ${jobId} failed: ${failedReason}`);
});

export default { connection, itemQueue, queueEvents };
