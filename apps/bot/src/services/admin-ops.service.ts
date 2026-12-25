import os from 'node:os';
import { prisma } from '@sayeh/db';
import type { AuditLogDTO, BroadcastDTO, SystemHealthDTO } from './admin-types.js';

export async function listRecentAuditLogs(limit = 40, query?: string): Promise<AuditLogDTO[]> {
  const safeLimit = Math.min(100, Math.max(1, limit));
  const q = query?.trim();
  return prisma.auditLog.findMany({
    where: q
      ? {
          OR: [
            { action: { contains: q, mode: 'insensitive' } },
            { targetType: { contains: q, mode: 'insensitive' } },
            { targetId: { contains: q, mode: 'insensitive' } },
            { actorId: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {},
    orderBy: { createdAt: 'desc' },
    take: safeLimit,
    select: {
      id: true,
      actorId: true,
      action: true,
      targetType: true,
      targetId: true,
      createdAt: true,
    },
  });
}

export async function bulkSetUsersBanned(
  actorTelegramId: bigint,
  userIds: string[],
  banned: boolean,
): Promise<number> {
  if (userIds.length === 0) return 0;
  const res = await prisma.user.updateMany({
    where: {
      id: { in: userIds },
      ...(banned ? { telegramId: { not: actorTelegramId } } : {}),
    },
    data: { isBanned: banned, ...(banned ? { acceptsMessages: false } : {}) },
  });
  await prisma.auditLog.create({
    data: {
      actorId: actorTelegramId.toString(),
      action: banned ? 'BULK_USERS_BANNED' : 'BULK_USERS_UNBANNED',
      targetType: 'User',
      targetId: `count:${String(res.count)}`,
      metadata: { count: res.count },
    },
  });
  return res.count;
}

export async function bulkDismissReports(
  actorTelegramId: bigint,
  reportIds: string[],
): Promise<number> {
  if (reportIds.length === 0) return 0;
  const res = await prisma.report.updateMany({
    where: { id: { in: reportIds }, status: 'OPEN' },
    data: { status: 'DISMISSED', reviewedAt: new Date() },
  });
  await prisma.auditLog.create({
    data: {
      actorId: actorTelegramId.toString(),
      action: 'BULK_REPORTS_DISMISSED',
      targetType: 'Report',
      targetId: `count:${String(res.count)}`,
      metadata: { count: res.count },
    },
  });
  return res.count;
}

export async function bulkBanFromReports(
  actorTelegramId: bigint,
  reportIds: string[],
): Promise<number> {
  if (reportIds.length === 0) return 0;
  const reports = await prisma.report.findMany({
    where: { id: { in: reportIds }, status: 'OPEN' },
    select: { id: true, message: { select: { senderId: true } } },
  });
  if (reports.length === 0) return 0;
  const senderIds = [...new Set(reports.map((r) => r.message.senderId))];
  await prisma.$transaction([
    prisma.user.updateMany({
      where: { id: { in: senderIds }, telegramId: { not: actorTelegramId } },
      data: { isBanned: true, acceptsMessages: false },
    }),
    prisma.report.updateMany({
      where: { id: { in: reports.map((r) => r.id) } },
      data: { status: 'ACTION_TAKEN', reviewedAt: new Date() },
    }),
    prisma.auditLog.create({
      data: {
        actorId: actorTelegramId.toString(),
        action: 'BULK_REPORTS_BANNED',
        targetType: 'Report',
        targetId: `count:${String(reports.length)}`,
        metadata: { reportCount: reports.length, userCount: senderIds.length },
      },
    }),
  ]);
  return reports.length;
}

export async function getSystemHealth(telemetry: {
  lastHourErrors403: number;
  lastHourErrors429: number;
}): Promise<SystemHealthDTO> {
  const start = Date.now();
  await prisma.$queryRaw`SELECT 1`;
  const dbLatencyMs = Date.now() - start;
  const mem = process.memoryUsage();
  const totalRam = os.totalmem();
  const freeRam = os.freemem();
  const usedRam = Math.max(0, totalRam - freeRam);
  const load = os.loadavg();

  const [
    runningBroadcasts,
    pausedBroadcasts,
    pendingScheduledPosts,
    activeTenantBots,
    pendingTenantBots,
  ] = await Promise.all([
    prisma.broadcast.count({ where: { status: 'RUNNING' } }),
    prisma.broadcast.count({ where: { status: 'PAUSED' } }),
    prisma.scheduledPost.count({ where: { status: 'PENDING' } }),
    prisma.tenantBot.count({ where: { status: 'ACTIVE' } }),
    prisma.tenantBot.count({ where: { status: 'PENDING_APPROVAL' } }),
  ]);

  return {
    dbLatencyMs,
    uptimeSeconds: Math.floor(process.uptime()),
    memoryRssMb: Math.round(mem.rss / 1_048_576),
    memoryHeapMb: Math.round(mem.heapUsed / 1_048_576),
    serverRamTotalMb: Math.round(totalRam / 1_048_576),
    serverRamUsedMb: Math.round(usedRam / 1_048_576),
    serverRamPercent: totalRam > 0 ? Math.round((usedRam / totalRam) * 100) : 0,
    cpuCores: os.cpus().length,
    cpuLoad1m: Math.round((load[0] ?? 0) * 100) / 100,
    platform: `${os.platform()} ${os.arch()}`,
    activeTenantBots,
    pendingTenantBots,
    runningBroadcasts,
    pausedBroadcasts,
    pendingScheduledPosts,
    lastHourErrors403: telemetry.lastHourErrors403,
    lastHourErrors429: telemetry.lastHourErrors429,
  };
}

export async function getActiveBroadcastRecipients(): Promise<bigint[]> {
  const users = await prisma.user.findMany({
    where: { isActive: true, isBanned: false },
    select: { telegramId: true },
    orderBy: { createdAt: 'asc' },
  });
  return users.map((u) => u.telegramId);
}

export async function createBroadcastRecord(
  adminTelegramId: bigint,
  text: string,
  totalCount: number,
  segment = 'all',
): Promise<string> {
  const created = await prisma.broadcast.create({
    data: {
      adminTelegramId,
      text,
      segment,
      totalCount,
      status: 'RUNNING',
    },
    select: { id: true },
  });
  return created.id;
}

export async function finalizeBroadcastRecord(
  id: string,
  sentCount: number,
  failedCount: number,
): Promise<void> {
  await prisma.broadcast.update({
    where: { id },
    data: {
      status: 'COMPLETED',
      sentCount,
      failedCount,
      completedAt: new Date(),
    },
  });
}

export async function listRecentBroadcasts(limit = 10): Promise<BroadcastDTO[]> {
  const rows = await prisma.broadcast.findMany({
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      text: true,
      segment: true,
      status: true,
      totalCount: true,
      sentCount: true,
      failedCount: true,
      createdAt: true,
    },
  });
  return rows.map((r) => ({ ...r, text: r.text.slice(0, 80) }));
}
