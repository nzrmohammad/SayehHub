import {
  decodeCallback,
  escapeHtml,
  FA_MESSAGES,
  formatAnonymousAlias,
  type HistoryFilter,
  QUICK_REACTIONS,
} from '@sayeh/shared';
import { Composer, type Context } from 'grammy';
import { env } from '../../config/env.js';
import { clearPendingState, setPendingState } from '../../lib/state-store.js';
import { deliverTelegramMessage } from '../../lib/telegram-delivery.js';
import {
  deleteAllReadMessages,
  getReplyTargetForUser,
  listRecipientMessages,
  openRecipientMessage,
  type RecipientMessageDTO,
  reportMessage,
  setMessageReaction,
  softDeleteMessage,
  toggleBlockByAlias,
  toggleStarMessage,
} from '../../services/message.service.js';
import { upsertTelegramUser } from '../../services/user.service.js';
import { buildCancelKeyboard } from '../keyboards/main.keyboard.js';
import {
  buildHistoryListKeyboard,
  buildMessageDetailKeyboard,
} from '../keyboards/message.keyboard.js';

export const historyComposer = new Composer();

function formatPersianDateTime(date: Date): string {
  return new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Tehran',
  }).format(date);
}

function renderSenderLabel(msg: RecipientMessageDTO): string {
  if (msg.identityMode === 'REVEALED') {
    const base = msg.revealedName ?? msg.revealedUsername ?? msg.revealedTelegramId;
    if (base) {
      const handle = msg.revealedUsername ? ` (@${msg.revealedUsername})` : '';
      const idPart = msg.revealedTelegramId ? ` | ID: ${msg.revealedTelegramId}` : '';
      return `${base}${handle}${idPart}`;
    }
  }
  return formatAnonymousAlias(msg.aliasNumber);
}

function renderMessageDetailText(msg: RecipientMessageDTO): string {
  const body = msg.text
    ? escapeHtml(msg.text)
    : `<i>[${FA_MESSAGES.mediaLabels[msg.mediaType]}]</i>`;
  return FA_MESSAGES.messageDetail({
    aliasLabel: escapeHtml(renderSenderLabel(msg)),
    dateText: formatPersianDateTime(msg.createdAt),
    mediaLabel: FA_MESSAGES.mediaLabels[msg.mediaType],
    body,
    isStarred: msg.isStarred,
    isBlocked: msg.isBlocked,
  });
}

async function renderHistoryPage(
  ctx: Context,
  userId: string,
  filter: HistoryFilter,
  cursor?: string,
): Promise<void> {
  const page = await listRecipientMessages({
    recipientId: userId,
    filter,
    ...(cursor ? { cursorMessageId: cursor } : {}),
  });

  const header = FA_MESSAGES.historyHeader(filter, page.totalReceived, page.unreadCount);
  const text =
    page.items.length === 0 ? `${header}\n\n${FA_MESSAGES.historyEmpty(filter)}` : header;

  await ctx.editMessageText(text, {
    parse_mode: 'HTML',
    reply_markup: buildHistoryListKeyboard(page.items, filter, page.nextCursor),
  });
}

