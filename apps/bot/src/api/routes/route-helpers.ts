import {
  designTokens,
  LIMITS,
  MESSAGE_TAGS,
  QUICK_REACTIONS,
  type AccentThemeId,
} from '@sayeh/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { isAdminTelegramId } from '../../bot/composers/admin.composer.js';
import { env } from '../../config/env.js';
import { getActiveTenantBotTokens } from '../../services/tenant-dispatcher.service.js';
import { upsertTelegramUser, type UserSummaryDTO } from '../../services/user.service.js';
import { verifyTelegramInitData } from '../telegram-auth.js';

export interface AuthenticatedContext {
  telegramId: number;
  isAdmin: boolean;
  botUsername: string;
  user: UserSummaryDTO;
}

const ACCENT_THEME_IDS = Object.keys(designTokens.accentThemes) as [
  AccentThemeId,
  ...AccentThemeId[],
];

export const messagesQuerySchema = z.object({
  filter: z
    .enum(['all', 'unread', 'starred', 'requests', 'unanswered', 'media', 'pinned'])
    .default('all'),
  cursor: z.string().min(1).optional(),
  q: z.string().max(100).optional(),
  tag: z.string().max(24).optional(),
});

export const tagBodySchema = z.object({
  tag: z.enum(MESSAGE_TAGS).nullable(),
});

export const quickReplyBodySchema = z.object({
  text: z.string().trim().min(1).max(160),
});

export const createPollBodySchema = z.object({
  question: z.string().trim().min(2).max(180),
  options: z.array(z.string().trim().min(1).max(60)).min(2).max(4),
});

export const publishBodySchema = z.object({
  replyText: z.string().trim().max(1000).optional(),
});

export const replyBodySchema = z.object({
  text: z.string().trim().min(1).max(LIMITS.MAX_MESSAGE_LENGTH),
});

export const createLinkSchema = z.object({
  label: z.string().trim().min(1).max(LIMITS.MAX_LINK_LABEL_LENGTH),
});

export const patchLinkSchema = z.object({
  toggleActive: z.boolean().optional(),
  prompt: z.string().trim().min(1).max(LIMITS.MAX_PROMPT_LENGTH).optional(),
  alias: z.string().trim().min(1).max(LIMITS.MAX_CUSTOM_ALIAS_LENGTH).optional(),
  expiresInHours: z
    .number()
    .int()
    .positive()
    .max(24 * 365)
    .nullable()
    .optional(),
  maxMessages: z.number().int().positive().max(10_000).nullable().optional(),
});

export const reactionBodySchema = z.object({
  reaction: z.enum(QUICK_REACTIONS).nullable(),
});

export const addWordSchema = z.object({
  word: z.string().trim().min(1).max(LIMITS.MAX_BLOCKED_WORD_LENGTH),
});

export const broadcastSchema = z.object({
  text: z.string().trim().min(1).max(LIMITS.MAX_MESSAGE_LENGTH),
  segment: z.enum(['all', 'active_7d', 'fa', 'en', 'has_links']).default('all'),
});

export const broadcastStatusSchema = z.object({
  status: z.enum(['PAUSED', 'RUNNING', 'CANCELLED']),
});

export const bulkIdsSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100),
  banned: z.boolean().optional(),
});

export const featureFlagsPatchSchema = z.object({
  allowVoice: z.boolean().optional(),
  allowPhoto: z.boolean().optional(),
  allowReveal: z.boolean().optional(),
  allowPolls: z.boolean().optional(),
  allowRegistration: z.boolean().optional(),
  allowStarsTips: z.boolean().optional(),
  requireSponsorJoin: z.boolean().optional(),
});

export const topicLogPatchSchema = z.object({
  enabled: z.boolean().optional(),
  logGroupId: z.string().max(64).nullable().optional(),
  reportsTopicId: z.number().int().positive().nullable().optional(),
  spamTopicId: z.number().int().positive().nullable().optional(),
  paymentsTopicId: z.number().int().positive().nullable().optional(),
  usersTopicId: z.number().int().positive().nullable().optional(),
  systemTopicId: z.number().int().positive().nullable().optional(),
  auditTopicId: z.number().int().positive().nullable().optional(),
});

