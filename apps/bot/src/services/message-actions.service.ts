import { prisma } from '@sayeh/db';
import { getUtcDateOnly } from './user.service.js';

export async function setMessageReaction(
  recipientId: string,
  messageId: string,
  reaction: string | null,
): Promise<{ reaction: string | null; senderTelegramId: bigint; snippet: string } | null> {
  const row = await prisma.message.findFirst({
    where: { id: messageId, recipientId, deletedAt: null },
    select: {
      id: true,
      reaction: true,
      text: true,
      mediaType: true,
      sender: { select: { telegramId: true } },
    },
  });
  if (!row) return null;

  const next = row.reaction === reaction ? null : reaction;
  await prisma.message.update({
    where: { id: row.id },
    data: { reaction: next },
  });

  return {
    reaction: next,
    senderTelegramId: row.sender.telegramId,
    snippet: row.text ? row.text.slice(0, 60) : `[${row.mediaType}]`,
  };
}

export async function setMessageTag(
  recipientId: string,
  messageId: string,
  tag: string | null,
): Promise<boolean> {
  const res = await prisma.message.updateMany({
    where: { id: messageId, recipientId, deletedAt: null },
    data: { tag },
  });
  return res.count > 0;
}

export async function togglePinMessage(
  recipientId: string,
  messageId: string,
): Promise<{ ok: true; isPinned: boolean } | { ok: false; reason: 'not_found' | 'limit' }> {
  const row = await prisma.message.findFirst({
    where: { id: messageId, recipientId, deletedAt: null },
    select: { id: true, isPinned: true },
  });
  if (!row) return { ok: false, reason: 'not_found' };

  if (!row.isPinned) {
    const pinnedCount = await prisma.message.count({
      where: { recipientId, isPinned: true, deletedAt: null },
    });
    if (pinnedCount >= 3) return { ok: false, reason: 'limit' };
  }

  const updated = await prisma.message.update({
    where: { id: row.id },
    data: { isPinned: !row.isPinned },
    select: { isPinned: true },
  });
  return { ok: true, isPinned: updated.isPinned };
}

export async function toggleStarMessage(
  recipientId: string,
  messageId: string,
): Promise<boolean | null> {
  const row = await prisma.message.findFirst({
    where: { id: messageId, recipientId, deletedAt: null },
    select: { id: true, isStarred: true },
  });
  if (!row) return null;

  const updated = await prisma.message.update({
    where: { id: row.id },
    data: { isStarred: !row.isStarred },
    select: { isStarred: true },
  });
  return updated.isStarred;
}

export async function softDeleteMessage(recipientId: string, messageId: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const row = await tx.message.findFirst({
      where: { id: messageId, recipientId, deletedAt: null },
      select: { id: true, isRead: true, isApproved: true },
    });
    if (!row) return false;

    const updated = await tx.message.updateMany({
      where: { id: row.id, recipientId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (updated.count === 0) return false;

    await tx.user.updateMany({
      where: { id: recipientId, receivedCount: { gt: 0 } },
      data: { receivedCount: { decrement: 1 } },
    });

    if (!row.isRead && row.isApproved) {
      await tx.user.updateMany({
        where: { id: recipientId, unreadCount: { gt: 0 } },
        data: { unreadCount: { decrement: 1 } },
      });
    }

    return true;
  });
}

export async function deleteAllReadMessages(recipientId: string): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const res = await tx.message.updateMany({
      where: { recipientId, isRead: true, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (res.count > 0) {
      const remaining = await tx.message.count({
        where: { recipientId, deletedAt: null },
      });
      await tx.user.update({
        where: { id: recipientId },
        data: { receivedCount: remaining },
      });
    }
    return res.count;
  });
}

export async function toggleBlockByAlias(
  recipientId: string,
  aliasId: string,
): Promise<{ aliasNumber: number; blocked: boolean } | null> {
  const alias = await prisma.anonymousAlias.findFirst({
    where: { id: aliasId, recipientId },
    select: { senderId: true, aliasNumber: true },
  });
  if (!alias) return null;

  const existing = await prisma.block.findUnique({
    where: { blockerId_blockedId: { blockerId: recipientId, blockedId: alias.senderId } },
    select: { id: true },
  });

  if (existing) {
    await prisma.block.delete({ where: { id: existing.id } });
    return { aliasNumber: alias.aliasNumber, blocked: false };
  }

  await prisma.block.create({
    data: { blockerId: recipientId, blockedId: alias.senderId },
  });
  return { aliasNumber: alias.aliasNumber, blocked: true };
}

export async function reportMessage(
  reporterId: string,
  messageId: string,
): Promise<
  | { status: 'created'; aliasNumber: number; snippet: string }
  | { status: 'duplicate' }
  | { status: 'not_found' }
> {
  const msg = await prisma.message.findFirst({
    where: { id: messageId, recipientId: reporterId, deletedAt: null },
    select: {
      id: true,
      text: true,
      mediaType: true,
      alias: { select: { aliasNumber: true } },
    },
  });
  if (!msg) return { status: 'not_found' };

  const existing = await prisma.report.findFirst({
    where: { reporterId, messageId: msg.id },
    select: { id: true },
  });
  if (existing) return { status: 'duplicate' };

  const today = getUtcDateOnly();
  await prisma.$transaction(async (tx) => {
    await tx.report.create({
      data: { reporterId, messageId: msg.id },
    });
    await tx.dailyStats.upsert({
      where: { date: today },
      create: { date: today, reportsOpened: 1 },
      update: { reportsOpened: { increment: 1 } },
    });
  });

  const snippet = msg.text ? msg.text.slice(0, 200) : `[${msg.mediaType}]`;
  return { status: 'created', aliasNumber: msg.alias.aliasNumber, snippet };
}

export async function approveMessageRequest(
  recipientId: string,
  messageId: string,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const msg = await tx.message.findFirst({
      where: { id: messageId, recipientId, isApproved: false, deletedAt: null },
      select: { id: true, isRead: true },
    });
    if (!msg) return false;

    const res = await tx.message.updateMany({
      where: { id: msg.id, recipientId, isApproved: false, deletedAt: null },
      data: { isApproved: true },
    });
    if (res.count === 0) return false;

    if (!msg.isRead) {
      await tx.user.update({
        where: { id: recipientId },
        data: { unreadCount: { increment: 1 } },
      });
    }
    return true;
  });
}

export async function setAliasPrivateNote(
  recipientId: string,
  aliasId: string,
  note: string | null,
): Promise<boolean> {
  const trimmed = note?.trim() ? note.trim().slice(0, 160) : null;
  const res = await prisma.anonymousAlias.updateMany({
    where: { id: aliasId, recipientId },
    data: { privateNote: trimmed },
  });
  return res.count > 0;
}
