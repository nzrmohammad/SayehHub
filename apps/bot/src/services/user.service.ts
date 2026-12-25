import { randomBytes } from 'node:crypto';
import { prisma } from '@sayeh/db';
import { FA_MESSAGES, LIMITS } from '@sayeh/shared';

export interface UserSummaryDTO {
  id: string;
  defaultShareLinkId: string;
  linkCode: string;
  welcomePrompt: string;
  acceptsMessages: boolean;
  receivedCount: number;
  unreadCount: number;
  isBanned: boolean;
}

export interface InternalLinkTarget {
  recipientId: string;
  shareLinkId: string;
  welcomePrompt: string;
  acceptsMessages: boolean;
  isSelf: boolean;
}

function generateLinkCode(): string {
  // Base64url alphabet avoids ambiguous URL characters and matches Telegram deep-link rules.
  return randomBytes(Math.ceil(LIMITS.LINK_CODE_LENGTH * 0.75))
    .toString('base64url')
    .slice(0, LIMITS.LINK_CODE_LENGTH);
}

export function getUtcDateOnly(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export async function upsertTelegramUser(input: {
  telegramId: bigint;
  username?: string;
  firstName?: string;
}): Promise<UserSummaryDTO> {
  const existing = await prisma.user.findUnique({
    where: { telegramId: input.telegramId },
    select: {
      id: true,
      username: true,
      firstName: true,
      isActive: true,
      acceptsMessages: true,
      receivedCount: true,
      unreadCount: true,
      isBanned: true,
      shareLinks: {
        where: { isDefault: true },
        select: { id: true, code: true, prompt: true },
        take: 1,
      },
    },
  });

  if (existing) {
    const nextUsername = input.username ?? null;
    const nextFirstName = input.firstName ?? null;
    const needsProfileUpdate =
      existing.username !== nextUsername ||
      existing.firstName !== nextFirstName ||
      !existing.isActive;

    const current = needsProfileUpdate
      ? await prisma.user.update({
          where: { telegramId: input.telegramId },
          data: {
            username: nextUsername,
            firstName: nextFirstName,
            isActive: true,
          },
          select: {
            id: true,
            acceptsMessages: true,
            receivedCount: true,
            unreadCount: true,
          },
        })
      : existing;

    let defaultLink = existing.shareLinks[0];
    defaultLink ??= await prisma.shareLink.create({
      data: {
        userId: current.id,
        code: generateLinkCode(),
        prompt: FA_MESSAGES.defaultWelcomePrompt,
        isDefault: true,
      },
      select: { id: true, code: true, prompt: true },
    });

    return {
      id: current.id,
      defaultShareLinkId: defaultLink.id,
      linkCode: defaultLink.code,
      welcomePrompt: defaultLink.prompt,
      acceptsMessages: current.acceptsMessages,
      receivedCount: current.receivedCount,
      unreadCount: current.unreadCount,
      isBanned: existing.isBanned,
    };
  }

  const today = getUtcDateOnly();
  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        telegramId: input.telegramId,
        username: input.username ?? null,
        firstName: input.firstName ?? null,
        shareLinks: {
          create: {
            code: generateLinkCode(),
            prompt: FA_MESSAGES.defaultWelcomePrompt,
            isDefault: true,
          },
        },
      },
      select: {
        id: true,
        acceptsMessages: true,
        receivedCount: true,
        unreadCount: true,
        shareLinks: {
          where: { isDefault: true },
          select: { id: true, code: true, prompt: true },
          take: 1,
        },
      },
    });

    await tx.dailyStats.upsert({
      where: { date: today },
      create: { date: today, newUsers: 1 },
      update: { newUsers: { increment: 1 } },
    });

    return user;
  });

  const defaultLink = created.shareLinks[0];
  if (!defaultLink) {
    throw new Error('Default share link was not created for new user');
  }

  return {
    id: created.id,
    defaultShareLinkId: defaultLink.id,
    linkCode: defaultLink.code,
    welcomePrompt: defaultLink.prompt,
    acceptsMessages: created.acceptsMessages,
    receivedCount: created.receivedCount,
    unreadCount: created.unreadCount,
    isBanned: false,
  };
}

export async function findLinkTargetForSend(
  linkCode: string,
  viewerTelegramId: bigint,
): Promise<InternalLinkTarget | null> {
  const link = await prisma.shareLink.findUnique({
    where: { code: linkCode },
    select: {
      id: true,
      userId: true,
      prompt: true,
      isActive: true,
      expiresAt: true,
      maxMessages: true,
      _count: { select: { messages: true } },
      user: {
        select: {
          telegramId: true,
          acceptsMessages: true,
          isBanned: true,
        },
      },
    },
  });

  if (!link || !link.isActive || link.user.isBanned) {
    return null;
  }
  if (link.expiresAt && link.expiresAt.getTime() <= Date.now()) {
    return null;
  }
  if (link.maxMessages !== null && link._count.messages >= link.maxMessages) {
    return null;
  }

  const isSelf = link.user.telegramId === viewerTelegramId;
  if (!isSelf && link.user.acceptsMessages) {
    await prisma.shareLink.update({
      where: { id: link.id },
      data: { clickCount: { increment: 1 } },
    });
  }

  return {
    recipientId: link.userId,
    shareLinkId: link.id,
    welcomePrompt: link.prompt,
    acceptsMessages: link.user.acceptsMessages,
    isSelf,
  };
}

export async function toggleAcceptsMessages(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { acceptsMessages: true },
  });
  if (!user) {
    throw new Error('User not found');
  }
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { acceptsMessages: !user.acceptsMessages },
    select: { acceptsMessages: true },
  });
  return updated.acceptsMessages;
}

export async function updateShareLinkPrompt(
  userId: string,
  shareLinkId: string,
  prompt: string,
): Promise<boolean> {
  const result = await prisma.shareLink.updateMany({
    where: { id: shareLinkId, userId },
    data: { prompt },
  });
  return result.count > 0;
}

/**
 * Resolves a stable, collision-free anonymous alias for a (recipient, sender) pair
 * using the atomic `User.lastAliasNumber` counter.
 */
export async function getOrCreateAnonymousAlias(
  recipientId: string,
  senderId: string,
): Promise<{ id: string; aliasNumber: number }> {
  const existing = await prisma.anonymousAlias.findUnique({
    where: { recipientId_senderId: { recipientId, senderId } },
    select: { id: true, aliasNumber: true },
  });
  if (existing) {
    return existing;
  }

  return prisma.$transaction(async (tx) => {
    const inside = await tx.anonymousAlias.findUnique({
      where: { recipientId_senderId: { recipientId, senderId } },
      select: { id: true, aliasNumber: true },
    });
    if (inside) {
      return inside;
    }

    const updatedRecipient = await tx.user.update({
      where: { id: recipientId },
      data: { lastAliasNumber: { increment: 1 } },
      select: { lastAliasNumber: true },
    });

    return tx.anonymousAlias.create({
      data: {
        recipientId,
        senderId,
        aliasNumber: updatedRecipient.lastAliasNumber,
      },
      select: { id: true, aliasNumber: true },
    });
  });
}
