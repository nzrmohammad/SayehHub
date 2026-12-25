import {
  encodeCallback,
  FA_MESSAGES,
  formatAnonymousAlias,
  type HistoryFilter,
  QUICK_REACTIONS,
  toPersianDigits,
} from '@sayeh/shared';
import { InlineKeyboard } from 'grammy';
import type { RecipientMessageDTO } from '../../services/message.service.js';

export function buildIncomingNotificationKeyboard(
  messageId: string,
  aliasId: string,
): InlineKeyboard {
  return new InlineKeyboard()
    .text(FA_MESSAGES.buttons.reply, encodeCallback({ type: 'reply', messageId }))
    .text(FA_MESSAGES.buttons.block, encodeCallback({ type: 'block', aliasId }))
    .row()
    .text(FA_MESSAGES.buttons.report, encodeCallback({ type: 'report', messageId }))
    .text(FA_MESSAGES.buttons.backToMenu, encodeCallback({ type: 'menu' }));
}

export function buildSenderReplyKeyboard(messageId: string): InlineKeyboard {
  return new InlineKeyboard().text(
    FA_MESSAGES.buttons.reply,
    encodeCallback({ type: 'reply', messageId }),
  );
}

function itemSenderTitle(item: RecipientMessageDTO): string {
  if (item.identityMode === 'REVEALED') {
    return item.revealedName ?? item.revealedUsername ?? formatAnonymousAlias(item.aliasNumber);
  }
  return formatAnonymousAlias(item.aliasNumber);
}

export function buildHistoryListKeyboard(
  items: RecipientMessageDTO[],
  filter: HistoryFilter,
  nextCursor?: string,
): InlineKeyboard {
  const kb = new InlineKeyboard()
    .text(
      filter === 'all' ? `• ${FA_MESSAGES.buttons.filterAll}` : FA_MESSAGES.buttons.filterAll,
      encodeCallback({ type: 'history', filter: 'all' }),
    )
    .text(
      filter === 'unread'
        ? `• ${FA_MESSAGES.buttons.filterUnread}`
        : FA_MESSAGES.buttons.filterUnread,
      encodeCallback({ type: 'history', filter: 'unread' }),
    )
    .text(
      filter === 'starred'
        ? `• ${FA_MESSAGES.buttons.filterStarred}`
        : FA_MESSAGES.buttons.filterStarred,
      encodeCallback({ type: 'history', filter: 'starred' }),
    )
    .row()
    .text(FA_MESSAGES.buttons.searchHistory, encodeCallback({ type: 'search_prompt' }))
    .text(FA_MESSAGES.buttons.deleteAllRead, encodeCallback({ type: 'delete_all_read' }))
    .row();

  for (const item of items) {
    const readBadge = item.isRead ? '' : '🔵 ';
    const starBadge = item.isStarred ? '⭐ ' : '';
    const snippetSource = item.text ?? FA_MESSAGES.mediaLabels[item.mediaType];
    const snippet = snippetSource.length > 24 ? `${snippetSource.slice(0, 24)}…` : snippetSource;
    const label = `${readBadge}${starBadge}${itemSenderTitle(item)} — ${snippet}`;
    kb.text(label, encodeCallback({ type: 'view', messageId: item.id })).row();
  }

  if (nextCursor) {
    kb.text(
      FA_MESSAGES.buttons.nextPage,
      encodeCallback({ type: 'history', filter, cursor: nextCursor }),
    ).row();
  }

  kb.text(FA_MESSAGES.buttons.backToMenu, encodeCallback({ type: 'menu' }));
  return kb;
}

export function buildSearchResultsKeyboard(items: RecipientMessageDTO[]): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const item of items) {
    const snippetSource = item.text ?? FA_MESSAGES.mediaLabels[item.mediaType];
    const snippet = snippetSource.length > 26 ? `${snippetSource.slice(0, 26)}…` : snippetSource;
    kb.text(
      `${itemSenderTitle(item)} — ${snippet}`,
      encodeCallback({ type: 'view', messageId: item.id }),
    ).row();
  }
  kb.text(
    `${FA_MESSAGES.buttons.searchHistory} (${toPersianDigits(items.length)})`,
    encodeCallback({ type: 'search_prompt' }),
  ).text(FA_MESSAGES.buttons.backToHistory, encodeCallback({ type: 'history', filter: 'all' }));
  return kb;
}

export function buildMessageDetailKeyboard(message: RecipientMessageDTO): InlineKeyboard {
  const kb = new InlineKeyboard();
  QUICK_REACTIONS.forEach((emoji, index) => {
    kb.text(
      message.reaction === emoji ? `[${emoji}]` : emoji,
      encodeCallback({ type: 'react', messageId: message.id, index }),
    );
  });
  return kb
    .row()
    .text(FA_MESSAGES.buttons.reply, encodeCallback({ type: 'reply', messageId: message.id }))
    .text(
      message.isStarred ? FA_MESSAGES.buttons.starOn : FA_MESSAGES.buttons.starOff,
      encodeCallback({ type: 'star', messageId: message.id }),
    )
    .row()
    .text(
      message.isBlocked ? FA_MESSAGES.buttons.unblock : FA_MESSAGES.buttons.block,
      encodeCallback({ type: 'block', aliasId: message.aliasId }),
    )
    .text(FA_MESSAGES.buttons.report, encodeCallback({ type: 'report', messageId: message.id }))
    .row()
    .text('🙋 درخواست شناختن', encodeCallback({ type: 'reveal_ask', messageId: message.id }))
    .text(FA_MESSAGES.buttons.delete, encodeCallback({ type: 'delete', messageId: message.id }))
    .row()
    .text(FA_MESSAGES.buttons.backToHistory, encodeCallback({ type: 'history', filter: 'all' }));
}
