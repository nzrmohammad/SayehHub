import { prisma } from '@sayeh/db';
import { getUtcDateOnly } from './user.service.js';
import type {
  AdminReportDetailDTO,
  AdminReportSummaryDTO,
  AdminStatsDTO,
  AdminUserDTO,
  AdminUserFilterOptions,
  DailyPointDTO,
} from './admin-types.js';

export * from './admin-types.js';
export * from './admin-ops.service.js';

export async function getAdminStats(): Promise<AdminStatsDTO> {
  const today = getUtcDateOnly();
  const [totalUsers, activeUsers, bannedUsers, totalMessages, openReports, todayRow] =
    await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true, isBanned: false } }),
      prisma.user.count({ where: { isBanned: true } }),
      prisma.message.count({ where: { deletedAt: null } }),
      prisma.report.count({ where: { status: 'OPEN' } }),
      prisma.dailyStats.findUnique({ where: { date: today } }),
    ]);

  return {
    totalUsers,
    activeUsers,
    bannedUsers,
    totalMessages,
    openReports,
    todayNewUsers: todayRow?.newUsers ?? 0,
    todayMessages: todayRow?.messagesSent ?? 0,
    todayReports: todayRow?.reportsOpened ?? 0,
  };
}

export async function get30DayStats(): Promise<DailyPointDTO[]> {
  const today = getUtcDateOnly();
  const start = new Date(today.getTime() - 29 * 86_400_000);
  const rows = await prisma.dailyStats.findMany({
    where: { date: { gte: start } },
    orderBy: { date: 'asc' },
  });
  const byDate = new Map(rows.map((r) => [r.date.toISOString().slice(0, 10), r]));

  const series: DailyPointDTO[] = [];
  for (let i = 0; i < 30; i += 1) {
    const d = new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    const row = byDate.get(d);
    series.push({
      date: d,
      newUsers: row?.newUsers ?? 0,
      messagesSent: row?.messagesSent ?? 0,
      reportsOpened: row?.reportsOpened ?? 0,
    });
  }
  return series;
}

export async function searchUsersForAdmin(
  options: string | AdminUserFilterOptions,
): Promise<AdminUserDTO[]> {
  const opts: AdminUserFilterOptions = typeof options === 'string' ? { query: options } : options;
  const q = (opts.query ?? '').trim();
  const numeric = /^\d+$/.test(q) ? BigInt(q) : undefined;
  const filter = opts.filter ?? 'all';
  const sort = opts.sort ?? 'newest';

  const rows = await prisma.user.findMany({
    where: {
      ...(q
        ? {
            OR: [
              ...(numeric !== undefined ? [{ telegramId: numeric }] : []),
              { username: { contains: q, mode: 'insensitive' } },
              { firstName: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(filter === 'active' ? { isActive: true, isBanned: false } : {}),
      ...(filter === 'banned' ? { isBanned: true } : {}),
      ...(filter === 'pro' ? { isPro: true } : {}),
    },
    orderBy:
      sort === 'most_received'
        ? { receivedCount: 'desc' }
        : sort === 'most_sent'
          ? { sentMessages: { _count: 'desc' } }
          : { createdAt: 'desc' },
    take: 40,
    select: {
      id: true,
      telegramId: true,
      username: true,
      firstName: true,
      isActive: true,
      isBanned: true,
      isPro: true,
      proUntil: true,
      bonusLinkSlots: true,
      receivedCount: true,
      createdAt: true,
      _count: {
        select: {
          sentMessages: true,
          shareLinks: true,
          reportsCreated: true,
        },
      },
    },
  });

  const ids = rows.map((r) => r.id);
  const since24h = new Date(Date.now() - 86_400_000);
  const [recentSentGroups, creditGroups] = await Promise.all([
    ids.length > 0
      ? prisma.message.groupBy({
          by: ['senderId'],
          where: { senderId: { in: ids }, createdAt: { gte: since24h }, deletedAt: null },
          _count: { id: true },
        })
      : Promise.resolve([]),
    ids.length > 0
      ? prisma.creditTransaction.groupBy({
          by: ['userId'],
          where: { userId: { in: ids } },
          _sum: { delta: true },
        })
      : Promise.resolve([]),
  ]);

  const sent24Map = new Map(recentSentGroups.map((g) => [g.senderId, g._count.id]));
  const creditMap = new Map(creditGroups.map((g) => [g.userId, g._sum.delta ?? 0]));

  const mapped = rows.map((r) => ({
    id: r.id,
    telegramId: r.telegramId.toString(),
    username: r.username,
    firstName: r.firstName,
    isActive: r.isActive,
    isBanned: r.isBanned,
    isPro: r.isPro && (!r.proUntil || r.proUntil.getTime() > Date.now()),
    proUntil: r.proUntil ? r.proUntil.toISOString() : null,
    bonusLinkSlots: r.bonusLinkSlots,
    receivedCount: r.receivedCount,
    sentCount: r._count.sentMessages,
    sentLast24h: sent24Map.get(r.id) ?? 0,
    openReportsCount: r._count.reportsCreated,
    creditBalance: creditMap.get(r.id) ?? 0,
    linksCount: r._count.shareLinks,
    createdAt: r.createdAt,
  }));

  return filter === 'high_activity' ? mapped.filter((u) => u.sentLast24h >= 8) : mapped;
}

export async function updateAdminUserPerks(
  actorTelegramId: bigint,
  targetUserId: string,
  patch: { isPro?: boolean; addBonusLinks?: number; creditDelta?: number },
): Promise<boolean> {
  const existing = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, proUntil: true },
  });
  if (!existing) return false;

  await prisma.$transaction(async (tx) => {
    if (patch.isPro !== undefined || patch.addBonusLinks) {
      await tx.user.update({
        where: { id: targetUserId },
        data: {
          ...(patch.isPro !== undefined
            ? {
                isPro: patch.isPro,
                proUntil: patch.isPro ? new Date(Date.now() + 30 * 86_400_000) : null,
              }
            : {}),
          ...(patch.addBonusLinks ? { bonusLinkSlots: { increment: patch.addBonusLinks } } : {}),
        },
      });
    }
    if (patch.creditDelta && patch.creditDelta !== 0) {
      await tx.creditTransaction.create({
        data: {
          userId: targetUserId,
          delta: patch.creditDelta,
          reason: 'ADMIN_ADJUSTMENT',
          referenceId: actorTelegramId.toString(),
        },
      });
    }
    await tx.auditLog.create({
      data: {
        actorId: actorTelegramId.toString(),
        action: 'ADMIN_USER_PERKS_UPDATED',
        targetType: 'User',
        targetId: targetUserId,
        metadata: { ...patch },
      },
    });
  });
  return true;
}

export async function setUserBanned(
  actorTelegramId: bigint,
  targetUserId: string,
  banned: boolean,
): Promise<boolean> {
  const existing = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  });
  if (!existing) return false;

  await prisma.$transaction([
    prisma.user.update({
      where: { id: targetUserId },
      data: { isBanned: banned, ...(banned ? { acceptsMessages: false } : {}) },
    }),
    prisma.auditLog.create({
      data: {
        actorId: actorTelegramId.toString(),
        action: banned ? 'USER_BANNED' : 'USER_UNBANNED',
        targetType: 'User',
        targetId: targetUserId,
      },
    }),
  ]);
  return true;
}

