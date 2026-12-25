import { decodeCallback, FA_MESSAGES, LIMITS } from '@sayeh/shared';
import { Composer, type Context } from 'grammy';
import { clearPendingState, setPendingState } from '../../lib/state-store.js';
import {
  deleteBlockedWord,
  listBlockedAliasesForRecipient,
  listBlockedWords,
} from '../../services/moderation.service.js';
import { upsertTelegramUser } from '../../services/user.service.js';
import { buildCancelKeyboard } from '../keyboards/main.keyboard.js';
import {
  buildBlockedListKeyboard,
  buildBlockedWordsKeyboard,
} from '../keyboards/moderation.keyboard.js';

export const moderationComposer = new Composer();

async function renderBlockedWords(ctx: Context, userId: string): Promise<void> {
  const words = await listBlockedWords(userId);
  await ctx.editMessageText(FA_MESSAGES.blockedWordsHeader(words.length), {
    parse_mode: 'HTML',
    reply_markup: buildBlockedWordsKeyboard(words),
  });
}

moderationComposer.on('callback_query:data', async (ctx, next) => {
  const action = decodeCallback(ctx.callbackQuery.data);
  if (!action) {
    await next();
    return;
  }

  const from = ctx.from;
  const getUser = () =>
    upsertTelegramUser({
      telegramId: BigInt(from.id),
      ...(from.username ? { username: from.username } : {}),
      firstName: from.first_name,
    });

  if (action.type === 'blocked_list') {
    await clearPendingState(from.id);
    const user = await getUser();
    const aliases = await listBlockedAliasesForRecipient(user.id);
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(FA_MESSAGES.blockedListHeader(aliases.length), {
      parse_mode: 'HTML',
      reply_markup: buildBlockedListKeyboard(aliases),
    });
    return;
  }

  if (action.type === 'words_list') {
    await clearPendingState(from.id);
    const user = await getUser();
    await ctx.answerCallbackQuery();
    await renderBlockedWords(ctx, user.id);
    return;
  }

  if (action.type === 'word_add') {
    const user = await getUser();
    const words = await listBlockedWords(user.id);
    if (words.length >= LIMITS.MAX_BLOCKED_WORDS_PER_USER) {
      await ctx.answerCallbackQuery({
        text: FA_MESSAGES.blockedWordLimitReached,
        show_alert: true,
      });
      return;
    }
    await setPendingState(from.id, { kind: 'add_blocked_word' });
    await ctx.answerCallbackQuery();
    await ctx.reply(FA_MESSAGES.addBlockedWordInstruction, {
      parse_mode: 'HTML',
      reply_markup: buildCancelKeyboard(),
    });
    return;
  }

  if (action.type === 'word_delete') {
    const user = await getUser();
    const deleted = await deleteBlockedWord(user.id, action.wordId);
    await ctx.answerCallbackQuery({
      text: deleted ? FA_MESSAGES.blockedWordDeleted : FA_MESSAGES.messageNotFound,
    });
    if (deleted) {
      await renderBlockedWords(ctx, user.id);
    }
    return;
  }

  await next();
});
