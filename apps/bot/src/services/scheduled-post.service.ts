import { prisma } from '@sayeh/db';
import { escapeHtml } from '@sayeh/shared';
import type { Bot } from 'grammy';
import { logger } from '../lib/logger.js';

export interface ScheduledPostDTO {
  id: string;
  channel: string;
  text: string;
  publishAt: Date;
  status: string;
  createdAt: Date;
}

export async function enqueueScheduledPost(input: {
  userId: string;
  messageId?: string;
  channel: string;
  text: string;
  delayMinutes?: number;
}): Promise<ScheduledPostDTO> {
  const existingPending = await prisma.scheduledPost.count({
    where: { userId: input.userId, status: 'PENDING' },
  });
  const waitMinutes = input.delayMinutes ?? (existingPending + 1) * 60;
  const publishAt = new Date(Date.now() + waitMinutes * 60_000);

  return prisma.scheduledPost.create({
    data: {
      userId: input.userId,
      messageId: input.messageId ?? null,
      channel: input.channel.replace(/^@/, ''),
      text: input.text,
      publishAt,
      status: 'PENDING',
    },
    select: {
      id: true,
      channel: true,
      text: true,
      publishAt: true,
      status: true,
      createdAt: true,
    },
  });
}

export async function listUserScheduledPosts(userId: string): Promise<ScheduledPostDTO[]> {
  return prisma.scheduledPost.findMany({
    where: { userId },
    orderBy: { publishAt: 'asc' },
    take: 30,
    select: {
      id: true,
      channel: true,
      text: true,
      publishAt: true,
      status: true,
      createdAt: true,
    },
  });
}

export async function cancelScheduledPost(userId: string, postId: string): Promise<boolean> {
  const res = await prisma.scheduledPost.updateMany({
    where: { id: postId, userId, status: 'PENDING' },
    data: { status: 'CANCELLED' },
  });
  return res.count > 0;
}

export async function processDueScheduledPosts(bot: Bot): Promise<number> {
  const due = await prisma.scheduledPost.findMany({
    where: { status: 'PENDING', publishAt: { lte: new Date() } },
    orderBy: { publishAt: 'asc' },
    take: 20,
  });

  let published = 0;
  for (const post of due) {
    try {
      await bot.api.sendMessage(`@${post.channel}`, escapeHtml(post.text), {
        parse_mode: 'HTML',
      });
      await prisma.scheduledPost.update({
        where: { id: post.id },
        data: { status: 'PUBLISHED', publishedAt: new Date() },
      });
      published += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PUBLISH_ERROR';
      logger.warn({ err, postId: post.id }, 'Scheduled channel post failed');
      await prisma.scheduledPost.update({
        where: { id: post.id },
        data: { status: 'FAILED', error: msg.slice(0, 200) },
      });
    }
  }
  return published;
}

let queueTimer: NodeJS.Timeout | null = null;
let isTickRunning = false;

export function startScheduledPostWorker(bot: Bot): void {
  if (queueTimer) return;
  queueTimer = setInterval(() => {
    if (isTickRunning) return;
    isTickRunning = true;
    void processDueScheduledPosts(bot)
      .catch((err: unknown) => {
        logger.error({ err }, 'Scheduled post worker tick failed');
      })
      .finally(() => {
        isTickRunning = false;
      });
  }, 60_000);
}

export function stopScheduledPostWorker(): void {
  if (queueTimer) {
    clearInterval(queueTimer);
    queueTimer = null;
  }
}
