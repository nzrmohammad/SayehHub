import type {
  AccentThemeId,
  AppLanguage,
  AutoModRules,
  BroadcastSegment,
  DynamicCopyConfig,
  FeatureFlags,
  HistoryFilter,
  MessageTag,
  SenderActivityLevel,
  TopicLogConfig,
} from '@sayeh/shared';

export type MediaType = 'TEXT' | 'PHOTO' | 'VOICE' | 'VIDEO' | 'STICKER' | 'AUDIO' | 'DOCUMENT';
export type IdentityMode = 'ANONYMOUS' | 'REVEAL_REQUESTED' | 'REVEALED';

export interface UserSummary {
  id: string;
  defaultShareLinkId: string;
  linkCode: string;
  welcomePrompt: string;
  acceptsMessages: boolean;
  receivedCount: number;
  unreadCount: number;
  phoneVerified?: boolean;
}

export interface UserSettings {
  allowPhoto: boolean;
  allowVoice: boolean;
  allowVideo: boolean;
  allowSticker: boolean;
  allowAudio: boolean;
  allowDocument: boolean;
  blockLinks: boolean;
  accentTheme: AccentThemeId;
  language: AppLanguage;
  channelUsername: string | null;
  quietStartHour: number | null;
  quietEndHour: number | null;
  gateNewSenders: boolean;
  raidProtection: boolean;
  anonymizeVoice: boolean;
  autoReplyEnabled: boolean;
  autoReplyText: string | null;
}

export interface PromoCodeItem {
  id: string;
  code: string;
  rewardType: 'CREDITS' | 'PRO_DAYS' | 'EXTRA_LINKS';
  rewardValue: number;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export interface SupportTicketItem {
  id: string;
  userId: string;
  userLabel: string;
  subject: string;
  message: string;
  reply: string | null;
  status: 'OPEN' | 'ANSWERED' | 'CLOSED';
  createdAt: string;
  updatedAt: string;
}

export interface FunnelStep {
  label: string;
  count: number;
  percent: number;
}

export interface RevenueStats {
  totalCreditsIssued: number;
  totalCreditsRedeemed: number;
  activeProUsers: number;
  promoRedemptions: number;
  totalSponsorJoins: number;
}

export interface WeeklyDigest {
  weekMessages: number;
  unansweredCount: number;
  topTag: string | null;
  topReaction: string | null;
  peakHour: number | null;
  totalTipStars: number;
}

export interface ScheduledPostItem {
  id: string;
  channel: string;
  text: string;
  publishAt: string;
  status: string;
  createdAt: string;
}

export interface StarsStatus {
  balance: number;
  isPro: boolean;
  proUntil: string | null;
  bonusLinkSlots: number;
  catalog: readonly {
    id: 'extra_link' | 'pro_month' | 'sponsor_bypass' | 'credits_50';
    title: string;
    description: string;
    stars: number;
    creditCost: number;
    badge?: string;
  }[];
}

export interface SponsorChannelItem {
  id: string;
  username: string;
  title: string;
  inviteUrl: string | null;
  isActive: boolean;
  orderIndex: number;
  maxJoins?: number | null;
  joinedCount?: number;
  expiresAt?: string | null;
}

export interface SponsorCheckStatus {
  required: boolean;
  bypassedByPro: boolean;
  missingChannels: SponsorChannelItem[];
}

export interface SystemHealth {
  dbLatencyMs: number;
  uptimeSeconds: number;
  memoryRssMb: number;
  memoryHeapMb: number;
  serverRamTotalMb: number;
  serverRamUsedMb: number;
  serverRamPercent: number;
  cpuCores: number;
  cpuLoad1m: number;
  platform: string;
  activeTenantBots: number;
  pendingTenantBots: number;
  runningBroadcasts: number;
  pausedBroadcasts: number;
  pendingScheduledPosts: number;
  lastHourErrors403: number;
  lastHourErrors429: number;
}

export interface TenantBotItem {
  id: string;
  ownerId: string;
  ownerLabel?: string;
  botTelegramId: string | null;
  username: string | null;
  displayName: string;
  maskedToken: string;
  status: 'PENDING_APPROVAL' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';
  plan: 'FREE' | 'PRO' | 'ENTERPRISE';
  monthlyPriceStars: number;
  subscriptionUntil: string | null;
  showWatermark: boolean;
  maxUsers: number;
  rejectReason: string | null;
  approvedAt: string | null;
  createdAt: string;
}

export interface StorePackageItem {
  id: string;
  code: string;
  title: string;
  description: string;
  category: 'USER_PERK' | 'TENANT_PLAN' | 'CREDIT_PACK';
  priceStars: number;
  priceToman: number;
  creditReward: number;
  durationDays: number;
  maxUsers: number;
  bonusLinks: number;
  badge: string | null;
  isActive: boolean;
}

export interface PaymentGatewayConfig {
  starsEnabled: boolean;
  cardEnabled: boolean;
  tonEnabled: boolean;
  cardNumber: string | null;
  cardHolder: string | null;
  bankName: string | null;
  tomanPerCredit: number;
  tonWalletAddress: string | null;
  tonRateToman: number;
  toncenterApiKeySet?: boolean;
  smsWebhookSecretSet?: boolean;
}

export interface WalletOrderItem {
  id: string;
  code: string;
  gateway: 'STARS' | 'CARD_TO_CARD' | 'TON';
  baseToman: number;
  uniqueToman: number | null;
  creditAmount: number;
  expectedTon: string | null;
  tonAddress: string | null;
  memo: string | null;
  status: 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED';
  expiresAt: string;
  createdAt: string;
}

export interface OwnerWalletSummary {
  hasBot: boolean;
  botsCount: number;
  balanceCredits: number;
  balanceTomanEstimate: number;
  gateways: PaymentGatewayConfig;
  transactions: { id: string; delta: number; reason: string; createdAt: string }[];
  orders: WalletOrderItem[];
}

export interface LegalCaseRecord {
  caseId: string;
  reportId: string;
  reportStatus: string;
  reason: string | null;
  reportedAt: string;
  messageId: string;
  messageText: string | null;
  mediaType: string;
  messageCreatedAt: string;
  senderTelegramId: string;
  senderUsername: string | null;
  senderBanned: boolean;
  auditLoggedAt: string;
}

export interface AdminConfigResponse {
  maintenanceMode: boolean;
  featureFlags: FeatureFlags;
}

export interface QuickReplyItem {
  id: string;
  text: string;
}

export interface PollOptionItem {
  id: string;
  label: string;
  voteCount: number;
}

export interface PollItem {
  id: string;
  code: string;
  question: string;
  isActive: boolean;
  totalVotes: number;
  options: PollOptionItem[];
  createdAt: string;
}

export interface AdvancedUserStats {
  peakHour: number | null;
  replyRatePercent: number;
  topLinkLabel: string | null;
  topLinkClicks: number;
}

export interface MeResponse {
  user: UserSummary;
  settings: UserSettings;
  isAdmin: boolean;
  botUsername: string;
}

export interface MessageItem {
  id: string;
  aliasId: string;
  aliasNumber: number;
  mediaType: MediaType;
  text: string | null;
  telegramFileId: string | null;
  identityMode: IdentityMode;
  reaction: string | null;
  tag: string | null;
  isPinned: boolean;
  isApproved?: boolean;
  isHighlighted?: boolean;
  isFlaggedSpam?: boolean;
  tipStars?: number;
  clueTag?: string | null;
  aliasNote?: string | null;
  senderActivityLevel?: SenderActivityLevel;
  mediaUrl?: string | null;
  revealedName?: string | null;
  revealedUsername?: string | null;
  revealedTelegramId?: string | null;
  isRead: boolean;
  isStarred: boolean;
  isBlocked: boolean;
  createdAt: string;
}

export interface ThreadMessageItem {
  id: string;
  direction: 'incoming' | 'outgoing';
  mediaType: MediaType;
  text: string | null;
  createdAt: string;
}

export interface WeeklyPoint {
  date: string;
  count: number;
}

export interface DailyPoint {
  date: string;
  newUsers: number;
  messagesSent: number;
  reportsOpened: number;
}

export interface HistoryPageResponse {
  items: MessageItem[];
  nextCursor?: string;
  totalReceived: number;
  unreadCount: number;
}

export interface ShareLinkReport {
  linkId: string;
  clickCount: number;
  messageCount: number;
  uniqueSenders: number;
  unreadCount: number;
  unansweredCount: number;
  peakHour: number | null;
  topTag: string | null;
  topReaction: string | null;
  dailySeries: { date: string; count: number }[];
  mediaBreakdown: {
    text: number;
    voice: number;
    photo: number;
    music: number;
    other: number;
  };
}

export interface ShareLinkItem {
  id: string;
  code: string;
  label: string | null;
  prompt: string;
  isDefault: boolean;
  isActive: boolean;
  clickCount: number;
  messageCount: number;
  expiresAt: string | null;
  maxMessages: number | null;
}

export interface BlockedAliasItem {
  aliasId: string;
  aliasNumber: number;
  createdAt: string;
}

export interface BlockedWordItem {
  id: string;
  word: string;
}

export interface ReferralSummary {
  referralCode: string;
  invitedCount: number;
  bonusLinkSlots: number;
  nextBonusAt: number;
  creditBalance: number;
}

export interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  bannedUsers: number;
  totalMessages: number;
  openReports: number;
  todayNewUsers: number;
  todayMessages: number;
  todayReports: number;
}

