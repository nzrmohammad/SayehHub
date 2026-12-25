export const PROMPT_PRESETS = [
  'هرچی تو دلته بی‌نام برام بنویس...',
  'یه اعتراف بی‌نام کن!',
  'بزرگ‌ترین ایراد من از نظر تو چیه؟',
  'نمره شخصیت من از ۱۰ چنده و چرا؟',
  'اولین برداشتی که ازم داشتی چی بود؟',
  'یه نصیحت خوب و صادقانه بهم بکن',
] as const;

export const QUICK_REACTIONS = ['❤️', '😂', '🔥', '👀'] as const;
export type QuickReaction = (typeof QUICK_REACTIONS)[number];

export const MESSAGE_TAGS = ['اعتراف', 'سوال', 'انتقاد', 'شوخی', 'مهم', 'آهنگ'] as const;
export type MessageTag = (typeof MESSAGE_TAGS)[number];

/**
 * Optional playful sender clues (100% opt-in by the sender, never leaks identity).
 */
export const CLUE_TAGS = ['هم‌کلاسی', 'فامیل', 'رفیق قدیمی', 'فالور', 'همکار', 'غریبه'] as const;
export type ClueTag = (typeof CLUE_TAGS)[number];

export interface AutoModRules {
  enabled: boolean;
  globalBannedWords: string[];
  maxDailyMessagesPerSender: number;
  blockPhishingPatterns: boolean;
}

export const DEFAULT_AUTOMOD_RULES: AutoModRules = {
  enabled: true,
  globalBannedWords: [],
  maxDailyMessagesPerSender: 120,
  blockPhishingPatterns: true,
};

export interface DynamicCopyConfig {
  welcomeText: string;
  helpText: string;
  rulesText: string;
  storeBanner: string;
}

export const DEFAULT_DYNAMIC_COPY: DynamicCopyConfig = {
  welcomeText: 'به سایه خوش اومدی! لینک ارتباطی خودت رو بساز و با تأیید فرستنده پیام بگیر.',
  helpText:
    'از منوی پایین می‌تونی لینک‌هات رو بسازی، تاریخچه پیام‌ها رو ببینی و تنظیمات رو تغییر بدی.',
  rulesText: 'ارسال هرگونه توهین، تهدید، فیشینگ یا اسپم باعث مسدودسازی حساب می‌شود.',
  storeBanner: 'با Sayeh Pro عضویت اجباری اسپانسر حذف و تم‌های اختصاصی باز می‌شوند.',
};

export type AppLanguage = 'fa' | 'en';

export interface UiStrings {
  brand: string;
  subtitleUser: string;
  subtitleAdmin: string;
  // User 5-tab bar
  tabInbox: string;
  tabMessages: string;
  tabLinks: string;
  tabStore: string;
  tabPolls: string;
  tabSettings: string;
  // Admin 4-tab bar
  adminTabOverview: string;
  adminTabUsers: string;
  adminTabReports: string;
  adminTabOps: string;
  adminTabSettings: string;
  // Common
  loading: string;
  previewBadge: string;
  onlineBadge: string;
  adminBadge: string;
  totalMessages: string;
  unreadMessages: string;
  searchPlaceholder: string;
  peakHour: string;
  replyRate: string;
  topLink: string;
  weeklyTrend: string;
  receivedTitle: string;
  exportHtml: string;
  exportJson: string;
  clearRead: string;
  allTags: string;
  linksTitle: string;
  pollsTitle: string;
  settingsTitle: string;
  openInTelegramTitle: string;
  openInTelegramSubtitle: string;
  accountDeletedTitle: string;
  accountDeletedSubtitle: string;
  adminUnauthorizedTitle: string;
  adminUnauthorizedSubtitle: string;
}

