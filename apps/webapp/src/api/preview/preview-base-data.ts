import {
  DEFAULT_AUTOMOD_RULES,
  DEFAULT_DYNAMIC_COPY,
  DEFAULT_FEATURE_FLAGS,
  DEFAULT_TOPIC_LOG_CONFIG,
} from '@sayeh/shared';
import type {
  AutoModRules,
  DynamicCopyConfig,
  FeatureFlags,
  PaymentGatewayConfig,
  PollItem,
  PromoCodeItem,
  QuickReplyItem,
  ScheduledPostItem,
  SponsorChannelItem,
  StorePackageItem,
  SupportTicketItem,
  TenantBotItem,
  TopicLogConfig,
  UserSettings,
  WalletOrderItem,
} from '../../types';

export const now = Date.now();
export const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();
export const daysAgoDate = (d: number) => new Date(now - d * 86_400_000).toISOString().slice(0, 10);

export const _previewAcceptsMessages = true;
export const _previewMaintenance = false;
export const _previewFlags: FeatureFlags = { ...DEFAULT_FEATURE_FLAGS };
export const _previewTopicConfig: TopicLogConfig = { ...DEFAULT_TOPIC_LOG_CONFIG };
export const _previewAutoMod: AutoModRules = {
  ...DEFAULT_AUTOMOD_RULES,
  globalBannedWords: ['کلاهبرداری', 'فیشینگ'],
};
export const _previewCms: DynamicCopyConfig = { ...DEFAULT_DYNAMIC_COPY };
export const _previewPromos: PromoCodeItem[] = [
  {
    id: 'pr-1',
    code: 'SAYEH50',
    rewardType: 'CREDITS',
    rewardValue: 50,
    maxUses: 100,
    usedCount: 24,
    isActive: true,
    expiresAt: new Date(now + 14 * 86_400_000).toISOString(),
    createdAt: hoursAgo(48),
  },
];
export const _previewPackages: StorePackageItem[] = [
  {
    id: 'pkg-1',
    code: 'extra_link',
    title: '+۱ لینک اختصاصی',
    description: 'ظرفیت ساخت لینک جدید دائمی',
    category: 'USER_PERK',
    priceStars: 25,
    priceToman: 50_000,
    creditReward: 0,
    durationDays: 0,
    maxUsers: 0,
    bonusLinks: 1,
    badge: 'محبوب',
    isActive: true,
  },
  {
    id: 'pkg-2',
    code: 'pro_month',
    title: 'اشتراک Sayeh Pro (۳۰ روزه)',
    description: 'دور زدن اسپانسر + تم‌های پرو + ۱۵ لینک اضافه',
    category: 'USER_PERK',
    priceStars: 100,
    priceToman: 199_000,
    creditReward: 0,
    durationDays: 30,
    maxUsers: 0,
    bonusLinks: 15,
    badge: 'ویژه',
    isActive: true,
  },
  {
    id: 'pkg-3',
    code: 'tenant_pro',
    title: 'ربات اختصاصی Pro',
    description: 'تا ۱۰٬۰۰۰ کاربر • بدون واترمارک',
    category: 'TENANT_PLAN',
    priceStars: 250,
    priceToman: 490_000,
    creditReward: 0,
    durationDays: 30,
    maxUsers: 10_000,
    bonusLinks: 0,
    badge: 'پرفروش',
    isActive: true,
  },
];

export const _previewRoles: {
  telegramId: string;
  role: 'SUPER_ADMIN' | 'MODERATOR' | 'SUPPORT' | 'FINANCE';
  label: string;
}[] = [
  { telegramId: '123456789', role: 'SUPER_ADMIN', label: 'مالک اصلی' },
  { telegramId: '987654321', role: 'MODERATOR', label: 'ناظر گزارش‌ها' },
];

export const _previewGateways: PaymentGatewayConfig = {
  starsEnabled: true,
  cardEnabled: true,
  tonEnabled: true,
  cardNumber: '6037-9975-1234-5678',
  cardHolder: 'محمد نظری',
  bankName: 'بانک ملی',
  tomanPerCredit: 2_000,
  tonWalletAddress: 'EQC-DemoSayehHubWalletAddress1234567890',
  tonRateToman: 450_000,
  toncenterApiKeySet: true,
  smsWebhookSecretSet: true,
};

