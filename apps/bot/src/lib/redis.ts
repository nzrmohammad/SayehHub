import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from './logger.js';

export const redis: Redis | null = env.REDIS_URL
  ? new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    })
  : null;

if (redis) {
  redis.on('error', (err) => {
    logger.error({ err }, 'Redis connection error');
  });
}

export async function connectRedis(): Promise<void> {
  if (!redis) {
    logger.info('REDIS_URL not set; using in-memory fallback for rate limiting');
    return;
  }
  await redis.connect();
}

export async function disconnectRedis(): Promise<void> {
  if (!redis) return;
  await redis.quit();
}
