export const LIMITS = {
  /** Telegram hard limit for inline keyboard callback_data in UTF-8 bytes */
  TELEGRAM_CALLBACK_MAX_BYTES: 64,
  /** Maximum anonymous message length stored/accepted */
  MAX_MESSAGE_LENGTH: 2000,
  /** Maximum custom welcome prompt shown on a user's link */
  MAX_PROMPT_LENGTH: 160,
  /** Length of the auto-generated public short link code */
  LINK_CODE_LENGTH: 10,
  /** Multiple & custom share link limits */
  MAX_LINKS_PER_USER: 5,
  MAX_LINK_LABEL_LENGTH: 40,
  MIN_CUSTOM_ALIAS_LENGTH: 3,
  MAX_CUSTOM_ALIAS_LENGTH: 32,
  CUSTOM_ALIAS_REGEX: /^[a-zA-Z0-9_-]+$/,
  RESERVED_ALIAS_PREFIXES: ['poll_', 'ref_'],
  TEHRAN_UTC_OFFSET_MINUTES: 210,
  /** Blocked words limits */
  MAX_BLOCKED_WORDS_PER_USER: 50,
  MAX_BLOCKED_WORD_LENGTH: 40,
  /** Default number of messages shown per history page */
  HISTORY_PAGE_SIZE: 5,
  /** Broadcast pacing (ms delay between sends to stay under Telegram ~30 msg/s limit) */
  BROADCAST_DELAY_MS: 45,
  /** Anti-spam rate limits */
  RATE_LIMIT: {
    MAX_REQUESTS_PER_WINDOW: 10,
    WINDOW_SECONDS: 60,
  },
  /** Raid protection & duplicate spam detection */
  RAID_THRESHOLD_MESSAGES: 15,
  RAID_WINDOW_SECONDS: 60,
  RAID_PAUSE_MINUTES: 10,
  DUPLICATE_SPAM_WINDOW_MINUTES: 10,
  DUPLICATE_SPAM_MIN_RECIPIENTS: 2,
  MAX_LINKS_PRO_BONUS: 15,
  /** Default brand & pricing constants (single source of truth) */
  DEFAULT_BOT_USERNAME: 'SayehHubBot',
  PRICING: {
    HIGHLIGHT_COST_CREDITS: 15,
    STARS_PACK_AMOUNT: 25,
    STARS_PACK_CREDITS: 50,
    TIP_RECIPIENT_SHARE: 0.9,
    DEFAULT_TOMAN_PER_CREDIT: 2_000,
    DEFAULT_TON_RATE_TOMAN: 450_000,
  },
} as const;