export const UI_STRINGS: Record<AppLanguage, UiStrings> = {
  fa: {
    brand: 'سایه',
    subtitleUser: '',
    subtitleAdmin: 'پنل مدیریت مستقل',
    tabInbox: 'داشبورد',
    tabMessages: 'پیام‌ها',
    tabLinks: 'لینک‌ها',
    tabStore: 'فروشگاه',
    tabPolls: 'نظرسنجی',
    tabSettings: 'تنظیمات',
    adminTabOverview: 'داشبورد',
    adminTabUsers: 'کاربران',
    adminTabReports: 'گزارش‌ها',
    adminTabOps: 'ابزارها',
    adminTabSettings: 'تنظیمات',
    loading: 'در حال بارگذاری...',
    previewBadge: 'پیش‌نمایش',
    onlineBadge: 'آنلاین',
    adminBadge: 'ادمین',
    totalMessages: 'کل پیام‌ها',
    unreadMessages: 'خوانده‌نشده',
    searchPlaceholder: 'جستجو در متن پیام‌ها...',
    peakHour: 'شلوغ‌ترین ساعت',
    replyRate: 'نرخ پاسخگویی',
    topLink: 'بهترین لینک',
    weeklyTrend: 'روند ۷ روز گذشته',
    receivedTitle: 'پیام‌های دریافتی',
    exportHtml: 'کتابچه',
    exportJson: 'JSON',
    clearRead: 'پاک‌سازی',
    allTags: 'همه برچسب‌ها',
    linksTitle: 'لینک‌های اختصاصی',
    pollsTitle: 'نظرسنجی‌های ناشناس',
    settingsTitle: 'تنظیمات حساب',
    openInTelegramTitle: 'لطفاً این صفحه را از داخل تلگرام باز کن',
    openInTelegramSubtitle:
      'برای امنیت حساب، مینی‌اپ فقط از طریق دکمه داخل @SayehHubBot احراز هویت می‌شود.',
    accountDeletedTitle: 'حساب کاربری با موفقیت حذف شد',
    accountDeletedSubtitle: 'تمامی پیام‌ها و لینک‌های مرتبط پاک شدند.',
    adminUnauthorizedTitle: 'دسترسی غیرمجاز',
    adminUnauthorizedSubtitle: 'این پنل فقط برای مدیران تأییدشده @SayehHubBot فعال است.',
  },
  en: {
    brand: 'Sayeh',
    subtitleUser: '',
    subtitleAdmin: 'Standalone Admin Console',
    tabInbox: 'Dashboard',
    tabMessages: 'Messages',
    tabLinks: 'Links',
    tabStore: 'Store',
    tabPolls: 'Polls',
    tabSettings: 'Settings',
    adminTabOverview: 'Overview',
    adminTabUsers: 'Users',
    adminTabReports: 'Reports',
    adminTabOps: 'Tools',
    adminTabSettings: 'Settings',
    loading: 'Loading...',
    previewBadge: 'Preview',
    onlineBadge: 'Online',
    adminBadge: 'Admin',
    totalMessages: 'Total',
    unreadMessages: 'Unread',
    searchPlaceholder: 'Search messages...',
    peakHour: 'Peak Hour',
    replyRate: 'Reply Rate',
    topLink: 'Top Link',
    weeklyTrend: 'Last 7 Days',
    receivedTitle: 'Received Messages',
    exportHtml: 'Booklet',
    exportJson: 'JSON',
    clearRead: 'Clear Read',
    allTags: 'All Tags',
    linksTitle: 'Share Links',
    pollsTitle: 'Anonymous Polls',
    settingsTitle: 'Account Settings',
    openInTelegramTitle: 'Open from inside Telegram',
    openInTelegramSubtitle: 'For security, this Mini App only authenticates via @SayehHubBot.',
    accountDeletedTitle: 'Account deleted',
    accountDeletedSubtitle: 'All messages, links, and settings have been removed.',
    adminUnauthorizedTitle: 'Unauthorized',
    adminUnauthorizedSubtitle: 'This console is restricted to authorized @SayehHubBot admins.',
  },
};

/**
 * Checks whether a given hour (0..23) falls inside a user's quiet-hours window.
 * Supports overnight windows (e.g. 23 -> 8).
 */
export function isWithinQuietHours(
  hour: number,
  startHour: number | null,
  endHour: number | null,
): boolean {
  if (startHour === null || endHour === null || startHour === endHour) {
    return false;
  }
  if (startHour < endHour) {
    return hour >= startHour && hour < endHour;
  }
  return hour >= startHour || hour < endHour;
}

/**
 * Detects external URLs and Telegram invite links for the optional anti-link filter.
 */
const LINK_PATTERN = /(https?:\/\/\S+|www\.\S+|t\.me\/\S+|@\w{5,}|bit\.ly\/\S+)/i;

export function containsExternalLink(input: string): boolean {
  return LINK_PATTERN.test(input);
}

const PHISHING_PATTERN =
  /(bit\.ly|tinyurl\.com|grabify|iplogger|t\.me\/.*bot\?start=gift|free[-_\s]?telegram[-_\s]?premium|verify[-_\s]?wallet|seed[-_\s]?phrase|کلید\s*خصوصی|کد\s*ورود\s*تلگرام)/i;

