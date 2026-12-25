import { prisma } from '@sayeh/db';
import {
  type AutoModRules,
  DEFAULT_AUTOMOD_RULES,
  DEFAULT_DYNAMIC_COPY,
  type DynamicCopyConfig,
} from '@sayeh/shared';
import { TtlCache } from '../lib/ttl-cache.js';

const AUTOMOD_KEY = 'automod_rules';
const CMS_KEY = 'dynamic_copy';
const OPS_CACHE_TTL_MS = 60_000;

const autoModCache = new TtlCache<AutoModRules>(OPS_CACHE_TTL_MS, 4);
const dynamicCopyCache = new TtlCache<DynamicCopyConfig>(OPS_CACHE_TTL_MS, 4);

export async function getAutoModRules(): Promise<AutoModRules> {
  const cached = autoModCache.get(AUTOMOD_KEY);
  if (cached) return { ...cached, globalBannedWords: [...cached.globalBannedWords] };

  const row = await prisma.appConfig.findUnique({ where: { key: AUTOMOD_KEY } });
  if (typeof row?.value !== 'object' || row.value === null) {
    const fallback = { ...DEFAULT_AUTOMOD_RULES, globalBannedWords: [] };
    autoModCache.set(AUTOMOD_KEY, fallback);
    return { ...fallback, globalBannedWords: [] };
  }
  const raw = row.value as Partial<Record<keyof AutoModRules, unknown>>;
  const result: AutoModRules = {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_AUTOMOD_RULES.enabled,
    globalBannedWords: Array.isArray(raw.globalBannedWords)
      ? raw.globalBannedWords.filter((w): w is string => typeof w === 'string')
      : [],
    maxDailyMessagesPerSender:
      typeof raw.maxDailyMessagesPerSender === 'number' && raw.maxDailyMessagesPerSender > 0
        ? raw.maxDailyMessagesPerSender
        : DEFAULT_AUTOMOD_RULES.maxDailyMessagesPerSender,
    blockPhishingPatterns:
      typeof raw.blockPhishingPatterns === 'boolean'
        ? raw.blockPhishingPatterns
        : DEFAULT_AUTOMOD_RULES.blockPhishingPatterns,
  };
  autoModCache.set(AUTOMOD_KEY, result);
  return { ...result, globalBannedWords: [...result.globalBannedWords] };
}

export async function setAutoModRules(
  patch: Partial<AutoModRules>,
  actorTelegramId: bigint,
): Promise<AutoModRules> {
  const current = await getAutoModRules();
  const next: AutoModRules = { ...current, ...patch };
  await prisma.$transaction([
    prisma.appConfig.upsert({
      where: { key: AUTOMOD_KEY },
      create: { key: AUTOMOD_KEY, value: { ...next } },
      update: { value: { ...next } },
    }),
    prisma.auditLog.create({
      data: {
        actorId: actorTelegramId.toString(),
        action: 'AUTOMOD_RULES_UPDATED',
        targetType: 'AppConfig',
        targetId: AUTOMOD_KEY,
      },
    }),
  ]);
  autoModCache.set(AUTOMOD_KEY, {
    ...next,
    globalBannedWords: [...next.globalBannedWords],
  });
  return next;
}

