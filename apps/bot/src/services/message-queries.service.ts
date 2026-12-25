import { prisma, type MessageMediaType } from '@sayeh/db';
import { classifySenderActivity, type HistoryFilter, LIMITS } from '@sayeh/shared';
import { getUtcDateOnly } from './user.service.js';
import type {
  HistoryPageDTO,
  RecipientMessageDTO,
  ThreadMessageDTO,
  WeeklyStatPointDTO,
} from './message-types.js';

export async function listRecipientMessages(input: {
  recipientId: string;
  filter: HistoryFilter;
  cursorMessageId?: string;
  searchQuery?: string;
  tag?: string;
}): Promise<HistoryPageDTO> {
  const pageSize = LIMITS.HISTORY_PAGE_SIZE;

  const userCounts = await prisma.user.findUnique({
    where: { id: input.recipientId },
    select: { receivedCount: true, unreadCount: true },
  });

  let cursorFilter:
    { OR: [{ createdAt: { lt: Date } }, { createdAt: Date; id: { lt: string } }] } | undefined;

  if (input.cursorMessageId) {
    const cursorRow = await prisma.message.findFirst({
      where: { id: input.cursorMessageId, recipientId: input.recipientId },
      select: { id: true, createdAt: true },
    });
    if (cursorRow) {
      cursorFilter = {
        OR: [
          { createdAt: { lt: cursorRow.createdAt } },
          { createdAt: cursorRow.createdAt, id: { lt: cursorRow.id } },
        ],
      };
    }
  }

  const trimmedQuery = input.searchQuery?.trim();
  const trimmedTag = input.tag?.trim();
  const filterWhere =
    input.filter === 'requests'
      ? { isApproved: false }
      : input.filter === 'unread'
        ? { isApproved: true, isRead: false }
        : input.filter === 'starred'
          ? { isApproved: true, isStarred: true }
          : input.filter === 'pinned'
            ? { isApproved: true, isPinned: true }
            : input.filter === 'media'
              ? { isApproved: true, mediaType: { not: 'TEXT' as const } }
              : input.filter === 'unanswered'
                ? { isApproved: true, replies: { none: {} } }
                : { isApproved: true };

  const rows = await prisma.message.findMany({
    where: {
      recipientId: input.recipientId,
      deletedAt: null,
      OR: [{ deliverAt: null }, { deliverAt: { lte: new Date() } }],
      ...filterWhere,
      ...(trimmedTag ? { tag: trimmedTag } : {}),
      ...(trimmedQuery ? { text: { contains: trimmedQuery, mode: 'insensitive' } } : {}),
      ...(cursorFilter ?? {}),
    },
    orderBy: [
      { isPinned: 'desc' },
      { isHighlighted: 'desc' },
      { createdAt: 'desc' },
      { id: 'desc' },
    ],
    take: pageSize + 1,
    select: {
      id: true,
      aliasId: true,
      mediaType: true,
      text: true,
      telegramFileId: true,
      identityMode: true,
      reaction: true,
      tag: true,
      clueTag: true,
      isPinned: true,
      isApproved: true,
      isHighlighted: true,
      isFlaggedSpam: true,
      tipStars: true,
      isRead: true,
      isStarred: true,
      createdAt: true,
      senderId: true,
      alias: { select: { aliasNumber: true, privateNote: true } },
      sender: { select: { firstName: true, username: true, telegramId: true } },
    },
  });

  const hasMore = rows.length > pageSize;
  const pageRows = hasMore ? rows.slice(0, pageSize) : rows;
  const lastRow = pageRows[pageRows.length - 1];

  // Privacy-safe 24h outbound volume signal (never exposes sender identity or recipient list).
  const senderIds = [...new Set(pageRows.map((r) => r.senderId))];
  const since24h = new Date(Date.now() - 86_400_000);
  const activityRows =
    senderIds.length > 0
      ? await prisma.message.findMany({
          where: { senderId: { in: senderIds }, createdAt: { gte: since24h }, deletedAt: null },
          select: { senderId: true, recipientId: true },
        })
      : [];
  const activityCounts = new Map<string, { total: number; recipients: Set<string> }>();
  for (const a of activityRows) {
    let entry = activityCounts.get(a.senderId);
    if (!entry) {
      entry = { total: 0, recipients: new Set<string>() };
      activityCounts.set(a.senderId, entry);
    }
    entry.total += 1;
    entry.recipients.add(a.recipientId);
  }

  return {
    items: pageRows.map((row) => {
      const act = activityCounts.get(row.senderId);
      const senderActivityLevel = act
        ? classifySenderActivity(act.total, act.recipients.size)
        : 'normal';
      return {
        id: row.id,
        aliasId: row.aliasId,
        aliasNumber: row.alias.aliasNumber,
        mediaType: row.mediaType,
        text: row.text,
        telegramFileId: row.telegramFileId,
        identityMode: row.identityMode,
        reaction: row.reaction,
        tag: row.tag,
        isPinned: row.isPinned,
        isApproved: row.isApproved,
        isHighlighted: row.isHighlighted,
        isFlaggedSpam: row.isFlaggedSpam,
        tipStars: row.tipStars,
        clueTag: row.clueTag,
        aliasNote: row.alias.privateNote,
        senderActivityLevel,
        ...(row.identityMode === 'REVEALED'
          ? {
              revealedName: row.sender.firstName,
              revealedUsername: row.sender.username,
              revealedTelegramId: row.sender.telegramId.toString(),
            }
          : {}),
        isRead: row.isRead,
        isStarred: row.isStarred,
        isBlocked: false,
        createdAt: row.createdAt,
      };
    }),
    ...(hasMore && lastRow ? { nextCursor: lastRow.id } : {}),
    totalReceived: userCounts?.receivedCount ?? 0,
    unreadCount: userCounts?.unreadCount ?? 0,
  };
}