export const sponsorCreateSchema = z.object({
  username: z.string().trim().min(3).max(64),
  title: z.string().trim().min(1).max(80),
  inviteUrl: z.string().url().optional().nullable(),
  maxJoins: z.number().int().positive().max(1_000_000).optional().nullable(),
  expiresInDays: z.number().int().positive().max(365).optional().nullable(),
});

export const promoCreateSchema = z.object({
  code: z.string().trim().min(3).max(32),
  rewardType: z.enum(['CREDITS', 'PRO_DAYS', 'EXTRA_LINKS']),
  rewardValue: z.number().int().positive().max(10_000),
  maxUses: z.number().int().positive().max(100_000).optional().nullable(),
  expiresInDays: z.number().int().positive().max(365).optional().nullable(),
});

export const promoRedeemSchema = z.object({
  code: z.string().trim().min(2).max(32),
});

export const aliasNoteSchema = z.object({
  note: z.string().max(160).nullable(),
});

export const ticketCreateSchema = z.object({
  subject: z.string().trim().min(2).max(80),
  message: z.string().trim().min(4).max(1000),
});

export const ticketReplySchema = z.object({
  reply: z.string().trim().min(1).max(1000),
  close: z.boolean().optional(),
});

export const autoModPatchSchema = z.object({
  enabled: z.boolean().optional(),
  globalBannedWords: z.array(z.string().trim().min(1).max(40)).max(200).optional(),
  maxDailyMessagesPerSender: z.number().int().min(5).max(10_000).optional(),
  blockPhishingPatterns: z.boolean().optional(),
});

export const cmsPatchSchema = z.object({
  welcomeText: z.string().trim().min(1).max(1000).optional(),
  helpText: z.string().trim().min(1).max(1000).optional(),
  rulesText: z.string().trim().min(1).max(1000).optional(),
  storeBanner: z.string().trim().min(1).max(300).optional(),
});

export const tenantSubmitSchema = z.object({
  displayName: z.string().trim().min(2).max(60),
  token: z.string().trim().min(20).max(120),
  plan: z.enum(['FREE', 'PRO', 'ENTERPRISE']).default('FREE'),
});

export const tenantRenewSchema = z.object({
  plan: z.enum(['FREE', 'PRO', 'ENTERPRISE']),
});

export const tenantReviewSchema = z.object({
  action: z.enum(['approve', 'reject', 'suspend']),
  reason: z.string().trim().max(200).optional(),
});