export async function listOpenReports(
  limit = 25,
  statusFilter: 'OPEN' | 'ACTION_TAKEN' | 'DISMISSED' | 'ALL' = 'OPEN',
  reasonFilter?: string,
): Promise<AdminReportSummaryDTO[]> {
  const rows = await prisma.report.findMany({
    where: {
      ...(statusFilter === 'ALL' ? {} : { status: statusFilter }),
      ...(reasonFilter === 'AUTO_DUPLICATE_SPAM'
        ? { reason: 'AUTO_DUPLICATE_SPAM' }
        : reasonFilter === 'USER_REPORT'
          ? { OR: [{ reason: null }, { reason: { not: 'AUTO_DUPLICATE_SPAM' } }] }
          : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      messageId: true,
      reason: true,
      status: true,
      createdAt: true,
      message: { select: { mediaType: true, text: true, senderId: true } },
    },
  });

  const senderIds = [...new Set(rows.map((r) => r.message.senderId))];
  const since24h = new Date(Date.now() - 86_400_000);
  const sentGroups =
    senderIds.length > 0
      ? await prisma.message.groupBy({
          by: ['senderId'],
          where: { senderId: { in: senderIds }, createdAt: { gte: since24h }, deletedAt: null },
          _count: { id: true },
        })
      : [];
  const sentMap = new Map(sentGroups.map((g) => [g.senderId, g._count.id]));

  return rows.map((row) => ({
    id: row.id,
    messageId: row.messageId,
    mediaType: row.message.mediaType,
    snippet: row.message.text ? row.message.text.slice(0, 60) : `[${row.message.mediaType}]`,
    reason: row.reason,
    status: row.status,
    senderSentLast24h: sentMap.get(row.message.senderId) ?? 0,
    createdAt: row.createdAt,
  }));
}

export async function getReportDetailForAdmin(
  reportId: string,
): Promise<AdminReportDetailDTO | null> {
  const row = await prisma.report.findUnique({
    where: { id: reportId },
    select: {
      id: true,
      messageId: true,
      message: {
        select: {
          mediaType: true,
          text: true,
          sender: { select: { isBanned: true } },
        },
      },
    },
  });
  if (!row) return null;

  return {
    id: row.id,
    messageId: row.messageId,
    mediaType: row.message.mediaType,
    text: row.message.text,
    senderBanned: row.message.sender.isBanned,
  };
}

export async function dismissReport(actorTelegramId: bigint, reportId: string): Promise<boolean> {
  const report = await prisma.report.findFirst({
    where: { id: reportId, status: 'OPEN' },
    select: { id: true },
  });
  if (!report) return false;

  await prisma.$transaction([
    prisma.report.update({
      where: { id: report.id },
      data: { status: 'DISMISSED', reviewedAt: new Date() },
    }),
    prisma.auditLog.create({
      data: {
        actorId: actorTelegramId.toString(),
        action: 'REPORT_DISMISSED',
        targetType: 'Report',
        targetId: report.id,
      },
    }),
  ]);
  return true;
}

export async function banSenderFromReport(
  actorTelegramId: bigint,
  reportId: string,
): Promise<boolean> {
  const report = await prisma.report.findFirst({
    where: { id: reportId, status: 'OPEN' },
    select: { id: true, message: { select: { senderId: true } } },
  });
  if (!report) return false;

  await prisma.$transaction([
    prisma.user.update({
      where: { id: report.message.senderId },
      data: { isBanned: true, acceptsMessages: false },
    }),
    prisma.report.update({
      where: { id: report.id },
      data: { status: 'ACTION_TAKEN', reviewedAt: new Date() },
    }),
    prisma.auditLog.create({
      data: {
        actorId: actorTelegramId.toString(),
        action: 'USER_BANNED_FROM_REPORT',
        targetType: 'User',
        targetId: report.message.senderId,
        metadata: { reportId: report.id },
      },
    }),
  ]);
  return true;
}
