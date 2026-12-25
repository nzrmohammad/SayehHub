import { randomBytes, timingSafeEqual } from 'node:crypto';
import { prisma, type TenantBotPlan, type TenantBotStatus } from '@sayeh/db';
import { TENANT_PLANS } from '@sayeh/shared';
import { decryptSecret, encryptSecret, maskBotToken } from '../lib/crypto.js';
import { logger } from '../lib/logger.js';
import { env } from '../config/env.js';
import { evictTenantBot } from './tenant-dispatcher.service.js';

export interface TenantBotDTO {
  id: string;
  ownerId: string;
  ownerLabel?: string;
  botTelegramId: string | null;
  username: string | null;
  displayName: string;
  maskedToken: string;
  status: TenantBotStatus;
  plan: TenantBotPlan;
  monthlyPriceStars: number;
  subscriptionUntil: string | null;
  showWatermark: boolean;
  maxUsers: number;
  rejectReason: string | null;
  approvedAt: string | null;
  createdAt: string;
}

const BOT_TOKEN_PATTERN = /^\d{6,14}:[A-Za-z0-9_-]{30,50}$/;

function mapTenant(row: {
  id: string;
  ownerId: string;
  botTelegramId: bigint | null;
  username: string | null;
  displayName: string;
  maskedToken: string;
  status: TenantBotStatus;
  plan: TenantBotPlan;
  monthlyPriceStars: number;
  subscriptionUntil: Date | null;
  showWatermark: boolean;
  maxUsers: number;
  rejectReason: string | null;
  approvedAt: Date | null;
  createdAt: Date;
  owner?: { firstName: string | null; username: string | null; telegramId: bigint };
}): TenantBotDTO {
  const ownerLabel = row.owner
    ? (row.owner.firstName ??
      (row.owner.username ? `@${row.owner.username}` : row.owner.telegramId.toString()))
    : undefined;
  return {
    id: row.id,
    ownerId: row.ownerId,
    ...(ownerLabel ? { ownerLabel } : {}),
    botTelegramId: row.botTelegramId ? row.botTelegramId.toString() : null,
    username: row.username,
    displayName: row.displayName,
    maskedToken: row.maskedToken,
    status: row.status,
    plan: row.plan,
    monthlyPriceStars: row.monthlyPriceStars,
    subscriptionUntil: row.subscriptionUntil ? row.subscriptionUntil.toISOString() : null,
    showWatermark: row.showWatermark,
    maxUsers: row.maxUsers,
    rejectReason: row.rejectReason,
    approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function submitTenantBot(input: {
  ownerId: string;
  displayName: string;
  token: string;
  plan: TenantBotPlan;
}): Promise<
  | { ok: true; bot: TenantBotDTO }
  | { ok: false; reason: 'invalid_token' | 'duplicate_token' | 'telegram_rejected' }
> {
  const cleanToken = input.token.trim();
  if (!BOT_TOKEN_PATTERN.test(cleanToken)) {
    return { ok: false, reason: 'invalid_token' };
  }

  let botTelegramId: bigint | null = null;
  let username: string | null = null;

  try {
    const res = await fetch(`https://api.telegram.org/bot${cleanToken}/getMe`, {
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      result?: { id?: number; username?: string };
    };
    if (!res.ok || !data.ok || !data.result?.id) {
      return { ok: false, reason: 'telegram_rejected' };
    }
    botTelegramId = BigInt(data.result.id);
    username = data.result.username ?? null;
  } catch {
    return { ok: false, reason: 'telegram_rejected' };
  }

  const dup = await prisma.tenantBot.findUnique({ where: { botTelegramId } });
  if (dup) {
    return { ok: false, reason: 'duplicate_token' };
  }

  const planSpec = TENANT_PLANS.find((p) => p.id === input.plan) ?? TENANT_PLANS[0];
  const created = await prisma.tenantBot.create({
    data: {
      ownerId: input.ownerId,
      botTelegramId,
      username,
      displayName: input.displayName.trim(),
      encryptedToken: encryptSecret(cleanToken),
      maskedToken: maskBotToken(cleanToken),
      webhookSecret: randomBytes(24).toString('base64url'),
      status: 'PENDING_APPROVAL',
      plan: input.plan,
      monthlyPriceStars: planSpec.monthlyStars,
      showWatermark: planSpec.showWatermark,
      maxUsers: planSpec.maxUsers,
    },
  });

  return { ok: true, bot: mapTenant(created) };
}

export async function listUserTenantBots(ownerId: string): Promise<TenantBotDTO[]> {
  const rows = await prisma.tenantBot.findMany({
    where: { ownerId },
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(mapTenant);
}

export async function deleteUserTenantBot(ownerId: string, tenantId: string): Promise<boolean> {
  const existing = await prisma.tenantBot.findFirst({ where: { id: tenantId, ownerId } });
  if (!existing) return false;
  try {
    const token = decryptSecret(existing.encryptedToken);
    await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`, {
      signal: AbortSignal.timeout(4000),
    }).catch(() => undefined);
  } catch {
    // Ignore webhook cleanup errors
  }
  await prisma.tenantBot.delete({ where: { id: tenantId } });
  evictTenantBot(tenantId);
  return true;
}

export async function renewTenantSubscription(
  ownerId: string,
  tenantId: string,
  plan: TenantBotPlan,
): Promise<{ ok: true; bot: TenantBotDTO } | { ok: false; reason: 'not_found' | 'insufficient' }> {
  const spec = TENANT_PLANS.find((p) => p.id === plan);
  if (!spec) return { ok: false, reason: 'not_found' };

  return prisma.$transaction(async (tx) => {
    const existing = await tx.tenantBot.findFirst({ where: { id: tenantId, ownerId } });
    if (!existing) return { ok: false, reason: 'not_found' as const };

    if (spec.monthlyStars > 0) {
      // Serialize concurrent renewals per owner to prevent balance double-spend.
      await tx.$executeRaw`SELECT id FROM "User" WHERE id = ${ownerId} FOR UPDATE`;
      const agg = await tx.creditTransaction.aggregate({
        where: { userId: ownerId },
        _sum: { delta: true },
      });
      const balance = agg._sum.delta ?? 0;
      if (balance < spec.monthlyStars) {
        return { ok: false, reason: 'insufficient' as const };
      }
      await tx.creditTransaction.create({
        data: {
          userId: ownerId,
          delta: -spec.monthlyStars,
          reason: `TENANT_PLAN_${plan}`,
          referenceId: tenantId,
        },
      });
    }

    const base =
      existing.subscriptionUntil && existing.subscriptionUntil.getTime() > Date.now()
        ? existing.subscriptionUntil.getTime()
        : Date.now();

    const updated = await tx.tenantBot.update({
      where: { id: tenantId },
      data: {
        plan,
        monthlyPriceStars: spec.monthlyStars,
        showWatermark: spec.showWatermark,
        maxUsers: spec.maxUsers,
        subscriptionUntil: spec.monthlyStars > 0 ? new Date(base + 30 * 86_400_000) : null,
      },
    });
    return { ok: true as const, bot: mapTenant(updated) };
  });
}

export async function listAdminTenantBots(
  status: TenantBotStatus | 'ALL' = 'ALL',
): Promise<TenantBotDTO[]> {
  const rows = await prisma.tenantBot.findMany({
    where: status === 'ALL' ? {} : { status },
    orderBy: { createdAt: 'desc' },
    include: { owner: { select: { firstName: true, username: true, telegramId: true } } },
  });
  return rows.map(mapTenant);
}

export async function reviewTenantBot(input: {
  actorTelegramId: bigint;
  tenantId: string;
  action: 'approve' | 'reject' | 'suspend';
  reason?: string;
}): Promise<TenantBotDTO | null> {
  const existing = await prisma.tenantBot.findUnique({ where: { id: input.tenantId } });
  if (!existing) return null;

  const nextStatus: TenantBotStatus =
    input.action === 'approve' ? 'ACTIVE' : input.action === 'reject' ? 'REJECTED' : 'SUSPENDED';

  // Wire or clear dynamic Telegram webhook when WEBHOOK_URL is configured.
  if (env.WEBHOOK_URL) {
    try {
      const token = decryptSecret(existing.encryptedToken);
      if (nextStatus === 'ACTIVE') {
        const base = env.WEBHOOK_URL.replace(/\/telegram\/webhook.*$/, '');
        const hookUrl = `${base}/telegram/webhook/${existing.id}`;
        const hookRes = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: hookUrl, secret_token: existing.webhookSecret }),
          signal: AbortSignal.timeout(5000),
        });
        if (!hookRes.ok) {
          logger.warn(
            { tenantId: existing.id, status: hookRes.status },
            'Tenant setWebhook returned non-OK status',
          );
        }
      } else {
        const delRes = await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`, {
          signal: AbortSignal.timeout(5000),
        });
        if (!delRes.ok) {
          logger.warn(
            { tenantId: existing.id, status: delRes.status },
            'Tenant deleteWebhook returned non-OK status',
          );
        }
      }
    } catch (err) {
      logger.warn({ err, tenantId: existing.id }, 'Tenant webhook sync failed');
    }
  }

  const [updated] = await prisma.$transaction([
    prisma.tenantBot.update({
      where: { id: input.tenantId },
      data: {
        status: nextStatus,
        ...(nextStatus === 'ACTIVE'
          ? { approvedAt: new Date(), rejectReason: null }
          : { rejectReason: input.reason ?? null }),
      },
      include: { owner: { select: { firstName: true, username: true, telegramId: true } } },
    }),
    prisma.auditLog.create({
      data: {
        actorId: input.actorTelegramId.toString(),
        action: `TENANT_BOT_${input.action.toUpperCase()}`,
        targetType: 'TenantBot',
        targetId: input.tenantId,
      },
    }),
  ]);
  if (nextStatus !== 'ACTIVE') {
    evictTenantBot(input.tenantId);
  }
  return mapTenant(updated);
}

export async function verifyTenantWebhookSecret(
  tenantId: string,
  providedSecret: string,
): Promise<boolean> {
  const row = await prisma.tenantBot.findUnique({
    where: { id: tenantId },
    select: { status: true, webhookSecret: true, subscriptionUntil: true },
  });
  if (row?.status !== 'ACTIVE') return false;
  if (row.subscriptionUntil && row.subscriptionUntil.getTime() <= Date.now()) return false;
  const a = Buffer.from(row.webhookSecret, 'utf8');
  const b = Buffer.from(providedSecret, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Finds active paid tenant bots expiring within the next `daysAhead` days
 * so the scheduler can dispatch automated renewal reminders to their owners.
 */
export async function findExpiringTenantBots(daysAhead = 3) {
  const now = new Date();
  const limit = new Date(now.getTime() + daysAhead * 86_400_000);
  return prisma.tenantBot.findMany({
    where: {
      status: 'ACTIVE',
      plan: { not: 'FREE' },
      subscriptionUntil: { gt: now, lte: limit },
    },
    select: {
      id: true,
      displayName: true,
      plan: true,
      subscriptionUntil: true,
      owner: { select: { telegramId: true } },
    },
  });
}