export const packageUpsertSchema = z.object({
  id: z.string().min(1).optional(),
  code: z.string().trim().min(2).max(40),
  title: z.string().trim().min(2).max(80),
  description: z.string().trim().min(2).max(240),
  category: z.enum(['USER_PERK', 'TENANT_PLAN', 'CREDIT_PACK']),
  priceStars: z.number().int().min(0).max(100_000),
  priceToman: z.number().int().min(0).max(100_000_000),
  creditReward: z.number().int().min(0).max(100_000).optional(),
  durationDays: z.number().int().min(0).max(3650).optional(),
  maxUsers: z.number().int().min(0).max(1_000_000).optional(),
  bonusLinks: z.number().int().min(0).max(1000).optional(),
  badge: z.string().trim().max(24).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const gatewaysPatchSchema = z.object({
  starsEnabled: z.boolean().optional(),
  cardEnabled: z.boolean().optional(),
  tonEnabled: z.boolean().optional(),
  cardNumber: z.string().max(32).nullable().optional(),
  cardHolder: z.string().max(80).nullable().optional(),
  bankName: z.string().max(60).nullable().optional(),
  tomanPerCredit: z.number().int().min(100).max(1_000_000).optional(),
  tonWalletAddress: z.string().max(120).nullable().optional(),
  tonRateToman: z.number().int().min(1_000).max(100_000_000).optional(),
  toncenterApiKey: z.string().max(160).nullable().optional(),
  smsWebhookSecret: z.string().min(12).max(120).optional(),
});

export const topupAmountSchema = z.object({
  baseToman: z.number().int().min(10_000).max(50_000_000),
});

export const smsWebhookSchema = z.object({
  text: z.string().min(3).max(1000),
});

export const legalRecordSchema = z.object({
  justification: z.string().trim().min(5).max(240),
});

export const roleUpsertSchema = z.object({
  telegramId: z.string().regex(/^\d{5,15}$/),
  role: z.enum(['SUPER_ADMIN', 'MODERATOR', 'SUPPORT', 'FINANCE']),
  label: z.string().trim().min(1).max(40),
});

export const userPerksPatchSchema = z.object({
  isPro: z.boolean().optional(),
  addBonusLinks: z.number().int().min(1).max(50).optional(),
  creditDelta: z.number().int().min(-10_000).max(10_000).optional(),
});

export const scheduledPostCreateSchema = z.object({
  messageId: z.string().min(1).optional(),
  text: z.string().trim().min(1).max(1500),
  delayMinutes: z.number().int().min(1).max(10_080).optional(),
});

export const redeemStarsSchema = z.object({
  itemId: z.enum(['extra_link', 'pro_month', 'sponsor_bypass']),
});

export const userSettingsPatchSchema = z.object({
  allowPhoto: z.boolean().optional(),
  allowVoice: z.boolean().optional(),
  allowVideo: z.boolean().optional(),
  allowSticker: z.boolean().optional(),
  allowAudio: z.boolean().optional(),
  allowDocument: z.boolean().optional(),
  blockLinks: z.boolean().optional(),
  accentTheme: z.enum(ACCENT_THEME_IDS).optional(),
  language: z.enum(['fa', 'en']).optional(),
  channelUsername: z.string().max(64).nullable().optional(),
  quietStartHour: z.number().int().min(0).max(23).nullable().optional(),
  quietEndHour: z.number().int().min(0).max(23).nullable().optional(),
  gateNewSenders: z.boolean().optional(),
  raidProtection: z.boolean().optional(),
  anonymizeVoice: z.boolean().optional(),
  autoReplyEnabled: z.boolean().optional(),
  autoReplyText: z.string().max(240).nullable().optional(),
});

export const appConfigPatchSchema = z.object({
  maintenanceMode: z.boolean().optional(),
  featureFlags: featureFlagsPatchSchema.optional(),
});

export const banBodySchema = z.object({
  banned: z.boolean(),
});

export async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<AuthenticatedContext | null> {
  const rawInitData = request.headers['x-telegram-init-data'];
  const initData = typeof rawInitData === 'string' ? rawInitData : '';
  let isPrimaryBot = true;
  let botUsername = env.BOT_USERNAME;
  let verified = verifyTelegramInitData(initData, env.BOT_TOKEN);

  if (!verified && initData.trim()) {
    const tenantCreds = await getActiveTenantBotTokens();
    for (const cred of tenantCreds) {
      const candidate = verifyTelegramInitData(initData, cred.token);
      if (candidate) {
        verified = candidate;
        isPrimaryBot = false;
        if (cred.username) botUsername = cred.username;
        break;
      }
    }
  }

  if (!verified) {
    await reply.code(401).send({ error: 'INVALID_INIT_DATA' });
    return null;
  }

  const user = await upsertTelegramUser({
    telegramId: BigInt(verified.id),
    ...(verified.username ? { username: verified.username } : {}),
    firstName: verified.first_name,
  });

  const isAdmin = isPrimaryBot && isAdminTelegramId(verified.id);
  if (user.isBanned && !isAdmin) {
    await reply.code(403).send({ error: 'USER_BANNED' });
    return null;
  }

  return {
    telegramId: verified.id,
    isAdmin,
    botUsername,
    user,
  };
}

export async function authenticateAdmin(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<AuthenticatedContext | null> {
  const auth = await authenticate(request, reply);
  if (!auth) return null;
  if (!auth.isAdmin) {
    await reply.code(403).send({ error: 'FORBIDDEN' });
    return null;
  }
  return auth;
}
