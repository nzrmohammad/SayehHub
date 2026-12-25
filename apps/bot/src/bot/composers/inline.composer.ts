import { prisma } from '@sayeh/db';
import { escapeHtml } from '@sayeh/shared';
import { Composer, InlineKeyboard } from 'grammy';
import type { InlineQueryResultArticle } from 'grammy/types';
import { env } from '../../config/env.js';

export const inlineComposer = new Composer();

/**
 * Handles `@SayehHubBot` inline queries in any chat/group so users can share
 * their active anonymous link or latest poll in one tap.
 */
inlineComposer.on('inline_query', async (ctx) => {
  const tgId = BigInt(ctx.from.id);
  const user = await prisma.user.findUnique({
    where: { telegramId: tgId },
    select: {
      shareLinks: {
        where: { isActive: true },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
        take: 3,
        select: { id: true, code: true, label: true, prompt: true },
      },
      polls: {
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
        take: 2,
        select: { id: true, code: true, question: true },
      },
    },
  });

  const botUsername = ctx.me.username ?? env.BOT_USERNAME;
  const results: InlineQueryResultArticle[] = [];

  for (const link of user?.shareLinks ?? []) {
    const url = `https://t.me/${botUsername}?start=${link.code}`;
    results.push({
      type: 'article',
      id: `lnk_${link.id}`,
      title: link.label ?? 'لینک ارتباطی من',
      description: link.prompt.slice(0, 70),
      input_message_content: {
        message_text: `<b>${escapeHtml(link.prompt)}</b>\n\nروی دکمه زیر بزن و پیام بفرست:`,
        parse_mode: 'HTML',
      },
      reply_markup: new InlineKeyboard().url('ارسال پیام در سایه', url),
    });
  }

  for (const poll of user?.polls ?? []) {
    const url = `https://t.me/${botUsername}?start=${poll.code}`;
    results.push({
      type: 'article',
      id: `pol_${poll.id}`,
      title: `📊 ${poll.question}`,
      description: 'نظرسنجی ناشناس فعال',
      input_message_content: {
        message_text: `📊 <b>نظرسنجی ناشناس</b>\n\n${escapeHtml(poll.question)}`,
        parse_mode: 'HTML',
      },
      reply_markup: new InlineKeyboard().url('ثبت رأی ناشناس 📊', url),
    });
  }

  if (results.length === 0) {
    results.push({
      type: 'article',
      id: 'sayeh_intro',
      title: 'ساخت لینک ارتباطی در سایه',
      description: 'وارد ربات شو و لینک اختصاصی خودت را بساز',
      input_message_content: {
        message_text: `در @${botUsername} لینک ارتباطی خودت رو بساز!`,
      },
      reply_markup: new InlineKeyboard().url('شروع در سایه', `https://t.me/${botUsername}`),
    });
  }

  await ctx.answerInlineQuery(results, { cache_time: 10, is_personal: true });
});
