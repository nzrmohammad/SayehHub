import { prisma, type MessageMediaType } from '@sayeh/db';
import {
  computeSpamFingerprint,
  containsExternalLink,
  containsPhishingPattern,
  isMusicLinkOnly,
  isWithinQuietHours,
  LIMITS,
  normalizeForFilter,
} from '@sayeh/shared';
import { containsBlockedWord } from './moderation.service.js';
import { getAutoModRules } from './ops-config.service.js';
import { getOrCreateUserSettings, isMediaTypeAllowed } from './settings.service.js';
import { getOrCreateAnonymousAlias, getUtcDateOnly } from './user.service.js';
import type {
  ReplyFailure,
  ReplyResult,
  SendMessageFailure,
  SendMessageResult,
} from './message-types.js';

export * from './message-types.js';
export * from './message-queries.service.js';
export * from './message-actions.service.js';

export async function sendAnonymousMessage(input: {
  senderId: string;
  recipientId: string;
  shareLinkId: string;
  mediaType: MessageMediaType;
  text: string | null;
  telegramFileId: string | null;
  replyToId?: string;
  shareIdentity?: boolean;
}): Promise<SendMessageResult | SendMessageFailure> {
  if (input.senderId === input.recipientId) {
    return { ok: false, reason: 'self' };
  }

  const [recipient, senderRow, block, linkRow] = await Promise.all([
    prisma.user.findUnique({
      where: { id: input.recipientId },
      select: {
        id: true,
        telegramId: true,
        acceptsMessages: true,
        isBanned: true,
      },
    }),
    prisma.user.findUnique({
      where: { id: input.senderId },
      select: { firstName: true, username: true, telegramId: true },
    }),
    prisma.block.findUnique({
      where: {
        blockerId_blockedId: { blockerId: input.recipientId, blockedId: input.senderId },
      },
      select: { id: true },
    }),
    prisma.shareLink.findUnique({
      where: { id: input.shareLinkId },
      select: {
        isActive: true,
        expiresAt: true,
        maxMessages: true,
        raidPausedUntil: true,
        _count: { select: { messages: true } },
      },
    }),
  ]);

  if (!recipient || recipient.isBanned || !recipient.acceptsMessages) {
    return { ok: false, reason: 'unavailable' };
  }
  if (
    !linkRow ||
    !linkRow.isActive ||
    (linkRow.expiresAt && linkRow.expiresAt.getTime() <= Date.now()) ||
    (linkRow.maxMessages !== null && linkRow._count.messages >= linkRow.maxMessages)
  ) {
    return { ok: false, reason: 'unavailable' };
  }
  if (linkRow.raidPausedUntil && linkRow.raidPausedUntil.getTime() > Date.now()) {
    return { ok: false, reason: 'raid_paused' };
  }

  if (block) {
    return { ok: false, reason: 'blocked' };
  }

  // Run independent filter, Auto-Mod, and settings lookups concurrently.
  const [hasBlockedWord, autoMod, recipientSettings] = await Promise.all([
    containsBlockedWord(recipient.id, input.text),
    getAutoModRules(),
    getOrCreateUserSettings(recipient.id),
  ]);

  if (hasBlockedWord) {
    return { ok: false, reason: 'filtered' };
  }

  // Enforce global Auto-Mod rules configured in Admin -> Settings -> Auto-Mod.
  if (autoMod.enabled) {
    if (autoMod.blockPhishingPatterns && containsPhishingPattern(input.text)) {
      return { ok: false, reason: 'filtered' };
    }
    if (input.text && autoMod.globalBannedWords.length > 0) {
      const normalizedBody = normalizeForFilter(input.text);
      const hitGlobal = autoMod.globalBannedWords.some((w) => {
        const nw = normalizeForFilter(w);
        return nw.length > 0 && normalizedBody.includes(nw);
      });
      if (hitGlobal) {
        return { ok: false, reason: 'filtered' };
      }
    }
    const dayStart = getUtcDateOnly();
    const sentToday = await prisma.message.count({
      where: { senderId: input.senderId, createdAt: { gte: dayStart } },
    });
    if (sentToday >= autoMod.maxDailyMessagesPerSender) {
      return { ok: false, reason: 'raid_paused' };
    }
  }
  if (!isMediaTypeAllowed(recipientSettings, input.mediaType)) {
    return { ok: false, reason: 'media_disabled' };
  }
  if (
    recipientSettings.blockLinks &&
    input.text &&
    containsExternalLink(input.text) &&
    !isMusicLinkOnly(input.text)
  ) {
    return { ok: false, reason: 'link_blocked' };
  }

  const alias = await getOrCreateAnonymousAlias(recipient.id, input.senderId);
  const today = getUtcDateOnly();

  if (recipientSettings.raidProtection) {
    const recentLinkCount = await prisma.message.count({
      where: {
        shareLinkId: input.shareLinkId,
        createdAt: { gte: new Date(Date.now() - LIMITS.RAID_WINDOW_SECONDS * 1000) },
      },
    });
    if (recentLinkCount >= LIMITS.RAID_THRESHOLD_MESSAGES) {
      await prisma.shareLink.update({
        where: { id: input.shareLinkId },
        data: { raidPausedUntil: new Date(Date.now() + LIMITS.RAID_PAUSE_MINUTES * 60_000) },
      });
      return { ok: false, reason: 'raid_paused' };
    }
  }

  const priorFromAlias = await prisma.message.count({
    where: { aliasId: alias.id, recipientId: recipient.id, deletedAt: null },
  });
  const gatedRequest = recipientSettings.gateNewSenders && priorFromAlias === 0;

  const normalizedHash = computeSpamFingerprint(input.text);
  let isFlaggedSpam = false;
  if (normalizedHash) {
    const dupRecipients = await prisma.message.findMany({
      where: {
        senderId: input.senderId,
        normalizedHash,
        recipientId: { not: recipient.id },
        createdAt: { gte: new Date(Date.now() - LIMITS.DUPLICATE_SPAM_WINDOW_MINUTES * 60_000) },
      },
      distinct: ['recipientId'],
      select: { recipientId: true },
    });
    isFlaggedSpam = dupRecipients.length >= LIMITS.DUPLICATE_SPAM_MIN_RECIPIENTS - 1;
  }

  const shareIdentity = input.shareIdentity === true;
  const identityMode = shareIdentity ? 'REVEALED' : 'ANONYMOUS';

  const created = await prisma.$transaction(async (tx) => {
    const msg = await tx.message.create({
      data: {
        recipientId: recipient.id,
        senderId: input.senderId,
        aliasId: alias.id,
        shareLinkId: input.shareLinkId,
        replyToId: input.replyToId ?? null,
        mediaType: input.mediaType,
        text: input.text,
        telegramFileId: input.telegramFileId,
        identityMode,
        isApproved: !gatedRequest,
        isFlaggedSpam,
        normalizedHash,
      },
      select: {
        id: true,
        aliasId: true,
        mediaType: true,
        text: true,
        telegramFileId: true,
        isRead: true,
        isStarred: true,
        isApproved: true,
        isHighlighted: true,
        isFlaggedSpam: true,
        tipStars: true,
        createdAt: true,
      },
    });

    if (isFlaggedSpam) {
      await tx.report.create({
        data: {
          reporterId: recipient.id,
          messageId: msg.id,
          reason: 'AUTO_DUPLICATE_SPAM',
          status: 'OPEN',
        },
      });
    }

    await tx.user.update({
      where: { id: recipient.id },
      data: {
        receivedCount: { increment: 1 },
        ...(gatedRequest ? {} : { unreadCount: { increment: 1 } }),
      },
    });

    await tx.dailyStats.upsert({
      where: { date: today },
      create: { date: today, messagesSent: 1, ...(isFlaggedSpam ? { reportsOpened: 1 } : {}) },
      update: {
        messagesSent: { increment: 1 },
        ...(isFlaggedSpam ? { reportsOpened: { increment: 1 } } : {}),
      },
    });

    return msg;
  });

  const tehranHour = new Date(Date.now() + LIMITS.TEHRAN_UTC_OFFSET_MINUTES * 60_000).getUTCHours();
  const inQuietHours =
    gatedRequest ||
    isWithinQuietHours(
      tehranHour,
      recipientSettings.quietStartHour,
      recipientSettings.quietEndHour,
    );

  return {
    ok: true,
    deliveryTelegramId: recipient.telegramId,
    inQuietHours,
    gatedRequest,
    ...(shareIdentity && senderRow
      ? {
          senderIdentity: {
            firstName: senderRow.firstName ?? senderRow.telegramId.toString(),
            username: senderRow.username,
            telegramId: senderRow.telegramId.toString(),
          },
        }
      : {}),
    message: {
      ...created,
      identityMode,
      ...(shareIdentity && senderRow
        ? {
            revealedName: senderRow.firstName,
            revealedUsername: senderRow.username,
            revealedTelegramId: senderRow.telegramId.toString(),
          }
        : {}),
      reaction: null,
      tag: null,
      isPinned: false,
      aliasNumber: alias.aliasNumber,
      isBlocked: false,
    },
  };
}