export function containsPhishingPattern(input: string | null | undefined): boolean {
  if (!input) return false;
  return PHISHING_PATTERN.test(input);
}

/**
 * Normalizes Persian/Arabic text for consistent blocked-word matching.
 * Converts Arabic ي/ك variants to Persian ی/ک, strips diacritics and ZWNJ, lowercases.
 */
export function normalizeForFilter(input: string): string {
  return input
    .toLowerCase()
    .replace(/\u064a/g, '\u06cc') // ي -> ی
    .replace(/\u0643/g, '\u06a9') // ك -> ک
    .replace(/[\u064b-\u065f\u0670]/g, '') // Arabic diacritics
    .replace(/\u200c|\u200d|\u200e|\u200f/g, '') // zero-width joiners & bidi marks
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Ready-made anonymous challenge presets (Icebreakers) that create titled share links.
 */
export const ICEBREAKER_CHALLENGES = [
  { label: 'یک راز بگو', prompt: 'یک راز که تا حالا به کسی نگفتی بهم بگو...' },
  { label: 'نظرت درباره من؟', prompt: 'نظر واقعی و صادقانه‌ت درباره من چیه؟' },
  { label: 'پیشنهاد آهنگ', prompt: 'یه آهنگ خفن که این روزا قفلش شدی بهم معرفی کن!' },
  { label: 'نقد سازنده', prompt: 'یه عادت بد یا ایراد من که بهتره درستش کنم چیه؟' },
  { label: 'یه خاطره مشترک', prompt: 'اولین یا بهترین خاطره‌ای که از من یادت میاد چیه؟' },
] as const;

export const BROADCAST_SEGMENTS = [
  { id: 'all', label: 'همه کاربران فعال' },
  { id: 'active_7d', label: 'فعال در ۷ روز اخیر' },
  { id: 'fa', label: 'فقط کاربران فارسی' },
  { id: 'en', label: 'فقط کاربران انگلیسی' },
  { id: 'has_links', label: 'دارای لینک فعال' },
] as const;
export type BroadcastSegment = (typeof BROADCAST_SEGMENTS)[number]['id'];

export interface FeatureFlags {
  allowVoice: boolean;
  allowPhoto: boolean;
  allowReveal: boolean;
  allowPolls: boolean;
  allowRegistration: boolean;
  allowStarsTips: boolean;
  requireSponsorJoin: boolean;
}

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  allowVoice: true,
  allowPhoto: true,
  allowReveal: true,
  allowPolls: true,
  allowRegistration: true,
  allowStarsTips: true,
  requireSponsorJoin: false,
};

export interface TopicLogConfig {
  enabled: boolean;
  logGroupId: string | null;
  reportsTopicId: number | null;
  spamTopicId: number | null;
  paymentsTopicId: number | null;
  usersTopicId: number | null;
  systemTopicId: number | null;
  auditTopicId: number | null;
}

export const DEFAULT_TOPIC_LOG_CONFIG: TopicLogConfig = {
  enabled: false,
  logGroupId: null,
  reportsTopicId: null,
  spamTopicId: null,
  paymentsTopicId: null,
  usersTopicId: null,
  systemTopicId: null,
  auditTopicId: null,
};

export type SenderActivityLevel = 'normal' | 'high' | 'bulk';

/**
 * Classifies a sender's 24h outbound anonymous volume into a privacy-safe signal.
 * Never exposes sender identity, recipient list, or exact message counts to recipients.
 */
export function classifySenderActivity(
  sentLast24h: number,
  distinctRecipientsLast24h: number,
): SenderActivityLevel {
  if (distinctRecipientsLast24h >= 5 || sentLast24h >= 20) {
    return 'bulk';
  }
  if (distinctRecipientsLast24h >= 3 || sentLast24h >= 8) {
    return 'high';
  }
  return 'normal';
}

export const TENANT_PLANS = [
  {
    id: 'FREE',
    title: 'پایه (رایگان)',
    monthlyStars: 0,
    maxUsers: 500,
    showWatermark: true,
    description: 'تا ۵۰۰ کاربر • همراه با امضای کوچک SayehHub',
  },
  {
    id: 'PRO',
    title: 'حرفه‌ای (Pro)',
    monthlyStars: 250,
    maxUsers: 10_000,
    showWatermark: false,
    description: 'تا ۱۰٬۰۰۰ کاربر • بدون واترمارک • اسپانسر اختصاصی',
  },
  {
    id: 'ENTERPRISE',
    title: 'سازمانی (Enterprise)',
    monthlyStars: 600,
    maxUsers: 100_000,
    showWatermark: false,
    description: 'تا ۱۰۰٬۰۰۰ کاربر • اولویت سرور و پشتیبانی ویژه',
  },
] as const;
export type TenantPlanId = (typeof TENANT_PLANS)[number]['id'];

