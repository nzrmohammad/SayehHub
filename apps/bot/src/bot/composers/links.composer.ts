import { decodeCallback, escapeHtml, FA_MESSAGES, LIMITS } from '@sayeh/shared';
import { Composer, type Context } from 'grammy';
import { env } from '../../config/env.js';
import { clearPendingState, setPendingState } from '../../lib/state-store.js';
import {
  deleteShareLink,
  getUserShareLinkById,
  listUserShareLinks,
  type ShareLinkDTO,
  toggleShareLinkActive,
} from '../../services/link.service.js';
import { getReferralSummary } from '../../services/referral.service.js';
import { upsertTelegramUser } from '../../services/user.service.js';
import { buildCancelKeyboard } from '../keyboards/main.keyboard.js';
import { buildLinkDetailKeyboard, buildLinksListKeyboard } from '../keyboards/links.keyboard.js';

export const linksComposer = new Composer();

function formatLinkDetail(link: ShareLinkDTO, botUsername: string): string {
  const title = escapeHtml(link.label ?? (link.isDefault ? 'لینک اصلی' : link.code));
  const url = `https://t.me/${botUsername}?start=${link.code}`;
  return FA_MESSAGES.linkDetail({
    title,
    url,
    prompt: escapeHtml(link.prompt),
    isDefault: link.isDefault,
    isActive: link.isActive,
    clickCount: link.clickCount,
    messageCount: link.messageCount,
  });
}

async function renderLinksList(ctx: Context, userId: string): Promise<void> {
  const links = await listUserShareLinks(userId);
  await ctx.editMessageText(FA_MESSAGES.linksHeader(links.length), {
    parse_mode: 'HTML',
    reply_markup: buildLinksListKeyboard(links),
  });
}

linksComposer.on('callback_query:data', async (ctx, next) => {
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

  if (action.type === 'links_list') {
    await clearPendingState(from.id);
    const user = await getUser();
    await ctx.answerCallbackQuery();
    await renderLinksList(ctx, user.id);
    return;
  }

  if (action.type === 'link_new') {
    const user = await getUser();
    const [links, ref] = await Promise.all([
      listUserShareLinks(user.id),
      getReferralSummary(user.id),
    ]);
    if (links.length >= LIMITS.MAX_LINKS_PER_USER + ref.bonusLinkSlots) {
      await ctx.answerCallbackQuery({ text: FA_MESSAGES.linkLimitReached, show_alert: true });
      return;
    }
    await setPendingState(from.id, { kind: 'create_link_label' });
    await ctx.answerCallbackQuery();
    await ctx.reply(FA_MESSAGES.newLinkLabelInstruction, {
      parse_mode: 'HTML',
      reply_markup: buildCancelKeyboard(),
    });
    return;
  }

  if (action.type === 'link_view') {
    const user = await getUser();
    const link = await getUserShareLinkById(user.id, action.linkId);
    if (!link) {
      await ctx.answerCallbackQuery({ text: FA_MESSAGES.linkNotFound, show_alert: true });
      return;
    }
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(formatLinkDetail(link, ctx.me.username ?? env.BOT_USERNAME), {
      parse_mode: 'HTML',
      reply_markup: buildLinkDetailKeyboard(link),
    });
    return;
  }

  if (action.type === 'link_toggle') {
    const user = await getUser();
    const toggled = await toggleShareLinkActive(user.id, action.linkId);
    if (toggled === null) {
      await ctx.answerCallbackQuery({ text: FA_MESSAGES.linkNotFound, show_alert: true });
      return;
    }
    const link = await getUserShareLinkById(user.id, action.linkId);
    await ctx.answerCallbackQuery();
    if (link) {
      await ctx.editMessageText(formatLinkDetail(link, ctx.me.username ?? env.BOT_USERNAME), {
        parse_mode: 'HTML',
        reply_markup: buildLinkDetailKeyboard(link),
      });
    }
    return;
  }

  if (action.type === 'link_prompt') {
    const user = await getUser();
    const link = await getUserShareLinkById(user.id, action.linkId);
    if (!link) {
      await ctx.answerCallbackQuery({ text: FA_MESSAGES.linkNotFound, show_alert: true });
      return;
    }
    await setPendingState(from.id, { kind: 'edit_prompt', shareLinkId: link.id });
    await ctx.answerCallbackQuery();
    await ctx.reply(FA_MESSAGES.editPromptInstruction, {
      parse_mode: 'HTML',
      reply_markup: buildCancelKeyboard(),
    });
    return;
  }

  if (action.type === 'link_alias') {
    const user = await getUser();
    const link = await getUserShareLinkById(user.id, action.linkId);
    if (!link) {
      await ctx.answerCallbackQuery({ text: FA_MESSAGES.linkNotFound, show_alert: true });
      return;
    }
    await setPendingState(from.id, { kind: 'edit_link_alias', shareLinkId: link.id });
    await ctx.answerCallbackQuery();
    await ctx.reply(FA_MESSAGES.editAliasInstruction, {
      parse_mode: 'HTML',
      reply_markup: buildCancelKeyboard(),
    });
    return;
  }

  if (action.type === 'link_delete') {
    const user = await getUser();
    const deleted = await deleteShareLink(user.id, action.linkId);
    await ctx.answerCallbackQuery({
      text: deleted ? FA_MESSAGES.linkDeleted : FA_MESSAGES.linkNotFoundOrDefault,
      show_alert: !deleted,
    });
    if (deleted) {
      await renderLinksList(ctx, user.id);
    }
    return;
  }

  await next();
});