export const _previewOrders: WalletOrderItem[] = [
  {
    id: 'ord-1',
    code: 'C2C-A1B2',
    gateway: 'CARD_TO_CARD',
    baseToman: 100_000,
    uniqueToman: 100_347,
    creditAmount: 50,
    expectedTon: null,
    tonAddress: null,
    memo: null,
    status: 'PENDING',
    expiresAt: new Date(now + 40 * 60_000).toISOString(),
    createdAt: hoursAgo(0.1),
  },
];

export const _previewTickets: SupportTicketItem[] = [
  {
    id: 'tk-1',
    userId: 'u-1',
    userLabel: 'علی (@ali_dev)',
    subject: 'پیشنهاد ویژگی جدید',
    message: 'سلام، میشه زمان‌بندی روی لینک‌ها هم دقیق‌تر بشه؟',
    reply: null,
    status: 'OPEN',
    createdAt: hoursAgo(3),
    updatedAt: hoursAgo(3),
  },
];
export const _previewTenants: TenantBotItem[] = [
  {
    id: 'tn-1',
    ownerId: 'u-1',
    ownerLabel: 'علی (@ali_dev)',
    botTelegramId: '7711223344',
    username: 'AliSecretBot',
    displayName: 'ربات ناشناس علی',
    maskedToken: '7711223344:***x9Pq',
    status: 'PENDING_APPROVAL',
    plan: 'PRO',
    monthlyPriceStars: 250,
    subscriptionUntil: new Date(now + 28 * 86_400_000).toISOString(),
    showWatermark: false,
    maxUsers: 10_000,
    rejectReason: null,
    approvedAt: null,
    createdAt: hoursAgo(2),
  },
  {
    id: 'tn-2',
    ownerId: 'u-3',
    ownerLabel: 'سارا (@sara_design)',
    botTelegramId: '8822334455',
    username: 'SaraInboxBot',
    displayName: 'صندوق سارا',
    maskedToken: '8822334455:***k2Lm',
    status: 'ACTIVE',
    plan: 'ENTERPRISE',
    monthlyPriceStars: 600,
    subscriptionUntil: new Date(now + 19 * 86_400_000).toISOString(),
    showWatermark: false,
    maxUsers: 100_000,
    rejectReason: null,
    approvedAt: hoursAgo(40),
    createdAt: hoursAgo(50),
  },
];
export const _previewCreditBalance = 140;
export const _previewIsPro = false;
export const _previewProUntil: string | null = null;

export const _previewSponsors: SponsorChannelItem[] = [
  {
    id: 'sp-ch-1',
    username: 'sayeh_updates',
    title: 'کانال رسمی سایه',
    inviteUrl: 'https://t.me/sayeh_updates',
    isActive: true,
    orderIndex: 0,
  },
];

export const _previewScheduledPosts: ScheduledPostItem[] = [
  {
    id: 'sp-1',
    channel: 'sayeh_updates',
    text: 'پیام ناشناس منتخب ساعت پیش: طراحی جدید خیلی خفنه!',
    publishAt: new Date(now + 45 * 60_000).toISOString(),
    status: 'PENDING',
    createdAt: hoursAgo(0.2),
  },
];

export const _previewSettings: UserSettings = {
  allowPhoto: true,
  allowVoice: true,
  allowVideo: true,
  allowSticker: true,
  allowAudio: true,
  allowDocument: false,
  blockLinks: true,
  accentTheme: 'violet',
  language: 'fa',
  channelUsername: 'sayeh_updates',
  quietStartHour: 1,
  quietEndHour: 8,
  gateNewSenders: false,
  raidProtection: true,
  anonymizeVoice: true,
  autoReplyEnabled: false,
  autoReplyText: 'الان آنلاین نیستم، امشب همه پیام‌ها رو می‌خونم!',
};

export const _previewQuickReplies: QuickReplyItem[] = [
  { id: 'qr-1', text: 'مرسی از انرژی خوبت ❤️' },
  { id: 'qr-2', text: 'به زودی مفصل جواب می‌دم 🙌' },
];

export const _previewPolls: PollItem[] = [
  {
    id: 'poll-1',
    code: 'poll_demo1',
    question: 'ظاهر شیشه‌ای جدید سایه چطور شده؟',
    isActive: true,
    totalVotes: 48,
    createdAt: hoursAgo(6),
    options: [
      { id: 'po-1', label: 'عالی و خفن 🔥', voteCount: 34 },
      { id: 'po-2', label: 'خوب، جای بهتر شدن داره', voteCount: 11 },
      { id: 'po-3', label: 'تم قبلی بهتر بود', voteCount: 3 },
    ],
  },
];
