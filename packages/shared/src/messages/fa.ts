import { LIMITS } from '../constants/limits.js';
import { toPersianDigits } from '../utils/alias.js';
import type { HistoryFilter } from '../utils/callback.js';

export const FA_MESSAGES = {
  buttons: {
    myLink: '🔗 لینک‌های ارتباطی من',
    history: (unreadCount: number): string =>
      unreadCount > 0 ? `📥 تاریخچه (${toPersianDigits(unreadCount)} جدید)` : '📥 تاریخچه پیام‌ها',
    settings: '⚙️ تنظیمات',
    privacy: '🔒 حریم خصوصی',
    backToMenu: '🏠 بازگشت به منو',
    backToHistory: '⬅️ بازگشت به تاریخچه',
    backToSettings: '⬅️ بازگشت به تنظیمات',
    backToLinks: '⬅️ بازگشت به لینک‌ها',
    cancel: '✖️ انصراف',
    consentSend: '✅ تأیید نمایش پروفایل و ارسال پیام',
    // History
    filterAll: 'همه',
    filterUnread: 'خوانده‌نشده',
    filterStarred: '⭐ نشان‌دار',
    searchHistory: '🔍 جستجو',
    deleteAllRead: '🧹 حذف خوانده‌شده‌ها',
    nextPage: 'صفحه بعد ▶️',
    // Message actions
    reply: '↩️ پاسخ',
    starOn: '⭐ نشان‌دار شد',
    starOff: '☆ نشان کردن',
    block: '🚫 بلاک فرستنده',
    unblock: '✅ رفع بلاک',
    report: '⚠️ گزارش تخلف',
    delete: '🗑 حذف',
    // Settings & moderation
    togglePause: '⏸ توقف دریافت پیام',
    toggleResume: '▶️ فعال‌سازی دریافت پیام',
    editPrompt: '✏️ ویرایش پیام بالای لینک اصلی',
    blockedList: '🚫 لیست بلاک‌شده‌ها',
    blockedWords: '🛡 فیلتر کلمات ممنوعه',
    addBlockedWord: '➕ افزودن کلمه',
    // Links
    newLink: '➕ ساخت لینک جدید',
    editLinkPrompt: '✏️ ویرایش متن بالا',
    editLinkAlias: '🏷 تغییر نام لینک',
    toggleLinkOn: '▶️ فعال کردن لینک',
    toggleLinkOff: '⏸ غیرفعال کردن لینک',
    deleteLink: '🗑 حذف لینک',
    // Admin
    adminStats: '📊 آمار کلی',
    adminReports: '🚨 گزارش‌های باز',
    adminBroadcast: '📣 پیام همگانی',
    adminBanSender: '⛔ مسدودسازی فرستنده',
    adminDismissReport: '✅ بستن گزارش',
    adminBack: '⬅️ پنل ادمین',
  },
  welcome: (name: string, totalReceived: number, unreadCount: number): string =>
    `سلام <b>${name}</b>! به <b>سایه</b> خوش اومدی.\n\n` +
    'لینک اختصاصی خودت رو بساز و با خیال راحت از طریق ربات پیام دریافت کن. ' +
    'در حالت ارتباط شناس، نام، یوزرنیم و شناسه عددی تلگرام فرستنده پس از تأیید صریح خودش قبل از ارسال نمایش داده می‌شه تا بتونید مستقیماً با هم ارتباط بگیرید.\n\n' +
    `📊 کل پیام‌ها: <b>${toPersianDigits(totalReceived)}</b> | خوانده‌نشده: <b>${toPersianDigits(unreadCount)}</b>`,
  myLink: (url: string, prompt: string, acceptsMessages: boolean): string =>
    `🔗 <b>لینک اختصاصی تو:</b>\n<code>${url}</code>\n\n` +
    `💬 <b>پیام بالای لینک:</b>\n${prompt}\n\n` +
    `وضعیت دریافت: ${acceptsMessages ? '✅ فعال' : '⏸ متوقف'}\n\n` +
    'این لینک رو توی بایو، استوری یا برای دوستانت بفرست تا از طریق ربات باهات ارتباط بگیرن.',
  linksHeader: (count: number): string =>
    `🔗 <b>مدیریت لینک‌های اختصاصی</b> (${toPersianDigits(count)} از ${toPersianDigits(LIMITS.MAX_LINKS_PER_USER)})\n\n` +
    'می‌تونی برای دوستان، استوری اینستاگرام یا کانال تلگرام لینک‌های مجزا با متن و آمار کلیک جدا بسازی.',
  linkDetail: (input: {
    title: string;
    url: string;
    prompt: string;
    isDefault: boolean;
    isActive: boolean;
    clickCount: number;
    messageCount: number;
  }): string =>
    `🔗 <b>${input.title}</b>${input.isDefault ? ' (پیش‌فرض)' : ''}\n\n` +
    `آدرس:\n<code>${input.url}</code>\n\n` +
    `وضعیت: ${input.isActive ? '✅ فعال' : '⏸ غیرفعال'}\n` +
    `👁 کلیک: <b>${toPersianDigits(input.clickCount)}</b> | 💬 پیام دریافتی: <b>${toPersianDigits(input.messageCount)}</b>\n\n` +
    `پیام بالای لینک:\n<i>${input.prompt}</i>`,
  newLinkLabelInstruction:
    '➕ <b>ساخت لینک جدید</b>\n\n' +
    `یک نام کوتاه برای این لینک بفرست (مثلاً: «استوری اینستاگرام» یا «دوستان» — حداکثر ${toPersianDigits(LIMITS.MAX_LINK_LABEL_LENGTH)} کاراکتر):`,
  linkLimitReached: `حداکثر می‌توانی ${toPersianDigits(LIMITS.MAX_LINKS_PER_USER)} لینک همزمان داشته باشی.`,
  linkLabelInvalid: `لطفاً یک متن کوتاه (حداکثر ${toPersianDigits(LIMITS.MAX_LINK_LABEL_LENGTH)} کاراکتر) ارسال کن.`,
  linkCreated: '✅ لینک جدید ساخته شد!',
  editAliasInstruction:
    '🏷 <b>تغییر نام اختصاصی لینک (Custom Alias)</b>\n\n' +
    `کد دلخواه را فقط با حروف انگلیسی، عدد، خط تیره (-) یا آندرلاین (_) بفرست (${toPersianDigits(LIMITS.MIN_CUSTOM_ALIAS_LENGTH)} تا ${toPersianDigits(LIMITS.MAX_CUSTOM_ALIAS_LENGTH)} کاراکتر).\n` +
    'مثال: <code>my_story</code>',
  aliasInvalid: `نام لینک نامعتبر است. فقط از حروف انگلیسی، اعداد، <code>-</code> و <code>_</code> (${toPersianDigits(LIMITS.MIN_CUSTOM_ALIAS_LENGTH)} تا ${toPersianDigits(LIMITS.MAX_CUSTOM_ALIAS_LENGTH)} کاراکتر) استفاده کن.`,
  aliasTaken: 'این نام لینک قبلاً توسط کاربر دیگری انتخاب شده؛ نام دیگری امتحان کن.',
  aliasUpdated: '✅ نام اختصاصی لینک با موفقیت تغییر کرد.',
  linkNotFoundOrDefault: 'این لینک پیدا نشد یا لینک پیش‌فرض است و قابل حذف نیست.',
  linkDeleted: '🗑 لینک حذف شد.',
  identifiedConsentPrompt: (prompt: string): string =>
    `👤 <b>ارسال پیام شناس</b>\n\n${prompt}\n\n` +
    '⚠️ <b>توجه:</b> این لینک <b>ناشناس نیست</b>. با تأیید و ارسال پیام، نام پروفایل، یوزرنیم (در صورت وجود) و شناسه عددی تلگرام شما برای گیرنده نمایش داده می‌شود تا بتواند با شما ارتباط بگیرد.',
  sendPrompt: (prompt: string): string =>
    `👤 <b>در حال ارسال پیام شناس</b>\n\n${prompt}\n\n` +
    'پیامت (متن، عکس، ویس، ویدیو یا استیکر) همراه با نام، یوزرنیم و شناسه عددی پروفایل تلگرامت برای گیرنده ارسال می‌شه.',
  replyPrompt: (label: string): string =>
    `↩️ <b>پاسخ به ${label}</b>\n\nپیامت را بنویس (یا عکس/ویس/استیکر بفرست). هویتت همچنان محفوظ می‌ماند.`,
  editPromptInstruction:
    '✏️ <b>متن جدید بالای لینک</b> را بفرست\n\n' +
    `(حداکثر ${toPersianDigits(LIMITS.MAX_PROMPT_LENGTH)} کاراکتر، فقط متن)`,
  searchInstruction:
    '🔍 <b>جستجو در تاریخچه پیام‌ها</b>\n\nکلمه یا عبارتی که می‌خواهی پیدا شود را بفرست:',
  searchHeader: (query: string, count: number): string =>
    `🔍 نتایج جستجو برای «<b>${query}</b>» (${toPersianDigits(count)} مورد):`,
  searchEmpty: (query: string): string => `هیچ پیامی شامل «<b>${query}</b>» پیدا نشد.`,
  deleteAllReadDone: (count: number): string =>
    count > 0
      ? `🧹 ${toPersianDigits(count)} پیام خوانده‌شده از تاریخچه‌ت حذف شد.`
      : 'پیام خوانده‌شده‌ای برای حذف وجود نداشت.',
  linkNotFound: 'این لینک معتبر نیست یا دریافت پیام برای این کاربر موقتاً غیرفعال است.',
  selfLinkWarning: 'این لینک خودت هست! اون رو برای بقیه بفرست تا بهت پیام بدن.',
  blockedWarning: 'امکان ارسال پیام به این کاربر وجود ندارد.',
  filteredWordWarning: 'پیامت شامل کلمه‌ای است که گیرنده آن را فیلتر کرده و ارسال نشد.',
  recipientUnavailable: 'این کاربر فعلاً در دسترس نیست یا بات را متوقف کرده است.',
  messageSent: '✅ پیامت با موفقیت ارسال شد!',
  messageSentWithoutPush: '✅ پیام در صندوق مینی‌اپ کاربر ذخیره شد ولی اعلان ارسال نشد.',
  replySent: '✅ پاسخت با موفقیت ارسال شد!',
  replySentWithoutPush: '✅ پاسخ در صندوق مینی‌اپ کاربر ذخیره شد ولی اعلان ارسال نشد.',
  messageTooLong: `طول پیام نباید بیشتر از ${toPersianDigits(LIMITS.MAX_MESSAGE_LENGTH)} کاراکتر باشد.`,
  promptTooLong: `طول متن بالای لینک نباید بیشتر از ${toPersianDigits(LIMITS.MAX_PROMPT_LENGTH)} کاراکتر باشد.`,
  promptTextOnly: 'لطفاً فقط متن ساده ارسال کن.',
  promptUpdated: '✅ متن بالای لینکت با موفقیت به‌روزرسانی شد.',
  unsupportedMedia:
    'این نوع پیام پشتیبانی نمی‌شود. متن، عکس، ویس، ویدیو، صدا، فایل یا استیکر بفرست.',
  cancelled: 'عملیات لغو شد.',
  noActiveAction:
    'برای ارسال پیام از لینک اختصاصی یک کاربر استفاده کن یا یکی از دکمه‌های منو را بزن.',
  incomingIdentified: (input: {
    senderName: string;
    senderUsername: string | null;
    senderTelegramId: string;
    body: string;
    isReply: boolean;
  }): string => {
    const handleLine = input.senderUsername ? ` (@${input.senderUsername})` : '';
    const header = input.isReply ? '💬 <b>پاسخ جدید</b>' : '👤 <b>پیام جدید</b>';
    return (
      `${header}\n` +
      `از: <b>${input.senderName}</b>${handleLine}\n` +
      `آیدی عددی: <code>${input.senderTelegramId}</code>\n\n` +
      input.body
    );
  },
  incomingAnonymous: (body: string, isReply: boolean): string =>
    isReply ? `💬 <b>پاسخ جدید</b>\n\n${body}` : `🕶 <b>پیام ناشناس جدید</b>\n\n${body}`,
  incomingReplyFromRecipient: (body: string): string => `↩️ <b>پاسخ به پیامت:</b>\n\n${body}`,
  historyHeader: (filter: HistoryFilter, total: number, unread: number): string => {
    switch (filter) {
      case 'unread':
        return `📥 <b>پیام‌های خوانده‌نشده</b> (${toPersianDigits(unread)} مورد از ${toPersianDigits(total)})`;
      case 'starred':
        return '⭐ <b>پیام‌های نشان‌دار</b>';
      case 'requests':
        return '🛡 <b>درخواست‌های فرستنده جدید</b>';
      case 'unanswered':
        return '⏳ <b>پیام‌های بی‌پاسخ</b>';
      case 'media':
        return '🎙 <b>پیام‌های رسانه‌ای</b>';
      case 'pinned':
        return '📌 <b>پیام‌های پین‌شده</b>';
      case 'all':
        return `📥 <b>تاریخچه پیام‌ها</b> (کل: ${toPersianDigits(total)} | خوانده‌نشده: ${toPersianDigits(unread)})`;
    }
  },
  historyEmpty: (filter: HistoryFilter): string => {
    switch (filter) {
      case 'unread':
        return '🎉 همه پیام‌ها خوانده شده‌اند!';
      case 'starred':
        return 'هنوز هیچ پیامی را نشان‌دار (⭐) نکرده‌ای.';
      case 'requests':
        return 'هیچ درخواست جدیدی در صف انتظار نیست.';
      case 'unanswered':
        return '🎉 به همه پیام‌ها پاسخ داده‌ای!';
      case 'media':
        return 'هنوز پیام عکس/ویس/فایلی دریافت نکرده‌ای.';
      case 'pinned':
        return 'هیچ پیامی پین نشده است.';
      case 'all':
        return 'هنوز هیچ پیامی دریافت نکردی. لینکت رو به اشتراک بذار تا شروع بشه!';
    }
  },
  messageDetail: (input: {
    aliasLabel: string;
    dateText: string;
    mediaLabel: string;
    body: string;
    isStarred: boolean;
    isBlocked: boolean;
  }): string =>
    `🕶 <b>${input.aliasLabel}</b>${input.isStarred ? ' ⭐' : ''}${input.isBlocked ? ' (بلاک‌شده)' : ''}\n` +
    `🕒 ${input.dateText} | ${input.mediaLabel}\n\n` +
    input.body,
  messageNotFound: 'این پیام پیدا نشد یا قبلاً حذف شده است.',
  messageDeleted: '🗑 پیام از تاریخچه‌ت حذف شد.',
  blockToggled: (aliasLabel: string, blocked: boolean): string =>
    blocked
      ? `🚫 ${aliasLabel} بلاک شد و دیگر نمی‌تواند برایت پیام بفرستد.`
      : `✅ بلاک ${aliasLabel} برداشته شد.`,
  blockedListHeader: (count: number): string =>
    count > 0
      ? `🚫 <b>فرستنده‌های بلاک‌شده</b> (${toPersianDigits(count)} نفر)\nبرای رفع بلاک روی هر مورد بزن:`
      : '🚫 لیست بلاک‌شده‌های تو خالی است.',
  blockedWordsHeader: (count: number): string =>
    `🛡 <b>فیلتر کلمات ممنوعه</b> (${toPersianDigits(count)} از ${toPersianDigits(LIMITS.MAX_BLOCKED_WORDS_PER_USER)})\n` +
    'پیام‌های حاوی این کلمات قبل از رسیدن به تو خودکار رد می‌شوند. برای حذف روی هر کلمه بزن:',
  addBlockedWordInstruction:
    '➕ کلمه یا عبارت ممنوعه را بفرست\n' +
    `(حداکثر ${toPersianDigits(LIMITS.MAX_BLOCKED_WORD_LENGTH)} کاراکتر، فقط متن):`,
  blockedWordAdded: (word: string): string => `✅ «<b>${word}</b>» به لیست فیلتر اضافه شد.`,
  blockedWordExists: 'این کلمه قبلاً در لیست فیلتر تو وجود دارد.',
  blockedWordLimitReached: `حداکثر می‌توانی ${toPersianDigits(LIMITS.MAX_BLOCKED_WORDS_PER_USER)} کلمه فیلتر کنی.`,
  blockedWordInvalid: `کلمه نامعتبر است (حداکثر ${toPersianDigits(LIMITS.MAX_BLOCKED_WORD_LENGTH)} کاراکتر).`,
  blockedWordDeleted: '🗑 کلمه از لیست فیلتر حذف شد.',
  reportSubmitted: '⚠️ گزارش تخلف ثبت شد و توسط مدیریت بررسی می‌شود.',
  reportDuplicate: 'این پیام قبلاً توسط تو گزارش شده است.',
  adminReportAlert: (messageId: string, aliasLabel: string, snippet: string): string =>
    `🚨 <b>گزارش تخلف جدید</b>\n\nشناسه پیام: <code>${messageId}</code>\nفرستنده: ${aliasLabel}\nمتن:\n${snippet}`,
  adminMenu: '🛡 <b>پنل مدیریت SayehHub</b>\nیکی از بخش‌های زیر را انتخاب کن:',
  adminStats: (input: {
    totalUsers: number;
    activeUsers: number;
    bannedUsers: number;
    totalMessages: number;
    openReports: number;
    todayNewUsers: number;
    todayMessages: number;
    todayReports: number;
  }): string =>
    '📊 <b>آمار کل سیستم</b>\n\n' +
    `👥 کاربران: <b>${toPersianDigits(input.totalUsers)}</b> (فعال: ${toPersianDigits(input.activeUsers)} | بن‌شده: ${toPersianDigits(input.bannedUsers)})\n` +
    `💬 کل پیام‌ها: <b>${toPersianDigits(input.totalMessages)}</b>\n` +
    `🚨 گزارش‌های باز: <b>${toPersianDigits(input.openReports)}</b>\n\n` +
    '📅 <b>امروز (UTC):</b>\n' +
    `• کاربر جدید: <b>${toPersianDigits(input.todayNewUsers)}</b>\n` +
    `• پیام ارسالی: <b>${toPersianDigits(input.todayMessages)}</b>\n` +
    `• گزارش ثبت‌شده: <b>${toPersianDigits(input.todayReports)}</b>`,
  adminReportsHeader: (count: number): string =>
    count > 0
      ? `🚨 <b>گزارش‌های باز</b> (${toPersianDigits(count)} مورد):`
      : '✅ هیچ گزارش بازی وجود ندارد.',
  adminReportDetail: (input: {
    reportId: string;
    messageId: string;
    mediaLabel: string;
    body: string;
    senderBanned: boolean;
  }): string =>
    `🚨 <b>جزئیات گزارش</b>\n\n` +
    `گزارش: <code>${input.reportId}</code>\n` +
    `پیام: <code>${input.messageId}</code> (${input.mediaLabel})\n` +
    `وضعیت فرستنده: ${input.senderBanned ? '⛔ بن‌شده' : 'فعال'}\n\n` +
    `محتوا:\n${input.body}`,
  adminReportBanned: '⛔ فرستنده مسدود شد و گزارش بسته شد.',
  adminReportDismissed: '✅ گزارش رد و بسته شد.',
  adminReportNotFound: 'این گزارش پیدا نشد یا قبلاً بررسی شده است.',
  adminBroadcastInstruction:
    '📣 <b>پیام همگانی</b>\n\n' +
    'متن (یا عکس/ویس/ویدیو) مورد نظر را بفرست تا با رعایت محدودیت تلگرام برای تمام کاربران فعال ارسال شود:',
  adminBroadcastStarted: (count: number): string =>
    `📣 ارسال پیام همگانی برای <b>${toPersianDigits(count)}</b> کاربر فعال شروع شد...`,
  adminBroadcastDone: (sent: number, failed: number): string =>
    `✅ ارسال همگانی تمام شد!\n• موفق: <b>${toPersianDigits(sent)}</b>\n• ناموفق/بلاک: <b>${toPersianDigits(failed)}</b>`,
  settingsMenu: (acceptsMessages: boolean, prompt: string): string =>
    '⚙️ <b>تنظیمات حساب</b>\n\n' +
    `دریافت پیام جدید: ${acceptsMessages ? '✅ فعال' : '⏸ متوقف'}\n` +
    `پیام بالای لینک اصلی:\n<i>${prompt}</i>`,
  mediaLabels: {
    TEXT: 'متن',
    PHOTO: 'عکس',
    VOICE: 'ویس',
    VIDEO: 'ویدیو',
    STICKER: 'استیکر',
    AUDIO: 'فایل صوتی',
    DOCUMENT: 'فایل',
  },
  privacySummary:
    '🔒 <b>شفافیت و حریم خصوصی در سایه</b>\n\n' +
    '• در حالت <b>تماس شناس</b>، پیش از ارسال پیام به فرستنده اطلاع داده می‌شود که نام پروفایل، یوزرنیم (در صورت وجود) و شناسه عددی تلگرام او برای گیرنده نمایش داده خواهد شد و فقط پس از تأیید خودش ارسال انجام می‌شود.\n' +
    '• پیام‌های قدیمی که قبلاً در حالت ناشناس (`ANONYMOUS`) ثبت شده باشند، بدون رضایت فرستنده افشا نمی‌شوند.\n' +
    '• لطفاً با احترام پیام بفرستید؛ در صورت مزاحمت یا تخلف، امکان بلاک کردن و گزارش وجود دارد.',
  rateLimited: 'تعداد درخواست‌ها زیاد بوده؛ لطفاً چند لحظه صبر کن و دوباره امتحان کن.',
  unexpectedError: 'یه خطای موقت رخ داد. لطفاً کمی بعد دوباره تلاش کن.',
  defaultWelcomePrompt: 'هر پیامی داری از طریق این لینک مستقیم برام بفرست...',
} as const;
