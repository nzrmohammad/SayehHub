import { setTimeout as delay } from 'node:timers/promises';
import { escapeHtml, FA_MESSAGES, formatAudioDisplayText, LIMITS } from '@sayeh/shared';
import { Composer, type Context } from 'grammy';
import { env } from '../../config/env.js';
import { clearPendingState, getPendingState } from '../../lib/state-store.js';
import { deliverTelegramMessage, type MediaPayload } from '../../lib/telegram-delivery.js';
import { getActiveBroadcastRecipients } from '../../services/admin.service.js';
import { createAdditionalShareLink, updateShareLinkAlias } from '../../services/link.service.js';
import {
  listRecipientMessages,
  sendAnonymousMessage,
  sendReplyToMessage,
} from '../../services/message.service.js';
import { addBlockedWord, listBlockedWords } from '../../services/moderation.service.js';
import { updateShareLinkPrompt, upsertTelegramUser } from '../../services/user.service.js';
import { isAdminTelegramId } from './admin.composer.js';
import { buildAdminBackKeyboard } from '../keyboards/admin.keyboard.js';
import { buildLinkDetailKeyboard } from '../keyboards/links.keyboard.js';
import { buildMainMenuKeyboard, buildSettingsKeyboard } from '../keyboards/main.keyboard.js';
import {
  buildIncomingNotificationKeyboard,
  buildSearchResultsKeyboard,
  buildSenderReplyKeyboard,
} from '../keyboards/message.keyboard.js';
import { buildBlockedWordsKeyboard } from '../keyboards/moderation.keyboard.js';

export const messageComposer = new Composer();

function extractMediaPayload(ctx: Context): MediaPayload | null {
  const msg = ctx.message;
  if (!msg) return null;

  if (msg.text) {
    return { mediaType: 'TEXT', text: msg.text, telegramFileId: null };
  }
  if (msg.photo && msg.photo.length > 0) {
    const largest = msg.photo[msg.photo.length - 1];
    if (!largest) return null;
    return {
      mediaType: 'PHOTO',
      text: msg.caption ?? null,
      telegramFileId: largest.file_id,
    };
  }
  if (msg.voice) {
    return {
      mediaType: 'VOICE',
      text: msg.caption ?? null,
      telegramFileId: msg.voice.file_id,
    };
  }
  if (msg.video) {
    return {
      mediaType: 'VIDEO',
      text: msg.caption ?? null,
      telegramFileId: msg.video.file_id,
    };
  }
  if (msg.audio) {
    return {
      mediaType: 'AUDIO',
      text: formatAudioDisplayText({
        performer: msg.audio.performer,
        title: msg.audio.title,
        caption: msg.caption,
      }),
      telegramFileId: msg.audio.file_id,
    };
  }
  if (msg.document) {
    return {
      mediaType: 'DOCUMENT',
      text: msg.caption ?? null,
      telegramFileId: msg.document.file_id,
    };
  }
  if (msg.sticker) {
    return {
      mediaType: 'STICKER',
      text: null,
      telegramFileId: msg.sticker.file_id,
    };
  }

  return null;
}