historyComposer.on('callback_query:data', async (ctx, next) => {
  const action = decodeCallback(ctx.callbackQuery.data);
  if (!action) {
    await next();
    return;
  }

  const from = ctx.from;
  const getCurrentUser = () =>
    upsertTelegramUser({
      telegramId: BigInt(from.id),
      ...(from.username ? { username: from.username } : {}),
      firstName: from.first_name,
    });

  if (action.type === 'history') {
    await clearPendingState(from.id);
    const user = await getCurrentUser();
    await ctx.answerCallbackQuery();
    await renderHistoryPage(ctx, user.id, action.filter, action.cursor);
    return;
  }

  if (action.type === 'search_prompt') {
    await setPendingState(from.id, { kind: 'search_history' });
    await ctx.answerCallbackQuery();
    await ctx.reply(FA_MESSAGES.searchInstruction, {
      parse_mode: 'HTML',
      reply_markup: buildCancelKeyboard(),
    });
    return;
  }

  if (action.type === 'delete_all_read') {
    const user = await getCurrentUser();
    const deletedCount = await deleteAllReadMessages(user.id);
    await ctx.answerCallbackQuery({
      text: FA_MESSAGES.deleteAllReadDone(deletedCount),
      show_alert: true,
    });
    if (deletedCount > 0) {
      await renderHistoryPage(ctx, user.id, 'all');
    }
    return;
  }

  if (action.type === 'view') {
    const user = await getCurrentUser();
    const msg = await openRecipientMessage(user.id, action.messageId);
    if (!msg) {
      await ctx.answerCallbackQuery({ text: FA_MESSAGES.messageNotFound, show_alert: true });
      return;
    }
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(renderMessageDetailText(msg), {
      parse_mode: 'HTML',
      reply_markup: buildMessageDetailKeyboard(msg),
    });
    return;
  }

  if (action.type === 'reply') {
    const user = await getCurrentUser();
    const target = await getReplyTargetForUser(user.id, action.messageId);
    if (!target) {
      await ctx.answerCallbackQuery({ text: FA_MESSAGES.messageNotFound, show_alert: true });
      return;
    }
    await setPendingState(from.id, {
      kind: 'reply',
      targetMessageId: action.messageId,
      role: target.role,
    });
    await ctx.answerCallbackQuery();
    const label =
      target.role === 'recipient' ? formatAnonymousAlias(target.aliasNumber) : 'پاسخ‌دهنده';
    await ctx.reply(FA_MESSAGES.replyPrompt(label), {
      parse_mode: 'HTML',
      reply_markup: buildCancelKeyboard(),
    });
    return;
  }

  if (action.type === 'star') {
    const user = await getCurrentUser();
    const nextStar = await toggleStarMessage(user.id, action.messageId);
    if (nextStar === null) {
      await ctx.answerCallbackQuery({ text: FA_MESSAGES.messageNotFound, show_alert: true });
      return;
    }
    const msg = await openRecipientMessage(user.id, action.messageId);
    if (!msg) {
      await ctx.answerCallbackQuery();
      return;
    }
    await ctx.answerCallbackQuery({
      text: nextStar ? FA_MESSAGES.buttons.starOn : FA_MESSAGES.buttons.starOff,
    });
    await ctx.editMessageText(renderMessageDetailText(msg), {
      parse_mode: 'HTML',
      reply_markup: buildMessageDetailKeyboard(msg),
    });
    return;
  }

  if (action.type === 'react') {
    const emoji = QUICK_REACTIONS[action.index];
    if (!emoji) {
      await ctx.answerCallbackQuery();
      return;
    }
    const user = await getCurrentUser();
    const res = await setMessageReaction(user.id, action.messageId, emoji);
    if (!res) {
      await ctx.answerCallbackQuery({ text: FA_MESSAGES.messageNotFound, show_alert: true });
      return;
    }
    await ctx.answerCallbackQuery({
      text: res.reaction ? `واکنش ${res.reaction} ثبت شد` : 'واکنش برداشته شد',
    });
    if (res.reaction) {
      void deliverTelegramMessage({
        api: ctx.api,
        targetTelegramId: res.senderTelegramId,
        captionHtml: `به پیامت واکنش نشان داده شد: ${res.reaction}\n\n<i>${escapeHtml(res.snippet)}</i>`,
        media: { mediaType: 'TEXT', text: res.snippet, telegramFileId: null },
      }).catch(() => undefined);
    }
    const msg = await openRecipientMessage(user.id, action.messageId);
    if (msg) {
      await ctx.editMessageText(renderMessageDetailText(msg), {
        parse_mode: 'HTML',
        reply_markup: buildMessageDetailKeyboard(msg),
      });
    }
    return;
  }

  if (action.type === 'delete') {
    const user = await getCurrentUser();
    const deleted = await softDeleteMessage(user.id, action.messageId);
    await ctx.answerCallbackQuery({
      text: deleted ? FA_MESSAGES.messageDeleted : FA_MESSAGES.messageNotFound,
      show_alert: !deleted,
    });
    if (deleted) {
      await renderHistoryPage(ctx, user.id, 'all');
    }
    return;
  }

  if (action.type === 'block') {
    const user = await getCurrentUser();
    const result = await toggleBlockByAlias(user.id, action.aliasId);
    if (!result) {
      await ctx.answerCallbackQuery({ text: FA_MESSAGES.messageNotFound, show_alert: true });
      return;
    }
    await ctx.answerCallbackQuery({
      text: FA_MESSAGES.blockToggled(formatAnonymousAlias(result.aliasNumber), result.blocked),
      show_alert: true,
    });
    return;
  }

  if (action.type === 'report') {
    const user = await getCurrentUser();
    const result = await reportMessage(user.id, action.messageId);
    if (result.status === 'not_found') {
      await ctx.answerCallbackQuery({ text: FA_MESSAGES.messageNotFound, show_alert: true });
      return;
    }
    if (result.status === 'duplicate') {
      await ctx.answerCallbackQuery({ text: FA_MESSAGES.reportDuplicate, show_alert: true });
      return;
    }
    await ctx.answerCallbackQuery({ text: FA_MESSAGES.reportSubmitted, show_alert: true });

    const alertHtml = FA_MESSAGES.adminReportAlert(
      action.messageId,
      formatAnonymousAlias(result.aliasNumber),
      escapeHtml(result.snippet),
    );
    await Promise.allSettled(
      env.adminTelegramIds.map((adminId) =>
        deliverTelegramMessage({
          api: ctx.api,
          targetTelegramId: adminId,
          captionHtml: alertHtml,
          media: { mediaType: 'TEXT', text: result.snippet, telegramFileId: null },
        }),
      ),
    );
    return;
  }

  await next();
});
