import { prisma } from '@sayeh/db';
import { DEFAULT_TOPIC_LOG_CONFIG, escapeHtml, type TopicLogConfig } from '@sayeh/shared';
import type { Bot } from 'grammy';
import { logger } from '../lib/logger.js';
import { TtlCache } from '../lib/ttl-cache.js';

const TOPIC_CONFIG_KEY = 'topic_logging';
const topicConfigCache = new TtlCache<TopicLogConfig>(60_000, 4);

export type LogTopicKind = 'reports' | 'spam' | 'payments' | 'users' | 'system' | 'audit';

export async function getTopicLogConfig(): Promise<TopicLogConfig> {
  const cached = topicConfigCache.get(TOPIC_CONFIG_KEY);
  if (cached) return { ...cached };

  const row = await prisma.appConfig.findUnique({
    where: { key: TOPIC_CONFIG_KEY },
    select: { value: true },
  });
  if (typeof row?.value !== 'object' || row.value === null) {
    const fallback = { ...DEFAULT_TOPIC_LOG_CONFIG };
    topicConfigCache.set(TOPIC_CONFIG_KEY, fallback);
    return { ...fallback };
  }
  const raw = row.value as Partial<Record<keyof TopicLogConfig, unknown>>;
  const numOrNull = (v: unknown): number | null =>
    typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : null;
  const strOrNull = (v: unknown): string | null =>
    typeof v === 'string' && v.trim().length > 0 ? v.trim() : null;

  const result: TopicLogConfig = {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : false,
    logGroupId: strOrNull(raw.logGroupId),
    reportsTopicId: numOrNull(raw.reportsTopicId),
    spamTopicId: numOrNull(raw.spamTopicId),
    paymentsTopicId: numOrNull(raw.paymentsTopicId),
    usersTopicId: numOrNull(raw.usersTopicId),
    systemTopicId: numOrNull(raw.systemTopicId),
    auditTopicId: numOrNull(raw.auditTopicId),
  };
  topicConfigCache.set(TOPIC_CONFIG_KEY, result);
  return { ...result };
}

export async function setTopicLogConfig(
  patch: Partial<TopicLogConfig>,
  actorTelegramId: bigint,
): Promise<TopicLogConfig> {
  const current = await getTopicLogConfig();
  const next: TopicLogConfig = { ...current, ...patch };
  await prisma.$transaction([
    prisma.appConfig.upsert({
      where: { key: TOPIC_CONFIG_KEY },
      create: { key: TOPIC_CONFIG_KEY, value: { ...next } },
      update: { value: { ...next } },
    }),
    prisma.auditLog.create({
      data: {
        actorId: actorTelegramId.toString(),
        action: 'TOPIC_LOG_CONFIG_UPDATED',
        targetType: 'AppConfig',
        targetId: TOPIC_CONFIG_KEY,
      },
    }),
  ]);
  topicConfigCache.set(TOPIC_CONFIG_KEY, { ...next });
  return next;
}

function resolveThreadId(cfg: TopicLogConfig, kind: LogTopicKind): number | null {
  switch (kind) {
    case 'reports':
      return cfg.reportsTopicId;
    case 'spam':
      return cfg.spamTopicId;
    case 'payments':
      return cfg.paymentsTopicId;
    case 'users':
      return cfg.usersTopicId;
    case 'system':
      return cfg.systemTopicId;
    case 'audit':
      return cfg.auditTopicId;
  }
}

/**
 * Dispatches structured ops/moderation events to dedicated Telegram Supergroup Forum Topics.
 * Privacy rule: NEVER send ordinary users' private anonymous message contents or sender identities.
 */
export async function logEventToTopic(
  bot: Bot,
  kind: LogTopicKind,
  title: string,
  lines: string[],
): Promise<boolean> {
  try {
    const cfg = await getTopicLogConfig();
    if (!cfg.enabled || !cfg.logGroupId) {
      return false;
    }
    const threadId = resolveThreadId(cfg, kind);
    const body = [`<b>${escapeHtml(title)}</b>`, ...lines.map((l) => escapeHtml(l))].join('\n');

    await bot.api.sendMessage(cfg.logGroupId, body, {
      parse_mode: 'HTML',
      ...(threadId ? { message_thread_id: threadId } : {}),
    });
    return true;
  } catch (err) {
    logger.warn({ err, kind }, 'Failed to post ops event to Telegram forum topic');
    return false;
  }
}
