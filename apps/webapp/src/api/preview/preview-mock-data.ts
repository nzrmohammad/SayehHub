import type {
  AdminReportSummary,
  AdminUserItem,
  AuditLogItem,
  BlockedAliasItem,
  BlockedWordItem,
  BroadcastItem,
  MessageItem,
  ShareLinkItem,
} from '../../types';
import { hoursAgo, now } from './preview-base-data';

const PREVIEW_PHOTO_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360" viewBox="0 0 600 360">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#1E1B4B"/><stop offset="50%" stop-color="#4C1D95"/>' +
      '<stop offset="100%" stop-color="#0F766E"/></linearGradient></defs>' +
      '<rect width="600" height="360" fill="url(#g)"/>' +
      '<circle cx="170" cy="120" r="90" fill="rgba(45,212,191,0.28)"/>' +
      '<circle cx="440" cy="240" r="120" fill="rgba(124,108,255,0.34)"/>' +
      '<text x="300" y="190" text-anchor="middle" fill="#F3F5F9" font-size="28" font-family="Tahoma, sans-serif">پیش‌نمایش عکس ناشناس</text>' +
      '</svg>',
  );

export const _previewMessages: MessageItem[] = [
  {
    id: 'prev-msg-1',
    aliasId: 'prev-alias-1',
    aliasNumber: 1,
    mediaType: 'TEXT',
    text: 'طراحی جدید سایه خیلی خفن شده! حس شیشه‌ای و فونت دستخط واقعاً به تم تاریکش میاد.',
    telegramFileId: null,
    identityMode: 'ANONYMOUS',
    reaction: '❤️',
    tag: 'مهم',
    isPinned: true,
    isApproved: true,
    isHighlighted: true,
    tipStars: 15,
    clueTag: 'رفیق قدیمی',
    aliasNote: 'احتمالاً همون دوست دانشگاهی',
    senderActivityLevel: 'normal',
    isRead: false,
    isStarred: true,
    isBlocked: false,
    createdAt: hoursAgo(0.4),
  },
  {
    id: 'prev-msg-5',
    aliasId: 'prev-alias-5',
    aliasNumber: 5,
    mediaType: 'TEXT',
    text: 'سلام! اولین باره برات پیام می‌دم، می‌خواستم یه سؤال بپرسم.',
    telegramFileId: null,
    identityMode: 'ANONYMOUS',
    reaction: null,
    tag: 'سوال',
    isPinned: false,
    isApproved: false,
    senderActivityLevel: 'bulk',
    isRead: false,
    isStarred: false,
    isBlocked: false,
    createdAt: hoursAgo(0.8),
  },
  {
    id: 'prev-msg-2',
    aliasId: 'prev-alias-2',
    aliasNumber: 2,
    mediaType: 'PHOTO',
    text: 'این عکس رو واسه تست نمایش تصویر داخل مینی‌اپ فرستادم!',
    telegramFileId: 'preview-photo-id',
    mediaUrl: PREVIEW_PHOTO_SVG,
    identityMode: 'ANONYMOUS',
    reaction: null,
    tag: 'سوال',
    isPinned: false,
    isRead: false,
    isStarred: false,
    isBlocked: false,
    createdAt: hoursAgo(2),
  },
  {
    id: 'prev-msg-3',
    aliasId: 'prev-alias-3',
    aliasNumber: 3,
    mediaType: 'TEXT',
    text: 'بهترین پروژه امسال رو داری می‌سازی، حتماً ادامه بده و کارت استوری هم اضافه کن.',
    telegramFileId: null,
    identityMode: 'REVEALED',
    reaction: '🔥',
    tag: 'اعتراف',
    isPinned: false,
    revealedName: 'سارا',
    revealedUsername: 'sara_design',
    revealedTelegramId: '184920314',
    isRead: true,
    isStarred: true,
    isBlocked: false,
    createdAt: hoursAgo(11),
  },
  {
    id: 'prev-msg-music-1',
    aliasId: 'prev-alias-5',
    aliasNumber: 5,
    mediaType: 'TEXT',
    text: 'این آهنگ رو حتماً امشب گوش کن: https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
    telegramFileId: null,
    identityMode: 'REVEALED',
    reaction: null,
    tag: 'آهنگ',
    isPinned: false,
    revealedName: 'امیر',
    revealedUsername: 'amir_music',
    revealedTelegramId: '204819201',
    isRead: false,
    isStarred: false,
    isBlocked: false,
    createdAt: hoursAgo(3),
  },
  {
    id: 'prev-msg-4',
    aliasId: 'prev-alias-4',
    aliasNumber: 4,
    mediaType: 'VOICE',
    text: 'یه ویس کوتاه فرستادم واست',
    telegramFileId: 'preview-voice-id',
    mediaUrl: null,
    identityMode: 'ANONYMOUS',
    reaction: null,
    tag: null,
    isPinned: false,
    isRead: true,
    isStarred: false,
    isBlocked: false,
    createdAt: hoursAgo(28),
  },
];

