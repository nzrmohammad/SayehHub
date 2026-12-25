import type { MessageMediaType } from '@sayeh/db';
import type { SenderActivityLevel } from '@sayeh/shared';

/**
 * Privacy-safe representation of a message shown to recipients.
 * Intentionally excludes senderId and sender username.
 */
export interface RecipientMessageDTO {
  id: string;
  aliasId: string;
  aliasNumber: number;
  mediaType: MessageMediaType;
  text: string | null;
  telegramFileId: string | null;
  identityMode: 'ANONYMOUS' | 'REVEAL_REQUESTED' | 'REVEALED';
  reaction: string | null;
  tag: string | null;
  isPinned: boolean;
  isApproved: boolean;
  isHighlighted: boolean;
  isFlaggedSpam: boolean;
  tipStars: number;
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
  createdAt: Date;
}

export interface ThreadMessageDTO {
  id: string;
  direction: 'incoming' | 'outgoing';
  mediaType: MessageMediaType;
  text: string | null;
  createdAt: Date;
}

export interface WeeklyStatPointDTO {
  date: string;
  count: number;
}

export interface SendMessageResult {
  ok: true;
  message: RecipientMessageDTO;
  deliveryTelegramId: bigint;
  inQuietHours: boolean;
  gatedRequest: boolean;
  senderIdentity?: {
    firstName: string;
    username: string | null;
    telegramId: string;
  };
}

export interface SendMessageFailure {
  ok: false;
  reason:
    | 'self'
    | 'unavailable'
    | 'blocked'
    | 'filtered'
    | 'media_disabled'
    | 'link_blocked'
    | 'raid_paused';
}

export interface ReplyResult {
  ok: true;
  messageId: string;
  aliasId: string;
  aliasNumber: number;
  targetTelegramId: bigint;
  targetRole: 'recipient' | 'sender';
}

export interface ReplyFailure {
  ok: false;
  reason: 'not_found' | 'blocked' | 'unavailable' | 'filtered';
}

export interface HistoryPageDTO {
  items: RecipientMessageDTO[];
  nextCursor?: string;
  totalReceived: number;
  unreadCount: number;
}