messageComposer.on('message', async (ctx) => {
  const from = ctx.from;
  if (ctx.chat.type !== 'private') return;

  const state = await getPendingState(from.id);
  const user = await upsertTelegramUser({
    telegramId: BigInt(from.id),
    ...(from.username ? { username: from.username } : {}),
    firstName: from.first_name,
  });

  if (!state) {
    await ctx.reply(FA_MESSAGES.noActiveAction, {
      reply_markup: buildMainMenuKeyboard(user.unreadCount),
    });
    return;
  }

  if (state.kind === 'edit_prompt') {
    const newPrompt = ctx.message.text?.trim();
    if (!newPrompt) {
      await ctx.reply(FA_MESSAGES.promptTextOnly);
      return;
    }
    if (newPrompt.length > LIMITS.MAX_PROMPT_LENGTH) {
      await ctx.reply(FA_MESSAGES.promptTooLong);
      return;
    }
    await updateShareLinkPrompt(user.id, state.shareLinkId, newPrompt);
    await clearPendingState(from.id);
    await ctx.reply(FA_MESSAGES.promptUpdated, {
      reply_markup: buildSettingsKeyboard(user.acceptsMessages),
    });
    return;
  }

  if (state.kind === 'search_history') {
    const query = ctx.message.text?.trim();
    if (!query) {
      await ctx.reply(FA_MESSAGES.promptTextOnly);
      return;
    }
    await clearPendingState(from.id);
    const page = await listRecipientMessages({
      recipientId: user.id,
      filter: 'all',
      searchQuery: query,
    });
    const safeQuery = escapeHtml(query);
    const text =
      page.items.length === 0
        ? FA_MESSAGES.searchEmpty(safeQuery)
        : FA_MESSAGES.searchHeader(safeQuery, page.items.length);
    await ctx.reply(text, {
      parse_mode: 'HTML',
      reply_markup: buildSearchResultsKeyboard(page.items),
    });
    return;
  }

  if (state.kind === 'create_link_label') {
    const label = ctx.message.text?.trim();
    if (!label || label.length > LIMITS.MAX_LINK_LABEL_LENGTH) {
      await ctx.reply(FA_MESSAGES.linkLabelInvalid);
      return;
    }
    await clearPendingState(from.id);
    const created = await createAdditionalShareLink(user.id, label);
    if (!created.ok) {
      await ctx.reply(FA_MESSAGES.linkLimitReached, {
        reply_markup: buildMainMenuKeyboard(user.unreadCount),
      });
      return;
    }
    const botUsername = ctx.me.username ?? env.BOT_USERNAME;
    const url = `https://t.me/${botUsername}?start=${created.link.code}`;
    await ctx.reply(
      `${FA_MESSAGES.linkCreated}\n\n` +
        FA_MESSAGES.linkDetail({
          title: escapeHtml(created.link.label ?? created.link.code),
          url,
          prompt: escapeHtml(created.link.prompt),
          isDefault: false,
          isActive: created.link.isActive,
          clickCount: 0,
          messageCount: 0,
        }),
      {
        parse_mode: 'HTML',
        reply_markup: buildLinkDetailKeyboard(created.link),
      },
    );
    return;
  }

  if (state.kind === 'edit_link_alias') {
    const alias = ctx.message.text?.trim();
    if (!alias) {
      await ctx.reply(FA_MESSAGES.aliasInvalid, { parse_mode: 'HTML' });
      return;
    }
    const res = await updateShareLinkAlias(user.id, state.shareLinkId, alias);
    if (!res.ok) {
      const errorText =
        res.reason === 'taken'
          ? FA_MESSAGES.aliasTaken
          : res.reason === 'invalid'
            ? FA_MESSAGES.aliasInvalid
            : FA_MESSAGES.linkNotFound;
      await ctx.reply(errorText, { parse_mode: 'HTML' });
      return;
    }
    await clearPendingState(from.id);
    const botUsername = ctx.me.username ?? env.BOT_USERNAME;
    const url = `https://t.me/${botUsername}?start=${res.code}`;
    await ctx.reply(`${FA_MESSAGES.aliasUpdated}\n<code>${url}</code>`, {
      parse_mode: 'HTML',
      reply_markup: buildMainMenuKeyboard(user.unreadCount),
    });
    return;
  }

  if (state.kind === 'add_blocked_word') {
    const rawWord = ctx.message.text?.trim();
    if (!rawWord) {
      await ctx.reply(FA_MESSAGES.promptTextOnly);
      return;
    }
    const res = await addBlockedWord(user.id, rawWord);
    await clearPendingState(from.id);
    const words = await listBlockedWords(user.id);
    const text = res.ok
      ? FA_MESSAGES.blockedWordAdded(escapeHtml(res.word.word))
      : res.reason === 'duplicate'
        ? FA_MESSAGES.blockedWordExists
        : res.reason === 'limit'
          ? FA_MESSAGES.blockedWordLimitReached
          : FA_MESSAGES.blockedWordInvalid;
    await ctx.reply(text, {
      parse_mode: 'HTML',
      reply_markup: buildBlockedWordsKeyboard(words),
    });
    return;
  }

  if (state.kind === 'admin_broadcast') {
    await clearPendingState(from.id);
    if (!isAdminTelegramId(from.id)) return;

    const media = extractMediaPayload(ctx);
    if (!media) {
      await ctx.reply(FA_MESSAGES.unsupportedMedia);
      return;
    }
    const recipients = await getActiveBroadcastRecipients();
    await ctx.reply(FA_MESSAGES.adminBroadcastStarted(recipients.length), {
      parse_mode: 'HTML',
    });

    const captionHtml = media.text ? escapeHtml(media.text) : '';
    let sent = 0;
    let failed = 0;
    for (const targetId of recipients) {
      const ok = await deliverTelegramMessage({
        api: ctx.api,
        targetTelegramId: targetId,
        captionHtml,
        media,
      });
      if (ok) {
        sent += 1;
      } else {
        failed += 1;
      }
      await delay(LIMITS.BROADCAST_DELAY_MS);
    }

    await ctx.reply(FA_MESSAGES.adminBroadcastDone(sent, failed), {
      parse_mode: 'HTML',
      reply_markup: buildAdminBackKeyboard(),
    });
    return;
  }

  const media = extractMediaPayload(ctx);
  if (!media) {
    await ctx.reply(FA_MESSAGES.unsupportedMedia);
    return;
  }
  if (media.text && media.text.length > LIMITS.MAX_MESSAGE_LENGTH) {
    await ctx.reply(FA_MESSAGES.messageTooLong);
    return;
  }

  const safeBody = media.text
    ? escapeHtml(media.text)
    : `<i>[${FA_MESSAGES.mediaLabels[media.mediaType]}]</i>`;

  if (state.kind === 'send') {
    const shareIdentity = state.identifiedConsent === true;
    const result = await sendAnonymousMessage({
      senderId: user.id,
      recipientId: state.recipientId,
      shareLinkId: state.shareLinkId,
      mediaType: media.mediaType,
      text: media.text,
      telegramFileId: media.telegramFileId,
      shareIdentity,
    });

    await clearPendingState(from.id);

    if (!result.ok) {
      const errorText =
        result.reason === 'self'
          ? FA_MESSAGES.selfLinkWarning
          : result.reason === 'blocked'
            ? FA_MESSAGES.blockedWarning
            : result.reason === 'filtered'
              ? FA_MESSAGES.filteredWordWarning
              : result.reason === 'media_disabled'
                ? 'گیرنده دریافت این نوع فایل/رسانه را در تنظیمات خود بسته است.'
                : result.reason === 'link_blocked'
                  ? 'گیرنده دریافت پیام‌های حاوی لینک را در تنظیمات خود بسته است.'
                  : FA_MESSAGES.recipientUnavailable;
      await ctx.reply(errorText, { reply_markup: buildMainMenuKeyboard(user.unreadCount) });
      return;
    }

    if (result.inQuietHours) {
      await ctx.reply(FA_MESSAGES.messageSent, {
        reply_markup: buildMainMenuKeyboard(user.unreadCount),
      });
      return;
    }

    const captionHtml = result.senderIdentity
      ? FA_MESSAGES.incomingIdentified({
          senderName: escapeHtml(result.senderIdentity.firstName),
          senderUsername: result.senderIdentity.username
            ? escapeHtml(result.senderIdentity.username)
            : null,
          senderTelegramId: result.senderIdentity.telegramId,
          body: safeBody,
          isReply: false,
        })
      : FA_MESSAGES.incomingAnonymous(safeBody, false);

    const delivered = await deliverTelegramMessage({
      api: ctx.api,
      targetTelegramId: result.deliveryTelegramId,
      captionHtml,
      media,
      replyMarkup: buildIncomingNotificationKeyboard(result.message.id, result.message.aliasId),
    });

    await ctx.reply(delivered ? FA_MESSAGES.messageSent : FA_MESSAGES.messageSentWithoutPush, {
      reply_markup: buildMainMenuKeyboard(user.unreadCount),
    });
    return;
  }

  const replyResult = await sendReplyToMessage({
    actorUserId: user.id,
    targetMessageId: state.targetMessageId,
    role: state.role,
    mediaType: media.mediaType,
    text: media.text,
    telegramFileId: media.telegramFileId,
  });

  await clearPendingState(from.id);

  if (!replyResult.ok) {
    const errorText =
      replyResult.reason === 'blocked'
        ? FA_MESSAGES.blockedWarning
        : replyResult.reason === 'filtered'
          ? FA_MESSAGES.filteredWordWarning
          : replyResult.reason === 'not_found'
            ? FA_MESSAGES.messageNotFound
            : FA_MESSAGES.recipientUnavailable;
    await ctx.reply(errorText, { reply_markup: buildMainMenuKeyboard(user.unreadCount) });
    return;
  }

  const captionHtml =
    replyResult.targetRole === 'sender'
      ? FA_MESSAGES.incomingReplyFromRecipient(safeBody)
      : FA_MESSAGES.incomingAnonymous(safeBody, true);

  const replyMarkup =
    replyResult.targetRole === 'sender'
      ? buildSenderReplyKeyboard(replyResult.messageId)
      : buildIncomingNotificationKeyboard(replyResult.messageId, replyResult.aliasId);

  const delivered = await deliverTelegramMessage({
    api: ctx.api,
    targetTelegramId: replyResult.targetTelegramId,
    captionHtml,
    media,
    replyMarkup,
  });

  await ctx.reply(delivered ? FA_MESSAGES.replySent : FA_MESSAGES.replySentWithoutPush, {
    reply_markup: buildMainMenuKeyboard(user.unreadCount),
  });
});
