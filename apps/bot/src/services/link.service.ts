import { randomBytes } from 'node:crypto';
import { prisma } from '@sayeh/db';
import { FA_MESSAGES, LIMITS } from '@sayeh/shared';

export interface ShareLinkDTO {
  id: string;
  code: string;
  label: string | null;
  prompt: string;
  isDefault: boolean;
  isActive: boolean;
  clickCount: number;
  messageCount: number;
  expiresAt: Date | null;
  maxMessages: number | null;
}

function generateLinkCode(): string {
  return randomBytes(Math.ceil(LIMITS.LINK_CODE_LENGTH * 0.75))
    .toString('base64url')
    .slice(0, LIMITS.LINK_CODE_LENGTH);
}

export async function listUserShareLinks(userId: string): Promise<ShareLinkDTO[]> {
  const rows = await prisma.shareLink.findMany({
    where: { userId },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      code: true,
      label: true,
      prompt: true,
      isDefault: true,
      isActive: true,
      clickCount: true,
      expiresAt: true,
      maxMessages: true,
      _count: { select: { messages: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    label: row.label,
    prompt: row.prompt,
    isDefault: row.isDefault,
    isActive: row.isActive,
    clickCount: row.clickCount,
    messageCount: row._count.messages,
    expiresAt: row.expiresAt,
    maxMessages: row.maxMessages,
  }));
}

export async function getUserShareLinkById(
  userId: string,
  linkId: string,
): Promise<ShareLinkDTO | null> {
  const row = await prisma.shareLink.findFirst({
    where: { id: linkId, userId },
    select: {
      id: true,
      code: true,
      label: true,
      prompt: true,
      isDefault: true,
      isActive: true,
      clickCount: true,
      expiresAt: true,
      maxMessages: true,
      _count: { select: { messages: true } },
    },
  });
  if (!row) return null;

  return {
    id: row.id,
    code: row.code,
    label: row.label,
    prompt: row.prompt,
    isDefault: row.isDefault,
    isActive: row.isActive,
    clickCount: row.clickCount,
    messageCount: row._count.messages,
    expiresAt: row.expiresAt,
    maxMessages: row.maxMessages,
  };
}

export async function createAdditionalShareLink(
  userId: string,
  label: string,
): Promise<{ ok: true; link: ShareLinkDTO } | { ok: false; reason: 'limit' }> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const [count, user] = await Promise.all([
      tx.shareLink.count({ where: { userId } }),
      tx.user.findUnique({ where: { id: userId }, select: { bonusLinkSlots: true } }),
    ]);
    const maxAllowed = LIMITS.MAX_LINKS_PER_USER + (user?.bonusLinkSlots ?? 0);
    if (count >= maxAllowed) {
      return { ok: false as const, reason: 'limit' as const };
    }

    const created = await tx.shareLink.create({
      data: {
        userId,
        code: generateLinkCode(),
        label,
        prompt: FA_MESSAGES.defaultWelcomePrompt,
        isDefault: false,
        isActive: true,
      },
      select: {
        id: true,
        code: true,
        label: true,
        prompt: true,
        isDefault: true,
        isActive: true,
        clickCount: true,
        expiresAt: true,
        maxMessages: true,
      },
    });

    return { ok: true as const, link: { ...created, messageCount: 0 } };
  });
}

export async function toggleShareLinkActive(
  userId: string,
  linkId: string,
): Promise<boolean | null> {
  const link = await prisma.shareLink.findFirst({
    where: { id: linkId, userId },
    select: { id: true, isActive: true },
  });
  if (!link) return null;

  const updated = await prisma.shareLink.update({
    where: { id: link.id },
    data: { isActive: !link.isActive },
    select: { isActive: true },
  });
  return updated.isActive;
}

export async function updateShareLinkAlias(
  userId: string,
  linkId: string,
  rawAlias: string,
): Promise<{ ok: true; code: string } | { ok: false; reason: 'invalid' | 'taken' | 'not_found' }> {
  const alias = rawAlias.trim();
  const lower = alias.toLowerCase();
  if (
    alias.length < LIMITS.MIN_CUSTOM_ALIAS_LENGTH ||
    alias.length > LIMITS.MAX_CUSTOM_ALIAS_LENGTH ||
    !LIMITS.CUSTOM_ALIAS_REGEX.test(alias) ||
    LIMITS.RESERVED_ALIAS_PREFIXES.some((prefix) => lower.startsWith(prefix))
  ) {
    return { ok: false, reason: 'invalid' };
  }

  const owned = await prisma.shareLink.findFirst({
    where: { id: linkId, userId },
    select: { id: true, code: true },
  });
  if (!owned) {
    return { ok: false, reason: 'not_found' };
  }
  if (owned.code === alias) {
    return { ok: true, code: alias };
  }

  const taken = await prisma.shareLink.findUnique({
    where: { code: alias },
    select: { id: true },
  });
  if (taken) {
    return { ok: false, reason: 'taken' };
  }

  try {
    const updated = await prisma.shareLink.update({
      where: { id: owned.id },
      data: { code: alias },
      select: { code: true },
    });
    return { ok: true, code: updated.code };
  } catch (err: unknown) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: unknown }).code === 'P2002'
    ) {
      return { ok: false, reason: 'taken' };
    }
    throw err;
  }
}

export async function updateShareLinkLimits(
  userId: string,
  linkId: string,
  patch: { expiresInHours?: number | null; maxMessages?: number | null },
): Promise<boolean> {
  const data: { expiresAt?: Date | null; maxMessages?: number | null } = {};
  if (patch.expiresInHours !== undefined) {
    data.expiresAt =
      patch.expiresInHours === null
        ? null
        : new Date(Date.now() + patch.expiresInHours * 3_600_000);
  }
  if (patch.maxMessages !== undefined) {
    data.maxMessages = patch.maxMessages;
  }
  const result = await prisma.shareLink.updateMany({
    where: { id: linkId, userId },
    data,
  });
  return result.count > 0;
}

export async function deleteShareLink(userId: string, linkId: string): Promise<boolean> {
  const result = await prisma.shareLink.deleteMany({
    where: { id: linkId, userId, isDefault: false },
  });
  return result.count > 0;
}