export async function getReplyTargetForUser(
  userId: string,
  messageId: string,
): Promise<{ role: 'recipient' | 'sender'; aliasNumber: number } | null> {
  const msg = await prisma.message.findFirst({
    where: { id: messageId, deletedAt: null },
    select: {
      recipientId: true,
      senderId: true,
      alias: { select: { aliasNumber: true } },
    },
  });
  if (!msg) return null;

  if (msg.recipientId === userId) {
    return { role: 'recipient', aliasNumber: msg.alias.aliasNumber };
  }
  if (msg.senderId === userId) {
    return { role: 'sender', aliasNumber: msg.alias.aliasNumber };
  }
  return null;
}

export async function sendReplyToMessage(input: {
  actorUserId: string;
  targetMessageId: string;
  role: 'recipient' | 'sender';
  mediaType: MessageMediaType;
  text: string | null;
  telegramFileId: string | null;
}): Promise<ReplyResult | ReplyFailure> {
  const original = await prisma.message.findFirst({
    where: { id: input.targetMessageId, deletedAt: null },
    select: {
      id: true,
      recipientId: true,
      senderId: true,
      aliasId: true,
      alias: { select: { aliasNumber: true } },
      sender: { select: { telegramId: true, isBanned: true } },
      recipient: { select: { telegramId: true, isBanned: true, acceptsMessages: true } },
    },
  });

  if (!original) {
    return { ok: false, reason: 'not_found' };
  }

  // Recipient replying back to the anonymous sender (without storing it in recipient's own inbox)
  if (input.role === 'recipient') {
    if (original.recipientId !== input.actorUserId) {
      return { ok: false, reason: 'not_found' };
    }
    if (original.sender.isBanned) {
      return { ok: false, reason: 'unavailable' };
    }

    const today = getUtcDateOnly();
    const replyMsg = await prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          recipientId: original.senderId,
          senderId: original.recipientId,
          aliasId: original.aliasId,
          replyToId: original.id,
          mediaType: input.mediaType,
          text: input.text,
          telegramFileId: input.telegramFileId,
        },
        select: { id: true },
      });

      // Keep recipient counters consistent since original.senderId receives this reply in their inbox.
      await tx.user.update({
        where: { id: original.senderId },
        data: {
          receivedCount: { increment: 1 },
          unreadCount: { increment: 1 },
        },
      });

      await tx.dailyStats.upsert({
        where: { date: today },
        create: { date: today, messagesSent: 1 },
        update: { messagesSent: { increment: 1 } },
      });

      return created;
    });

    return {
      ok: true,
      messageId: replyMsg.id,
      aliasId: original.aliasId,
      aliasNumber: original.alias.aliasNumber,
      targetTelegramId: original.sender.telegramId,
      targetRole: 'sender',
    };
  }

  // Anonymous sender continuing the thread to the original recipient
  if (original.senderId !== input.actorUserId) {
    return { ok: false, reason: 'not_found' };
  }

  const [block, hasBlockedWord, autoMod, recipientSettings] = await Promise.all([
    prisma.block.findUnique({
      where: {
        blockerId_blockedId: { blockerId: original.recipientId, blockedId: original.senderId },
      },
      select: { id: true },
    }),
    containsBlockedWord(original.recipientId, input.text),
    getAutoModRules(),
    getOrCreateUserSettings(original.recipientId),
  ]);
  if (block) {
    return { ok: false, reason: 'blocked' };
  }
  if (original.recipient.isBanned || !original.recipient.acceptsMessages) {
    return { ok: false, reason: 'unavailable' };
  }
  if (hasBlockedWord) {
    return { ok: false, reason: 'filtered' };
  }
  if (autoMod.enabled) {
    if (autoMod.blockPhishingPatterns && containsPhishingPattern(input.text)) {
      return { ok: false, reason: 'filtered' };
    }
    if (input.text && autoMod.globalBannedWords.length > 0) {
      const normalizedBody = normalizeForFilter(input.text);
      const hitGlobal = autoMod.globalBannedWords.some((w) => {
        const nw = normalizeForFilter(w);
        return nw.length > 0 && normalizedBody.includes(nw);
      });
      if (hitGlobal) {
        return { ok: false, reason: 'filtered' };
      }
    }
  }
  if (!isMediaTypeAllowed(recipientSettings, input.mediaType)) {
    return { ok: false, reason: 'unavailable' };
  }
  if (
    recipientSettings.blockLinks &&
    input.text &&
    containsExternalLink(input.text) &&
    !isMusicLinkOnly(input.text)
  ) {
    return { ok: false, reason: 'filtered' };
  }

  const today = getUtcDateOnly();
  const created = await prisma.$transaction(async (tx) => {
    const msg = await tx.message.create({
      data: {
        recipientId: original.recipientId,
        senderId: original.senderId,
        aliasId: original.aliasId,
        replyToId: original.id,
        mediaType: input.mediaType,
        text: input.text,
        telegramFileId: input.telegramFileId,
      },
      select: { id: true },
    });

    await tx.user.update({
      where: { id: original.recipientId },
      data: {
        receivedCount: { increment: 1 },
        unreadCount: { increment: 1 },
      },
    });

    await tx.dailyStats.upsert({
      where: { date: today },
      create: { date: today, messagesSent: 1 },
      update: { messagesSent: { increment: 1 } },
    });

    return msg;
  });

  return {
    ok: true,
    messageId: created.id,
    aliasId: original.aliasId,
    aliasNumber: original.alias.aliasNumber,
    targetTelegramId: original.recipient.telegramId,
    targetRole: 'recipient',
  };
}

/**
 * Lists recipient's received messages using composite (createdAt, id) cursor pagination.
 * Never uses OFFSET.
 */
