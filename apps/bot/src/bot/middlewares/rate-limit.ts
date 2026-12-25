import { FA_MESSAGES, LIMITS } from '@sayeh/shared';
import type { MiddlewareFn } from 'grammy';
import { logger } from '../../lib/logger.js';
import { redis } from '../../lib/redis.js';

interface MemoryBucket {
  count: number;
  expiresAt: number;
}

const memoryBuckets = new Map<string, MemoryBucket>();
const MAX_MEMORY_BUCKETS = 5_000;

function incrementInMemory(key: string, nowMs: number): number {
  const windowMs = LIMITS.RATE_LIMIT.WINDOW_SECONDS * 1000;
  const existing = memoryBuckets.get(key);

  if (!existing || existing.expiresAt <= nowMs) {
    if (memoryBuckets.size >= MAX_MEMORY_BUCKETS && !memoryBuckets.has(key)) {
      for (const [entryKey, entry] of memoryBuckets) {
        if (entry.expiresAt <= nowMs) {
          memoryBuckets.delete(entryKey);
        }
      }
      if (memoryBuckets.size >= MAX_MEMORY_BUCKETS) {
        const oldestKey = memoryBuckets.keys().next().value;
        if (oldestKey !== undefined) {
          memoryBuckets.delete(oldestKey);
        }
      }
    }
    memoryBuckets.set(key, { count: 1, expiresAt: nowMs + windowMs });
    return 1;
  }

  existing.count += 1;
  return existing.count;
}

async function incrementCounter(key: string): Promise<number> {
  if (!redis) {
    return incrementInMemory(key, Date.now());
  }

  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, LIMITS.RATE_LIMIT.WINDOW_SECONDS);
  }
  return count;
}

/**
 * Fixed-window rate limiter backed by Redis when configured,
 * falling back to an in-memory map for single-instance local development.
 */
export const rateLimitMiddleware: MiddlewareFn = async (ctx, next) => {
  const userId = ctx.from?.id;
  if (!userId) {
    await next();
    return;
  }

  const key = `rl:u:${String(userId)}`;
  try {
    const count = await incrementCounter(key);
    if (count > LIMITS.RATE_LIMIT.MAX_REQUESTS_PER_WINDOW) {
      if (ctx.callbackQuery) {
        await ctx.answerCallbackQuery({ text: FA_MESSAGES.rateLimited, show_alert: true });
      } else {
        await ctx.reply(FA_MESSAGES.rateLimited);
      }
      return;
    }
  } catch (err) {
    // Fail open briefly if Redis hiccups rather than taking down the bot.
    logger.warn({ err, userId }, 'Rate limiter check skipped due to Redis error');
  }

  await next();
};