export const STARS_CATALOG = [
  {
    id: 'extra_link',
    title: '+۱ لینک اختصاصی',
    description: 'ظرفیت ساخت لینک جدید دائمی برای دسته‌بندی پیام‌ها',
    stars: 25,
    creditCost: 25,
    badge: 'محبوب',
  },
  {
    id: 'pro_month',
    title: 'اشتراک Sayeh Pro (۳۰ روزه)',
    description:
      'دور زدن عضویت اجباری کانال اسپانسر + تم‌های پرو + ۱۵ لینک اضافه + صف زمان‌بندی کانال',
    stars: 100,
    creditCost: 100,
    badge: 'ویژه',
  },
  {
    id: 'sponsor_bypass',
    title: 'گذرنامه بدون اسپانسر (۷ روزه)',
    description: 'استفاده از ربات بدون نیاز به عضویت در کانال‌های اسپانسر',
    stars: 35,
    creditCost: 35,
    badge: 'سریع',
  },
  {
    id: 'credits_50',
    title: 'بسته ۵۰ امتیاز Stars',
    description: 'قابل استفاده برای انعام پیام، هایلایت طلایی یا لینک اضافه',
    stars: 50,
    creditCost: 0,
    badge: 'شارژ',
  },
] as const;

/**
 * Pure-JS fuzzy fingerprint for duplicate spam detection across recipients.
 * Strips spaces, punctuation, digits, and non-letter noise so slight obfuscations collide.
 */
export function computeSpamFingerprint(text: string | null | undefined): string | null {
  if (!text) return null;
  const cleaned = normalizeForFilter(text)
    .replace(/[^a-z\u0600-\u06ff]+/g, '')
    .slice(0, 120);
  if (cleaned.length < 18) return null;

  // FNV-1a 32-bit hash (runtime-safe in Node and browser)
  let hash = 0x811c9dc5;
  for (let i = 0; i < cleaned.length; i += 1) {
    hash ^= cleaned.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `sp_${(hash >>> 0).toString(16)}`;
}

export interface SmartReplySuggestion {
  tone: 'تشکر' | 'شوخی' | 'سؤالی' | 'رسمی';
  text: string;
}

/**
 * Lightweight, zero-latency tone-aware reply suggestions generated locally from message text.
 */
export function suggestSmartReplies(text: string | null | undefined): SmartReplySuggestion[] {
  const t = normalizeForFilter(text ?? '');
  const isQuestion = t.includes('؟') || t.includes('?') || /چرا|چطور|کی|کجا|چی/.test(t);
  const isCompliment = /عالی|خوب|دوست|قشنگ|ممنون|مرسی|خفن|بهترین|عشق/.test(t);

  if (isCompliment) {
    return [
      { tone: 'تشکر', text: 'خیلی ممنون از این همه انرژی مثبتت ❤️' },
      { tone: 'شوخی', text: 'وای خجالتم دادی، بذار یه نفس بکشم 😂' },
      { tone: 'سؤالی', text: 'مرسی! کدوم کارم بیشتر به چشمت اومده؟' },
      { tone: 'رسمی', text: 'سپاسگزارم از لطف و پیام محترمانه‌ات.' },
    ];
  }

  if (isQuestion) {
    return [
      { tone: 'تشکر', text: 'سؤال خیلی خوبی پرسیدی، مرسی!' },
      { tone: 'شوخی', text: 'اینو بذار یه کم فکر کنم لو ندم 😂' },
      { tone: 'سؤالی', text: 'خودت نظرت درباره این موضوع چیه؟' },
      { tone: 'رسمی', text: 'به‌زودی پاسخ دقیق‌تری بهت می‌دم.' },
    ];
  }

  return [
    { tone: 'تشکر', text: 'ممنون که صادقانه نظرتو گفتی 🙏' },
    { tone: 'شوخی', text: 'این یکی خیلی غیرمنتظره بود 😂' },
    { tone: 'سؤالی', text: 'می‌تونی یه کم بیشتر توضیح بدی منظورت چیه؟' },
    { tone: 'رسمی', text: 'پیامت دریافت شد، ممنون از وقتی که گذاشتی.' },
  ];
}