export interface AdminUserItem {
  id: string;
  telegramId: string;
  username: string | null;
  firstName: string | null;
  isActive: boolean;
  isBanned: boolean;
  isPro: boolean;
  proUntil: string | null;
  bonusLinkSlots: number;
  receivedCount: number;
  sentCount: number;
  sentLast24h: number;
  openReportsCount: number;
  creditBalance: number;
  linksCount: number;
  avatarUrl?: string | null;
  createdAt: string;
}

export type AdminUserFilter = 'all' | 'active' | 'banned' | 'pro' | 'high_activity';
export type AdminUserSort = 'newest' | 'most_received' | 'most_sent';

export interface AdminReportSummary {
  id: string;
  messageId: string;
  mediaType: MediaType;
  snippet: string;
  reason?: string | null;
  status?: string;
  senderSentLast24h?: number;
  createdAt: string;
}

export interface AdminReportDetail {
  id: string;
  messageId: string;
  mediaType: MediaType;
  text: string | null;
  senderBanned: boolean;
}

export interface AuditLogItem {
  id: string;
  actorId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  createdAt: string;
}

export interface BroadcastItem {
  id: string;
  text: string;
  segment: string;
  status: string;
  totalCount: number;
  sentCount: number;
  failedCount: number;
  createdAt: string;
}

export type AppTab = 'inbox' | 'links' | 'store' | 'wallet' | 'polls' | 'settings';
export type {
  AccentThemeId,
  AppLanguage,
  AutoModRules,
  BroadcastSegment,
  DynamicCopyConfig,
  FeatureFlags,
  HistoryFilter,
  MessageTag,
  SenderActivityLevel,
  TopicLogConfig,
};
