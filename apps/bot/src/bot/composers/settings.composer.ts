import { decodeCallback, escapeHtml, FA_MESSAGES } from '@sayeh/shared';
import { Composer, Keyboard } from 'grammy';
import { clearPendingState, setPendingState } from '../../lib/state-store.js';
import {
  markUserPhoneVerified,
  toggleAcceptsMessages,
  upsertTelegramUser,
} from '../../services/user.service.js';
import {
  buildCancelKeyboard,
  buildMainMenuKeyboard,
  buildSettingsKeyboard,
} from '../keyboards/main.keyboard.js';

export const settingsComposer = new Composer();

export async function promptPhoneVerification(ctx: {
  reply: (text: string, opts?: Record<string, unknown>) => Promise<unknown>;
}): Promise<void> {
  const kb = new Keyboard()
    .requestContact('اشتراک شماره برای تأیید حساب')
    .row()
    .text('انصراف')
    .resized()
    .oneTime();
  await ctx.reply(
    'برای دریافت نشان <b>حساب تأییدشده</b>، شماره‌ی خودت را با دکمه‌ی زیر به اشتراک بگذار.\n<i>فقط تاریخ تأیید ذخیره می‌شود و شماره‌ی تو نگهداری نمی‌شود.</i>',
    { parse_mode: 'HTML', reply_markup: kb },
  );
}

settingsComposer.command('verify', async (ctx) => {
  await promptPhoneVerification(ctx);
});

settingsComposer.hears('انصراف', async (ctx) => {
  const from = ctx.from;
  if (!from) return;
  const user = await upsertTelegramUser({
    telegramId: BigInt(from.id),
    ...(from.username ? { username: from.username } : {}),
    firstName: from.first_name,
  });
  await ctx.reply('لغو شد.', {
    reply_markup: { remove_keyboard: true },
  });
  await ctx.reply('به منوی اصلی برگشتی:', {
    reply_markup: buildMainMenuKeyboard(user.unreadCount),
  });
});

settingsComposer.on('message:contact', async (ctx) => {
  const from = ctx.from;
  const contact = ctx.message.contact;
  if (contact.user_id !== from.id) {
    await ctx.reply('فقط باید شماره‌ی اکانت تلگرام خودت را به اشتراک بگذاری.', {
      reply_markup: { remove_keyboard: true },
    });
    return;
  }
  await upsertTelegramUser({
    telegramId: BigInt(from.id),
    ...(from.username ? { username: from.username } : {}),
    firstName: from.first_name,
  });
  await markUserPhoneVerified(BigInt(from.id));
  await ctx.reply('حساب تو با موفقیت تأیید شد! نشان «حساب تأییدشده» در پروفایل فعال گردید.', {
    reply_markup: { remove_keyboard: true },
  });
});

settingsComposer.on('callback_query:data', async (ctx, next) => {
  const action = decodeCallback(ctx.callbackQuery.data);
  if (!action) {
    await next();
    return;
  }

  const from = ctx.from;
  if (action.type === 'settings') {
    await clearPendingState(from.id);
    const user = await upsertTelegramUser({
      telegramId: BigInt(from.id),
      ...(from.username ? { username: from.username } : {}),
      firstName: from.first_name,
    });
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(
      FA_MESSAGES.settingsMenu(user.acceptsMessages, escapeHtml(user.welcomePrompt)),
      {
        parse_mode: 'HTML',
        reply_markup: buildSettingsKeyboard(user.acceptsMessages),
      },
    );
    return;
  }

  if (action.type === 'toggle_accept') {
    const user = await upsertTelegramUser({
      telegramId: BigInt(from.id),
      ...(from.username ? { username: from.username } : {}),
      firstName: from.first_name,
    });
    const nextState = await toggleAcceptsMessages(user.id);
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(FA_MESSAGES.settingsMenu(nextState, escapeHtml(user.welcomePrompt)), {
      parse_mode: 'HTML',
      reply_markup: buildSettingsKeyboard(nextState),
    });
    return;
  }

  if (action.type === 'edit_prompt') {
    const user = await upsertTelegramUser({
      telegramId: BigInt(from.id),
      ...(from.username ? { username: from.username } : {}),
      firstName: from.first_name,
    });
    if (!user.defaultShareLinkId) {
      await ctx.answerCallbackQuery({
        text: 'ابتدا از بخش لینک‌های من یک لینک بساز.',
        show_alert: true,
      });
      return;
    }
    await setPendingState(from.id, {
      kind: 'edit_prompt',
      shareLinkId: user.defaultShareLinkId,
    });
    await ctx.answerCallbackQuery();
    await ctx.reply(FA_MESSAGES.editPromptInstruction, {
      parse_mode: 'HTML',
      reply_markup: buildCancelKeyboard(),
    });
    return;
  }

  await next();
});
