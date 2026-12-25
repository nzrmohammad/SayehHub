import { decodeCallback, escapeHtml, FA_MESSAGES } from '@sayeh/shared';
import { Composer } from 'grammy';
import { clearPendingState, setPendingState } from '../../lib/state-store.js';
import { toggleAcceptsMessages, upsertTelegramUser } from '../../services/user.service.js';
import { buildCancelKeyboard, buildSettingsKeyboard } from '../keyboards/main.keyboard.js';

export const settingsComposer = new Composer();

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
