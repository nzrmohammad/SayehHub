import { timingSafeEqual } from 'node:crypto';
import { prisma } from '@sayeh/db';
import type { Bot } from 'grammy';
import type { Update } from 'grammy/types';
import { createBot } from '../bot/create-bot.js';
import { decryptSecret } from '../lib/crypto.js';
import { logger } from '../lib/logger.js';

interface CachedTenantBot {
  bot: Bot;
  webhookSecret: string;
  subscriptionUntilMs: number | null;
  metaCheckedAt: number;
  cachedAt: number;
  lastUsedAt: number;
}

const MAX_CACHED_TENANTS = 25;
const CACHE_TTL_MS = 15 * 60_000;
const META_TTL_MS = 30_000;

export interface ActiveTenantCredential {
  token: string;
  username: string | null;
}

const tenantCache = new Map<string, CachedTenantBot>();
let activeTokensCache: { entries: ActiveTenantCredential[]; fetchedAt: number } | null = null;
const ACTIVE_TOKENS_TTL_MS = 60_000;

export function evictTenantBot(tenantId: string): void {
  activeTokensCache = null;
  const entry = tenantCache.get(tenantId);
  if (!entry) return;
  tenantCache.delete(tenantId);
  logger.info({ tenantId }, 'Evicted tenant bot from dispatcher cache');
}

export async function getActiveTenantBotTokens(): Promise<ActiveTenantCredential[]> {
  const now = Date.now();
  if (activeTokensCache && now - activeTokensCache.fetchedAt <= ACTIVE_TOKENS_TTL_MS) {
    return activeTokensCache.entries;
  }
  const rows = await prisma.tenantBot.findMany({
    where: {
      status: 'ACTIVE',
      OR: [{ subscriptionUntil: null }, { subscriptionUntil: { gt: new Date(now) } }],
    },
    select: { id: true, encryptedToken: true, username: true },
    take: 100,
  });
  const entries: ActiveTenantCredential[] = [];
  for (const row of rows) {
    try {
      entries.push({ token: decryptSecret(row.encryptedToken), username: row.username });
    } catch {
      logger.warn({ tenantId: row.id }, 'Failed to decrypt tenant bot token for initData check');
    }
  }
  activeTokensCache = { entries, fetchedAt: now };
  return entries;
}

export function getTenantCacheSize(): number {
  return tenantCache.size;
}

export function isValidTelegramUpdate(payload: unknown): payload is Update {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'update_id' in payload &&
    typeof (payload as { update_id?: unknown }).update_id === 'number'
  );
}

function pruneExpiredAndOverflow(now: number): void {
  for (const [id, entry] of tenantCache) {
    if (now - entry.cachedAt > CACHE_TTL_MS) {
      tenantCache.delete(id);
    }
  }
  while (tenantCache.size >= MAX_CACHED_TENANTS) {
    let oldestId: string | null = null;
    let oldestTime = Infinity;
    for (const [id, entry] of tenantCache) {
      if (entry.lastUsedAt < oldestTime) {
        oldestTime = entry.lastUsedAt;
        oldestId = id;
      }
    }
    if (!oldestId) break;
    tenantCache.delete(oldestId);
  }
}

export type DispatchTenantResult =
  { ok: true } | { ok: false; reason: 'forbidden' | 'invalid_update' | 'dispatch_error' };

/**
 * Verifies tenant status, subscription, and webhook secret (timing-safe),
 * then dispatches the Telegram Update through a cached, isolated grammY Bot instance
 * (with Master Admin commands disabled).
 */
export async function dispatchTenantUpdate(
  tenantId: string,
  providedSecret: string,
  payload: unknown,
): Promise<DispatchTenantResult> {
  if (!isValidTelegramUpdate(payload)) {
    return { ok: false, reason: 'invalid_update' };
  }

  const now = Date.now();
  let entry = tenantCache.get(tenantId);
  const metaFresh = entry !== undefined && now - entry.metaCheckedAt <= META_TTL_MS;

  if (metaFresh && entry) {
    if (entry.subscriptionUntilMs !== null && entry.subscriptionUntilMs <= now) {
      evictTenantBot(tenantId);
      return { ok: false, reason: 'forbidden' };
    }
    const expectedBuf = Buffer.from(entry.webhookSecret, 'utf8');
    const providedBuf = Buffer.from(providedSecret, 'utf8');
    if (expectedBuf.length !== providedBuf.length || !timingSafeEqual(expectedBuf, providedBuf)) {
      return { ok: false, reason: 'forbidden' };
    }
    try {
      entry.lastUsedAt = now;
      await entry.bot.handleUpdate(payload);
      return { ok: true };
    } catch (err) {
      logger.error(
        { tenantId, errorName: err instanceof Error ? err.name : 'UnknownError' },
        'Tenant webhook update dispatch failed',
      );
      return { ok: false, reason: 'dispatch_error' };
    }
  }

  const row = await prisma.tenantBot.findUnique({
    where: { id: tenantId },
    select: {
      id: true,
      displayName: true,
      status: true,
      webhookSecret: true,
      encryptedToken: true,
      showWatermark: true,
      subscriptionUntil: true,
    },
  });

  if (row?.status !== 'ACTIVE') {
    evictTenantBot(tenantId);
    return { ok: false, reason: 'forbidden' };
  }
  const subscriptionUntilMs = row.subscriptionUntil ? row.subscriptionUntil.getTime() : null;
  if (subscriptionUntilMs !== null && subscriptionUntilMs <= now) {
    evictTenantBot(tenantId);
    return { ok: false, reason: 'forbidden' };
  }

  const expectedBuf = Buffer.from(row.webhookSecret, 'utf8');
  const providedBuf = Buffer.from(providedSecret, 'utf8');
  if (expectedBuf.length !== providedBuf.length || !timingSafeEqual(expectedBuf, providedBuf)) {
    return { ok: false, reason: 'forbidden' };
  }

  try {
    if (!entry || now - entry.cachedAt > CACHE_TTL_MS) {
      pruneExpiredAndOverflow(now);
      const token = decryptSecret(row.encryptedToken);
      const bot = createBot({
        token,
        includeAdmin: false,
      });
      await bot.init();
      entry = {
        bot,
        webhookSecret: row.webhookSecret,
        subscriptionUntilMs,
        metaCheckedAt: now,
        cachedAt: now,
        lastUsedAt: now,
      };
      tenantCache.set(tenantId, entry);
    } else {
      entry.webhookSecret = row.webhookSecret;
      entry.subscriptionUntilMs = subscriptionUntilMs;
      entry.metaCheckedAt = now;
      entry.lastUsedAt = now;
    }

    await entry.bot.handleUpdate(payload);
    return { ok: true };
  } catch (err) {
    logger.error(
      { tenantId, errorName: err instanceof Error ? err.name : 'UnknownError' },
      'Tenant webhook update dispatch failed',
    );
    return { ok: false, reason: 'dispatch_error' };
  }
}
