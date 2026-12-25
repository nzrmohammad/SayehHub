import { setTimeout as delay } from 'node:timers/promises';
import { prisma, type Prisma } from '@sayeh/db';
import { type BroadcastSegment, escapeHtml, LIMITS } from '@sayeh/shared';
import type { Bot } from 'grammy';
import { logger } from '../lib/logger.js';
import { deliverTelegramMessage } from '../lib/telegram-delivery.js';

const BATCH_SIZE = 50;
const STATUS_CHECK_INTERVAL = 10;
const activeBroadcastJobs = new Set<string>();

// In-memory rolling delivery error counters surfaced on the Admin System Health tab
export const deliveryTelemetry = {
  lastHourErrors403: 0,
  lastHourErrors429: 0,
  resetAt: Date.now() + 3_600_000,
};

export function recordDeliveryErrorCode(code: number): void {
  if (Date.now() > deliveryTelemetry.resetAt) {
    deliveryTelemetry.lastHourErrors403 = 0;
    deliveryTelemetry.lastHourErrors429 = 0;
    deliveryTelemetry.resetAt = Date.now() + 3_600_000;
  }
  if (code === 403) deliveryTelemetry.lastHourErrors403 += 1;
  if (code === 429) deliveryTelemetry.lastHourErrors429 += 1;
}

function buildSegmentWhere(segment: string): Prisma.UserWhereInput {
  const base: Prisma.UserWhereInput = { isActive: true, isBanned: false };
  switch (segment as BroadcastSegment) {
    case 'active_7d':
      return {
        ...base,
        updatedAt: { gte: new Date(Date.now() - 7 * 86_400_000) },
      };
    case 'fa':
      return { ...base, settings: { is: { language: 'fa' } } };
    case 'en':
      return { ...base, settings: { is: { language: 'en' } } };
    case 'has_links':
      return { ...base, shareLinks: { some: { isActive: true } } };
    case 'all':
    default:
      return base;
  }
}

export async function countBroadcastSegment(segment: string): Promise<number> {
  return prisma.user.count({ where: buildSegmentWhere(segment) });
}

export async function setBroadcastStatus(
  broadcastId: string,
  status: 'PAUSED' | 'RUNNING' | 'CANCELLED',
): Promise<boolean> {
  const res = await prisma.broadcast.updateMany({
    where: { id: broadcastId, status: { in: ['RUNNING', 'PAUSED'] } },
    data: { status, ...(status === 'CANCELLED' ? { completedAt: new Date() } : {}) },
  });
  return res.count > 0;
}

/**
 * Executes a cursor-based, segmented persistent broadcast.
 * Respects PAUSED / CANCELLED state between batches and resumes cleanly after restarts.
 */
export async function runBroadcastJob(bot: Bot, broadcastId: string): Promise<void> {
  if (activeBroadcastJobs.has(broadcastId)) return;
  const job = await prisma.broadcast.findUnique({ where: { id: broadcastId } });
  if (job?.status !== 'RUNNING') {
    return;
  }

  activeBroadcastJobs.add(broadcastId);
  let cursor = job.lastCursor ?? undefined;
  let sentCount = job.sentCount;
  let failedCount = job.failedCount;
  const captionHtml = escapeHtml(job.text);
  const where = buildSegmentWhere(job.segment);

  try {
    for (;;) {
      const latest = await prisma.broadcast.findUnique({
        where: { id: broadcastId },
        select: { status: true },
      });
      if (latest?.status !== 'RUNNING') {
        return;
      }

      const batch = await prisma.user.findMany({
        where,
        orderBy: { id: 'asc' },
        take: BATCH_SIZE,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        select: { id: true, telegramId: true },
      });

      if (batch.length === 0) {
        break;
      }

      let processedInBatch = 0;
      for (const recipient of batch) {
        if (processedInBatch > 0 && processedInBatch % STATUS_CHECK_INTERVAL === 0) {
          const check = await prisma.broadcast.findUnique({
            where: { id: broadcastId },
            select: { status: true },
          });
          if (check?.status !== 'RUNNING') {
            await prisma.broadcast.update({
              where: { id: broadcastId },
              data: { sentCount, failedCount, lastCursor: cursor ?? null },
            });
            return;
          }
        }
        const ok = await deliverTelegramMessage({
          api: bot.api,
          targetTelegramId: recipient.telegramId,
          captionHtml,
          media: { mediaType: 'TEXT', text: job.text, telegramFileId: null },
        });
        if (ok) {
          sentCount += 1;
        } else {
          failedCount += 1;
        }
        cursor = recipient.id;
        processedInBatch += 1;
        await delay(LIMITS.BROADCAST_DELAY_MS);
      }

      await prisma.broadcast.update({
        where: { id: broadcastId },
        data: { sentCount, failedCount, lastCursor: cursor ?? null },
      });
    }

    await prisma.broadcast.update({
      where: { id: broadcastId },
      data: {
        status: 'COMPLETED',
        sentCount,
        failedCount,
        completedAt: new Date(),
      },
    });
  } catch (err) {
    logger.error({ err, broadcastId }, 'Broadcast job failed');
    await prisma.broadcast
      .update({
        where: { id: broadcastId },
        data: { status: 'FAILED', sentCount, failedCount, lastCursor: cursor ?? null },
      })
      .catch(() => undefined);
  } finally {
    activeBroadcastJobs.delete(broadcastId);
  }
}

export async function resumeInterruptedBroadcasts(bot: Bot): Promise<void> {
  const pending = await prisma.broadcast.findMany({
    where: { status: 'RUNNING' },
    select: { id: true },
  });
  for (const job of pending) {
    logger.info({ broadcastId: job.id }, 'Resuming interrupted broadcast from last cursor');
    void runBroadcastJob(bot, job.id).catch((err: unknown) => {
      logger.error({ err, broadcastId: job.id }, 'Resumed broadcast failed');
    });
  }
}
