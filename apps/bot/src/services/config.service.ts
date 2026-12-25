import { prisma } from '@sayeh/db';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@sayeh/shared';
import { TtlCache } from '../lib/ttl-cache.js';

const MAINTENANCE_KEY = 'maintenance_mode';
const FEATURE_FLAGS_KEY = 'feature_flags';
const CONFIG_CACHE_TTL_MS = 30_000;

const featureFlagsCache = new TtlCache<FeatureFlags>(CONFIG_CACHE_TTL_MS, 4);
const maintenanceCache = new TtlCache<boolean>(CONFIG_CACHE_TTL_MS, 4);

export interface AppConfigDTO {
  maintenanceMode: boolean;
  featureFlags: FeatureFlags;
}

export async function getFeatureFlags(): Promise<FeatureFlags> {
  const cached = featureFlagsCache.get(FEATURE_FLAGS_KEY);
  if (cached) return { ...cached };

  const row = await prisma.appConfig.findUnique({
    where: { key: FEATURE_FLAGS_KEY },
    select: { value: true },
  });
  if (typeof row?.value !== 'object' || row.value === null) {
    const fallback = { ...DEFAULT_FEATURE_FLAGS };
    featureFlagsCache.set(FEATURE_FLAGS_KEY, fallback);
    return { ...fallback };
  }
  const raw = row.value as Partial<Record<keyof FeatureFlags, unknown>>;
  const result: FeatureFlags = {
    allowVoice:
      typeof raw.allowVoice === 'boolean' ? raw.allowVoice : DEFAULT_FEATURE_FLAGS.allowVoice,
    allowPhoto:
      typeof raw.allowPhoto === 'boolean' ? raw.allowPhoto : DEFAULT_FEATURE_FLAGS.allowPhoto,
    allowReveal:
      typeof raw.allowReveal === 'boolean' ? raw.allowReveal : DEFAULT_FEATURE_FLAGS.allowReveal,
    allowPolls:
      typeof raw.allowPolls === 'boolean' ? raw.allowPolls : DEFAULT_FEATURE_FLAGS.allowPolls,
    allowRegistration:
      typeof raw.allowRegistration === 'boolean'
        ? raw.allowRegistration
        : DEFAULT_FEATURE_FLAGS.allowRegistration,
    allowStarsTips:
      typeof raw.allowStarsTips === 'boolean'
        ? raw.allowStarsTips
        : DEFAULT_FEATURE_FLAGS.allowStarsTips,
    requireSponsorJoin:
      typeof raw.requireSponsorJoin === 'boolean'
        ? raw.requireSponsorJoin
        : DEFAULT_FEATURE_FLAGS.requireSponsorJoin,
  };
  featureFlagsCache.set(FEATURE_FLAGS_KEY, result);
  return { ...result };
}

export async function getAppConfig(): Promise<AppConfigDTO> {
  const cachedMaintenance = maintenanceCache.get(MAINTENANCE_KEY);
  const [maintenanceMode, featureFlags] = await Promise.all([
    cachedMaintenance !== undefined
      ? Promise.resolve(cachedMaintenance)
      : prisma.appConfig
          .findUnique({
            where: { key: MAINTENANCE_KEY },
            select: { value: true },
          })
          .then((row) => {
            const enabled =
              typeof row?.value === 'object' &&
              row.value !== null &&
              'enabled' in row.value &&
              Boolean((row.value as { enabled?: unknown }).enabled);
            maintenanceCache.set(MAINTENANCE_KEY, enabled);
            return enabled;
          }),
    getFeatureFlags(),
  ]);

  return { maintenanceMode, featureFlags };
}

export async function setMaintenanceMode(
  enabled: boolean,
  actorTelegramId: bigint,
): Promise<AppConfigDTO> {
  await prisma.$transaction([
    prisma.appConfig.upsert({
      where: { key: MAINTENANCE_KEY },
      create: { key: MAINTENANCE_KEY, value: { enabled } },
      update: { value: { enabled } },
    }),
    prisma.auditLog.create({
      data: {
        actorId: actorTelegramId.toString(),
        action: enabled ? 'MAINTENANCE_ENABLED' : 'MAINTENANCE_DISABLED',
        targetType: 'AppConfig',
        targetId: MAINTENANCE_KEY,
      },
    }),
  ]);

  maintenanceCache.set(MAINTENANCE_KEY, enabled);
  return getAppConfig();
}

export async function setFeatureFlags(
  patch: Partial<FeatureFlags>,
  actorTelegramId: bigint,
): Promise<AppConfigDTO> {
  const current = await getFeatureFlags();
  const next: FeatureFlags = { ...current, ...patch };
  await prisma.$transaction([
    prisma.appConfig.upsert({
      where: { key: FEATURE_FLAGS_KEY },
      create: { key: FEATURE_FLAGS_KEY, value: { ...next } },
      update: { value: { ...next } },
    }),
    prisma.auditLog.create({
      data: {
        actorId: actorTelegramId.toString(),
        action: 'FEATURE_FLAGS_UPDATED',
        targetType: 'AppConfig',
        targetId: FEATURE_FLAGS_KEY,
        metadata: { ...patch },
      },
    }),
  ]);

  featureFlagsCache.set(FEATURE_FLAGS_KEY, next);
  return getAppConfig();
}