export const _previewLinks: ShareLinkItem[] = [
  {
    id: 'prev-link-1',
    code: 'sayeh_main',
    label: 'لینک اصلی',
    prompt: 'هرچی تو دلته بی‌نام برام بنویس...',
    isDefault: true,
    isActive: true,
    clickCount: 142,
    messageCount: 38,
    expiresAt: null,
    maxMessages: null,
  },
  {
    id: 'prev-link-2',
    code: 'insta_story',
    label: 'استوری اینستاگرام',
    prompt: 'یه اعتراف بی‌نام یا سوال باحال بپرس!',
    isDefault: false,
    isActive: true,
    clickCount: 89,
    messageCount: 24,
    expiresAt: new Date(now + 18 * 3_600_000).toISOString(),
    maxMessages: 50,
  },
];

export const _previewBlocked: BlockedAliasItem[] = [
  { aliasId: 'prev-alias-9', aliasNumber: 9, createdAt: hoursAgo(36) },
];

export const _previewWords: BlockedWordItem[] = [
  { id: 'prev-w-1', word: 'تبلیغ' },
  { id: 'prev-w-2', word: 'اسپم' },
];

export const _previewReports: (AdminReportSummary & { text: string; senderBanned: boolean })[] = [
  {
    id: 'prev-rep-1',
    messageId: 'prev-msg-99',
    mediaType: 'TEXT',
    snippet: 'پیام تبلیغاتی و ارسال لینک مشکوک...',
    text: 'پیام تبلیغاتی و ارسال لینک مشکوک که توسط کاربر گزارش شده است.',
    reason: 'AUTO_DUPLICATE_SPAM',
    status: 'OPEN',
    senderSentLast24h: 23,
    senderBanned: false,
    createdAt: hoursAgo(1.5),
  },
];

export const _previewUsers: AdminUserItem[] = [
  {
    id: 'u-1',
    telegramId: '100200300',
    username: 'ali_dev',
    firstName: 'علی',
    isActive: true,
    isBanned: false,
    isPro: true,
    proUntil: new Date(now + 24 * 86_400_000).toISOString(),
    bonusLinkSlots: 15,
    receivedCount: 42,
    sentCount: 18,
    sentLast24h: 3,
    openReportsCount: 0,
    creditBalance: 160,
    linksCount: 4,
    createdAt: hoursAgo(40),
  },
  {
    id: 'u-2',
    telegramId: '400500600',
    username: 'spammer_test',
    firstName: 'کاربر پرکار تستی',
    isActive: true,
    isBanned: true,
    isPro: false,
    proUntil: null,
    bonusLinkSlots: 0,
    receivedCount: 3,
    sentCount: 94,
    sentLast24h: 27,
    openReportsCount: 2,
    creditBalance: 0,
    linksCount: 1,
    createdAt: hoursAgo(120),
  },
  {
    id: 'u-3',
    telegramId: '700800900',
    username: 'sara_design',
    firstName: 'سارا',
    isActive: true,
    isBanned: false,
    isPro: false,
    proUntil: null,
    bonusLinkSlots: 2,
    receivedCount: 118,
    sentCount: 11,
    sentLast24h: 2,
    openReportsCount: 0,
    creditBalance: 45,
    linksCount: 3,
    createdAt: hoursAgo(18),
  },
];

export const _previewBroadcasts: BroadcastItem[] = [
  {
    id: 'bc-1',
    text: 'نسخه شیشه‌ای جدید مینی‌اپ سایه منتشر شد!',
    segment: 'all',
    status: 'COMPLETED',
    totalCount: 1190,
    sentCount: 1148,
    failedCount: 42,
    createdAt: hoursAgo(20),
  },
];

export const _previewAudit: AuditLogItem[] = [
  {
    id: 'aud-1',
    actorId: '123456789',
    action: 'USER_BANNED_FROM_REPORT',
    targetType: 'User',
    targetId: 'u-2',
    createdAt: hoursAgo(12),
  },
];