export async function getDynamicCopy(): Promise<DynamicCopyConfig> {
  const cached = dynamicCopyCache.get(CMS_KEY);
  if (cached) return { ...cached };

  const row = await prisma.appConfig.findUnique({ where: { key: CMS_KEY } });
  if (typeof row?.value !== 'object' || row.value === null) {
    const fallback = { ...DEFAULT_DYNAMIC_COPY };
    dynamicCopyCache.set(CMS_KEY, fallback);
    return { ...fallback };
  }
  const raw = row.value as Partial<Record<keyof DynamicCopyConfig, unknown>>;
  const result: DynamicCopyConfig = {
    welcomeText:
      typeof raw.welcomeText === 'string' && raw.welcomeText.trim()
        ? raw.welcomeText
        : DEFAULT_DYNAMIC_COPY.welcomeText,
    helpText:
      typeof raw.helpText === 'string' && raw.helpText.trim()
        ? raw.helpText
        : DEFAULT_DYNAMIC_COPY.helpText,
    rulesText:
      typeof raw.rulesText === 'string' && raw.rulesText.trim()
        ? raw.rulesText
        : DEFAULT_DYNAMIC_COPY.rulesText,
    storeBanner:
      typeof raw.storeBanner === 'string' && raw.storeBanner.trim()
        ? raw.storeBanner
        : DEFAULT_DYNAMIC_COPY.storeBanner,
  };
  dynamicCopyCache.set(CMS_KEY, result);
  return { ...result };
}

export async function setDynamicCopy(
  patch: Partial<DynamicCopyConfig>,
  actorTelegramId: bigint,
): Promise<DynamicCopyConfig> {
  const current = await getDynamicCopy();
  const next: DynamicCopyConfig = { ...current, ...patch };
  await prisma.$transaction([
    prisma.appConfig.upsert({
      where: { key: CMS_KEY },
      create: { key: CMS_KEY, value: { ...next } },
      update: { value: { ...next } },
    }),
    prisma.auditLog.create({
      data: {
        actorId: actorTelegramId.toString(),
        action: 'DYNAMIC_COPY_UPDATED',
        targetType: 'AppConfig',
        targetId: CMS_KEY,
      },
    }),
  ]);
  dynamicCopyCache.set(CMS_KEY, { ...next });
  return next;
}

export interface FunnelStepDTO {
  label: string;
  count: number;
  percent: number;
}

export async function getConversionFunnel(): Promise<FunnelStepDTO[]> {
  const since7d = new Date(Date.now() - 7 * 86_400_000);
  const [total, withLinks, withMessages, active7d, proUsers] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { shareLinks: { some: {} } } }),
    prisma.user.count({ where: { receivedCount: { gt: 0 } } }),
    prisma.user.count({ where: { updatedAt: { gte: since7d } } }),
    prisma.user.count({
      where: { isPro: true, OR: [{ proUntil: null }, { proUntil: { gt: new Date() } }] },
    }),
  ]);
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
  return [
    { label: 'شروع ربات', count: total, percent: 100 },
    { label: 'دارای لینک', count: withLinks, percent: pct(withLinks) },
    { label: 'دریافت حداقل ۱ پیام', count: withMessages, percent: pct(withMessages) },
    { label: 'بازگشت ۷ روز اخیر', count: active7d, percent: pct(active7d) },
    { label: 'مشترک Sayeh Pro', count: proUsers, percent: pct(proUsers) },
  ];
}

export interface RevenueStatsDTO {
  totalCreditsIssued: number;
  totalCreditsRedeemed: number;
  activeProUsers: number;
  promoRedemptions: number;
  totalSponsorJoins: number;
}

export async function getRevenueStats(): Promise<RevenueStatsDTO> {
  const [issued, redeemed, activeProUsers, promoRedemptions, sponsorAgg] = await Promise.all([
    prisma.creditTransaction.aggregate({ where: { delta: { gt: 0 } }, _sum: { delta: true } }),
    prisma.creditTransaction.aggregate({ where: { delta: { lt: 0 } }, _sum: { delta: true } }),
    prisma.user.count({
      where: { isPro: true, OR: [{ proUntil: null }, { proUntil: { gt: new Date() } }] },
    }),
    prisma.promoRedemption.count(),
    prisma.sponsorChannel.aggregate({ _sum: { joinedCount: true } }),
  ]);

  return {
    totalCreditsIssued: issued._sum.delta ?? 0,
    totalCreditsRedeemed: Math.abs(redeemed._sum.delta ?? 0),
    activeProUsers,
    promoRedemptions,
    totalSponsorJoins: sponsorAgg._sum.joinedCount ?? 0,
  };
}
