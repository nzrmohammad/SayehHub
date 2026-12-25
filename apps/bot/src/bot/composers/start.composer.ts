import { prisma } from '@sayeh/db';
import { decodeCallback, encodeCallback, escapeHtml, FA_MESSAGES } from '@sayeh/shared';
import { Composer, InlineKeyboard } from 'grammy';
import { env } from '../../config/env.js';
import { clearPendingState, setPendingState } from '../../lib/state-store.js';
import { findPollByCode } from '../../services/poll.service.js';
import { registerReferralIfEligible } from '../../services/referral.service.js';
import { promptPhoneVerification } from './settings.composer.js';
import { findLinkTargetForSend, upsertTelegramUser } from '../../services/user.service.js';
import {
  buildBackToMenuKeyboard,
  buildCancelKeyboard,
  buildMainMenuKeyboard,
} from '../keyboards/main.keyboard.js';

export const startComposer = new Composer();

startComposer.command('start', async (ctx) => {
  const from = ctx.from;
  if (!from) return;

  await clearPendingState(from.id);

  const user = await upsertTelegramUser({
    telegramId: BigInt(from.id),
    ...(from.username ? { username: from.username } : {}),
    firstName: from.first_name,
  });

  const payload = ctx.match.trim();
  if (payload === 'verify') {
    await promptPhoneVerification(ctx);
    return;
  }
  if (payload.startsWith('poll_')) {
    const poll = await findPollByCode(payload);
    if (!poll) {
      await ctx.reply('این نظرسنجی پیدا نشد یا بسته شده است.', {
        reply_markup: buildMainMenuKeyboard(user.unreadCount),
      });
      return;
    }
    const kb = new InlineKeyboard();
    for (const opt of poll.options) {
      kb.text(opt.label, encodeCallback({ type: 'poll_vote', optionId: opt.id })).row();
    }
    await ctx.reply(`📊 <b>نظرسنجی ناشناس</b>\n\n${escapeHtml(poll.question)}`, {
      parse_mode: 'HTML',
      reply_markup: kb,
    });
    return;
  }

  if (payload.startsWith('ref_') && /^\d+$/.test(payload.slice(4))) {
    await registerReferralIfEligible(BigInt(payload.slice(4)), user.id);
    const displayName = escapeHtml(from.first_name || 'دوست عزیز');
    await ctx.reply(FA_MESSAGES.welcome(displayName, user.receivedCount, user.unreadCount), {
      parse_mode: 'HTML',
      reply_markup: buildMainMenuKeyboard(user.unreadCount),
    });
    return;
  }

  if (payload.length > 0) {
    const target = await findLinkTargetForSend(payload, BigInt(from.id));
    if (!target?.acceptsMessages) {
      await ctx.reply(FA_MESSAGES.linkNotFound, {
        reply_markup: buildMainMenuKeyboard(user.unreadCount),
      });
      return;
    }
    if (target.isSelf) {
      await ctx.reply(FA_MESSAGES.selfLinkWarning, {
        reply_markup: buildMainMenuKeyboard(user.unreadCount),
      });
      return;
    }

    // Safe default until the new sender-identity mechanism is defined: never expose identity without disclosure.
    await setPendingState(from.id, {
      kind: 'send',
      recipientId: target.recipientId,
      shareLinkId: target.shareLinkId,
      identifiedConsent: false,
    });
    await ctx.reply(FA_MESSAGES.sendPrompt(escapeHtml(target.welcomePrompt)), {
      parse_mode: 'HTML',
      reply_markup: buildCancelKeyboard(),
    });
    return;
  }

  const displayName = escapeHtml(from.first_name || 'دوست عزیز');
  await ctx.reply(FA_MESSAGES.welcome(displayName, user.receivedCount, user.unreadCount), {
    parse_mode: 'HTML',
    reply_markup: buildMainMenuKeyboard(user.unreadCount),
  });
});

startComposer.command('cancel', async (ctx) => {
  const from = ctx.from;
  if (!from) return;
  await clearPendingState(from.id);
  const user = await upsertTelegramUser({
    telegramId: BigInt(from.id),
    ...(from.username ? { username: from.username } : {}),
    firstName: from.first_name,
  });
  await ctx.reply(FA_MESSAGES.cancelled, {
    reply_markup: buildMainMenuKeyboard(user.unreadCount),
  });
});