export async function openRecipientMessage(
  recipientId: string,
  messageId: string,
): Promise<RecipientMessageDTO | null> {
  const row = await prisma.message.findFirst({
    where: { id: messageId, recipientId, deletedAt: null },
    select: {
      id: true,
      aliasId: true,
      senderId: true,
      mediaType: true,
      text: true,
      telegramFileId: true,
      identityMode: true,
      reaction: true,
      tag: true,
      isPinned: true,
      isApproved: true,
      isHighlighted: true,
      isFlaggedSpam: true,
      tipStars: true,
      isRead: true,
      isStarred: true,
      createdAt: true,
      alias: { select: { aliasNumber: true } },
      sender: { select: { firstName: true, username: true, telegramId: true } },
    },
  });

  if (!row) return null;

  const block = await prisma.block.findUnique({
    where: { blockerId_blockedId: { blockerId: recipientId, blockedId: row.senderId } },
    select: { id: true },
  });

  let isRead = row.isRead;
  if (!isRead) {
    await prisma.$transaction(async (tx) => {
      const res = await tx.message.updateMany({
        where: { id: row.id, isRead: false },
        data: { isRead: true },
      });
      if (res.count > 0) {
        await tx.user.updateMany({
          where: { id: recipientId, unreadCount: { gt: 0 } },
          data: { unreadCount: { decrement: 1 } },
        });
      }
    });
    isRead = true;
  }

  return {
    id: row.id,
    aliasId: row.aliasId,
    aliasNumber: row.alias.aliasNumber,
    mediaType: row.mediaType,
    text: row.text,
    telegramFileId: row.telegramFileId,
    identityMode: row.identityMode,
    reaction: row.reaction,
    tag: row.tag,
    isPinned: row.isPinned,
    isApproved: row.isApproved,
    isHighlighted: row.isHighlighted,
    isFlaggedSpam: row.isFlaggedSpam,
    tipStars: row.tipStars,
    ...(row.identityMode === 'REVEALED'
      ? {
          revealedName: row.sender.firstName,
          revealedUsername: row.sender.username,
          revealedTelegramId: row.sender.telegramId.toString(),
        }
      : {}),
    isRead,
    isStarred: row.isStarred,
    isBlocked: block !== null,
    createdAt: row.createdAt,
  };
}

export async function getMessageThread(
  userId: string,
  messageId: string,
): Promise<ThreadMessageDTO[]> {
  const anchor = await prisma.message.findFirst({
    where: { id: messageId, recipientId: userId, deletedAt: null },
    select: { aliasId: true },
  });
  if (!anchor) return [];

  const rows = await prisma.message.findMany({
    where: { aliasId: anchor.aliasId, deletedAt: null },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: 40,
    select: {
      id: true,
      recipientId: true,
      mediaType: true,
      text: true,
      createdAt: true,
    },
  });

  return rows.map((row) => ({
    id: row.id,
    direction: row.recipientId === userId ? 'incoming' : 'outgoing',
    mediaType: row.mediaType,
    text: row.text,
    createdAt: row.createdAt,
  }));
}

export async function getUser7DayStats(recipientId: string): Promise<WeeklyStatPointDTO[]> {
  const today = getUtcDateOnly();
  const start = new Date(today.getTime() - 6 * 86_400_000);
  const rows = await prisma.message.findMany({
    where: { recipientId, deletedAt: null, createdAt: { gte: start } },
    select: { createdAt: true },
  });

  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = row.createdAt.toISOString().slice(0, 10);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const series: WeeklyStatPointDTO[] = [];
  for (let i = 0; i < 7; i += 1) {
    const key = new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    series.push({ date: key, count: counts.get(key) ?? 0 });
  }
  return series;
}

export async function exportUserMessages(recipientId: string) {
  const rows = await prisma.message.findMany({
    where: { recipientId, deletedAt: null },
    orderBy: { createdAt: 'desc' },
    take: 500,
    select: {
      id: true,
      mediaType: true,
      text: true,
      identityMode: true,
      isStarred: true,
      createdAt: true,
      alias: { select: { aliasNumber: true } },
      sender: { select: { firstName: true, username: true, telegramId: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    sender:
      row.identityMode === 'REVEALED'
        ? row.sender.username
          ? `@${row.sender.username}`
          : (row.sender.firstName ?? `ناشناس #${String(row.alias.aliasNumber)}`)
        : `ناشناس #${String(row.alias.aliasNumber)}`,
    mediaType: row.mediaType,
    text: row.text,
    isStarred: row.isStarred,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function getMessageMediaFileId(
  recipientId: string,
  messageId: string,
): Promise<{ fileId: string; mediaType: MessageMediaType } | null> {
  const row = await prisma.message.findFirst({
    where: { id: messageId, recipientId, deletedAt: null },
    select: { telegramFileId: true, mediaType: true },
  });
  if (!row?.telegramFileId) return null;
  return { fileId: row.telegramFileId, mediaType: row.mediaType };
}