startComposer.on('callback_query:data', async (ctx, next) => {
  const action = decodeCallback(ctx.callbackQuery.data);
  if (!action) {
    await ctx.answerCallbackQuery();
    return;
  }

  const from = ctx.from;
  if (action.type === 'menu') {
    await clearPendingState(from.id);
    const user = await upsertTelegramUser({
      telegramId: BigInt(from.id),
      ...(from.username ? { username: from.username } : {}),
      firstName: from.first_name,
    });
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(
      FA_MESSAGES.welcome(escapeHtml(from.first_name), user.receivedCount, user.unreadCount),
      {
        parse_mode: 'HTML',
        reply_markup: buildMainMenuKeyboard(user.unreadCount),
      },
    );
    return;
  }

  if (action.type === 'link') {
    await clearPendingState(from.id);
    const user = await upsertTelegramUser({
      telegramId: BigInt(from.id),
      ...(from.username ? { username: from.username } : {}),
      firstName: from.first_name,
    });
    await ctx.answerCallbackQuery();
    if (!user.linkCode) {
      await ctx.editMessageText(
        'هنوز هیچ لینکی نساخته‌ای! از بخش <b>لینک‌های من</b> اولین لینک خودت را بساز.',
        {
          parse_mode: 'HTML',
          reply_markup: buildBackToMenuKeyboard(),
        },
      );
      return;
    }
    const botUsername = ctx.me.username ?? env.BOT_USERNAME;
    const url = `https://t.me/${botUsername}?start=${user.linkCode}`;
    await ctx.editMessageText(
      FA_MESSAGES.myLink(url, escapeHtml(user.welcomePrompt), user.acceptsMessages),
      {
        parse_mode: 'HTML',
        reply_markup: buildBackToMenuKeyboard(),
      },
    );
    return;
  }

  if (action.type === 'privacy') {
    await clearPendingState(from.id);
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(FA_MESSAGES.privacySummary, {
      parse_mode: 'HTML',
      reply_markup: buildBackToMenuKeyboard(),
    });
    return;
  }

  if (action.type === 'consent_send') {
    const link = await prisma.shareLink.findUnique({
      where: { id: action.linkId },
      select: {
        id: true,
        isActive: true,
        expiresAt: true,
        maxMessages: true,
        prompt: true,
        userId: true,
        _count: { select: { messages: true } },
        user: { select: { telegramId: true, acceptsMessages: true, isBanned: true } },
      },
    });
    if (
      !link?.isActive ||
      !link.user.acceptsMessages ||
      link.user.isBanned ||
      (link.expiresAt && link.expiresAt.getTime() <= Date.now()) ||
      (link.maxMessages !== null && link._count.messages >= link.maxMessages)
    ) {
      await ctx.answerCallbackQuery({ text: FA_MESSAGES.linkNotFound, show_alert: true });
      return;
    }
    if (link.user.telegramId === BigInt(from.id)) {
      await ctx.answerCallbackQuery({ text: FA_MESSAGES.selfLinkWarning, show_alert: true });
      return;
    }
    await setPendingState(from.id, {
      kind: 'send',
      recipientId: link.userId,
      shareLinkId: link.id,
      identifiedConsent: true,
    });
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(FA_MESSAGES.sendPrompt(escapeHtml(link.prompt)), {
      parse_mode: 'HTML',
      reply_markup: buildCancelKeyboard(),
    });
    return;
  }

  if (action.type === 'cancel') {
    await clearPendingState(from.id);
    const user = await upsertTelegramUser({
      telegramId: BigInt(from.id),
      ...(from.username ? { username: from.username } : {}),
      firstName: from.first_name,
    });
    await ctx.answerCallbackQuery({ text: FA_MESSAGES.cancelled });
    await ctx.editMessageText(
      FA_MESSAGES.welcome(escapeHtml(from.first_name), user.receivedCount, user.unreadCount),
      {
        parse_mode: 'HTML',
        reply_markup: buildMainMenuKeyboard(user.unreadCount),
      },
    );
    return;
  }

  await next();
});
