import { prisma } from '@sayeh/db';
import { decodeCallback, encodeCallback, escapeHtml, LIMITS, toPersianDigits } from '@sayeh/shared';
import { Composer, InlineKeyboard } from 'grammy';
import { env } from '../../config/env.js';
import { deliverTelegramMessage } from '../../lib/telegram-delivery.js';
import { castAnonymousPollVote } from '../../services/poll.service.js';
import { getReferralSummary } from '../../services/referral.service.js';
import { createRevealRequest, respondRevealRequest } from '../../services/reveal.service.js';
import { upsertTelegramUser } from '../../services/user.service.js';
import { buildBackToMenuKeyboard } from '../keyboards/main.keyboard.js';

export const featuresComposer = new Composer();

const STARS_PACK_AMOUNT = LIMITS.PRICING.STARS_PACK_AMOUNT;
const STARS_PACK_CREDITS = LIMITS.PRICING.STARS_PACK_CREDITS;

featuresComposer.command('ref', async (ctx) => {
  const from = ctx.from;
  if (!from) return;
  const user = await upsertTelegramUser({
    telegramId: BigInt(from.id),
    ...(from.username ? { username: from.username } : {}),
    firstName: from.first_name,
  });
  const ref = await getReferralSummary(user.id);
  const botUsername = ctx.me.username ?? env.BOT_USERNAME;
  const url = `https://t.me/${botUsername}?start=${ref.referralCode}`;
  await ctx.reply(
    `🎁 <b>دعوت دوستان و امتیاز رایگان</b>\n\n` +
      `لینک معرفی تو:\n<code>${url}</code>\n\n` +
      `👥 تعداد دعوت‌های موفق: <b>${toPersianDigits(ref.invitedCount)}</b>\n` +
      `🔗 لینک اضافی کسب‌شده: <b>${toPersianDigits(ref.bonusLinkSlots)}</b>\n` +
      `⭐ موجودی امتیاز: <b>${toPersianDigits(ref.creditBalance)}</b>\n\n` +
      `با هر ۳ دعوت موفق، یک جایگاه لینک اختصاصی رایگان باز می‌شود.`,
    { parse_mode: 'HTML', reply_markup: buildBackToMenuKeyboard() },
  );
});

featuresComposer.command('buy', async (ctx) => {
  const from = ctx.from;
  if (!from) return;
  await ctx.replyWithInvoice(
    'بسته ۵۰ امتیازی سایه',
    'باز کردن قالب‌های ویژه کارت استوری و امکانات بیشتر (بدون افشای هویت کاربران).',
    `credits_50_${String(from.id)}_${String(Date.now())}`,
    'XTR',
    [{ label: '۵۰ امتیاز سایه', amount: STARS_PACK_AMOUNT }],
  );
});

featuresComposer.on('pre_checkout_query', async (ctx) => {
  await ctx.answerPreCheckoutQuery(true);
});

featuresComposer.on('message:successful_payment', async (ctx) => {
  const payment = ctx.message.successful_payment;
  if (payment.currency !== 'XTR' || payment.total_amount < STARS_PACK_AMOUNT) {
    return;
  }
  const from = ctx.from;
  const user = await upsertTelegramUser({
    telegramId: BigInt(from.id),
    ...(from.username ? { username: from.username } : {}),
    firstName: from.first_name,
  });

  const chargeId = payment.telegram_payment_charge_id;
  await prisma.$transaction(async (tx) => {
    const existing = await tx.payment.findUnique({
      where: { idempotencyKey: chargeId },
      select: { id: true },
    });
    if (existing) return;

    const created = await tx.payment.create({
      data: {
        userId: user.id,
        provider: 'TELEGRAM_STARS',
        amount: payment.total_amount,
        currency: payment.currency,
        purpose: 'CREDITS_50',
        status: 'PAID',
        externalRef: chargeId,
        idempotencyKey: chargeId,
        paidAt: new Date(),
      },
      select: { id: true },
    });

    await tx.creditTransaction.create({
      data: {
        userId: user.id,
        delta: STARS_PACK_CREDITS,
        reason: 'STARS_PURCHASE',
        referenceId: created.id,
      },
    });
  });

  await ctx.reply(
    `✅ پرداخت موفق! <b>${toPersianDigits(STARS_PACK_CREDITS)}</b> امتیاز به حسابت اضافه شد.`,
    { parse_mode: 'HTML', reply_markup: buildBackToMenuKeyboard() },
  );
});

featuresComposer.on('callback_query:data', async (ctx, next) => {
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

  if (action.type === 'poll_vote') {
    const user = await getUser();
    const res = await castAnonymousPollVote(user.id, action.optionId);
    if (!res.ok) {
      await ctx.answerCallbackQuery({
        text:
          res.reason === 'already_voted'
            ? 'تو قبلاً در این نظرسنجی رأی داده‌ای!'
            : 'این نظرسنجی بسته یا حذف شده است.',
        show_alert: true,
      });
      return;
    }
    await ctx.answerCallbackQuery({
      text: `رأی ناشناس تو برای «${res.label}» ثبت شد!`,
      show_alert: true,
    });
    return;
  }

  if (action.type === 'referral') {
    const user = await getUser();
    const ref = await getReferralSummary(user.id);
    const botUsername = ctx.me.username ?? env.BOT_USERNAME;
    const url = `https://t.me/${botUsername}?start=${ref.referralCode}`;
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(
      `🎁 <b>دعوت دوستان و امتیاز</b>\n\n` +
        `لینک معرفی تو:\n<code>${url}</code>\n\n` +
        `👥 دعوت‌های موفق: <b>${toPersianDigits(ref.invitedCount)}</b> | لینک اضافی: <b>${toPersianDigits(ref.bonusLinkSlots)}</b>\n` +
        `⭐ امتیاز فعلی: <b>${toPersianDigits(ref.creditBalance)}</b>`,
      { parse_mode: 'HTML', reply_markup: buildBackToMenuKeyboard() },
    );
    return;
  }

  if (action.type === 'reveal_ask') {
    const user = await getUser();
    const res = await createRevealRequest(user.id, action.messageId);
    if (!res.ok) {
      const msg =
        res.reason === 'already_revealed'
          ? 'هویت این فرستنده قبلاً با رضایت خودش نمایش داده شده است.'
          : res.reason === 'duplicate'
            ? 'درخواست شناختن قبلاً ارسال شده و منتظر پاسخ فرستنده است.'
            : 'این پیام پیدا نشد.';
      await ctx.answerCallbackQuery({ text: msg, show_alert: true });
      return;
    }

    const kb = new InlineKeyboard()
      .text(
        '✅ بله، هویتم نمایش داده شود',
        encodeCallback({ type: 'reveal_approve', requestId: res.requestId }),
      )
      .row()
      .text(
        '🔒 نه، ناشناس بمانم',
        encodeCallback({ type: 'reveal_decline', requestId: res.requestId }),
      );

    await deliverTelegramMessage({
      api: ctx.api,
      targetTelegramId: res.senderTelegramId,
      captionHtml:
        '🙋 <b>درخواست آشکارسازی هویت</b>\n\n' +
        `گیرنده این پیام از تو پرسیده آیا مایل هستی هویتت نمایش داده شود؟\n\n` +
        `<i>${escapeHtml(res.snippet)}</i>\n\n` +
        'این کاملاً اختیاری است؛ تا وقتی تأیید نکنی ناشناس می‌مانی.',
      media: { mediaType: 'TEXT', text: res.snippet, telegramFileId: null },
      replyMarkup: kb,
    });

    await ctx.answerCallbackQuery({
      text: 'درخواست ارسال شد؛ فقط اگر فرستنده موافقت کند هویتش نمایش داده می‌شود.',
      show_alert: true,
    });
    return;
  }

  if (action.type === 'reveal_approve' || action.type === 'reveal_decline') {
    const user = await getUser();
    const approve = action.type === 'reveal_approve';
    const res = await respondRevealRequest({
      senderUserId: user.id,
      requestId: action.requestId,
      approve,
    });

    if (!res.ok) {
      await ctx.answerCallbackQuery({
        text: 'این درخواست قبلاً پاسخ داده شده یا منقضی است.',
        show_alert: true,
      });
      return;
    }

    await ctx.answerCallbackQuery({
      text: approve ? 'هویت تو با رضایتت نمایش داده شد.' : 'هویت تو همچنان کاملاً ناشناس ماند.',
      show_alert: true,
    });

    const notifyHtml =
      approve && res.revealedIdentity
        ? '✅ <b>فرستنده درخواست شناختن را پذیرفت!</b>\n\n' +
          `نام: <b>${escapeHtml(res.revealedIdentity.firstName ?? '—')}</b>` +
          (res.revealedIdentity.username
            ? `\nیوزرنیم: @${escapeHtml(res.revealedIdentity.username)}`
            : '')
        : '🔒 فرستنده ترجیح داد ناشناس بماند.';

    await deliverTelegramMessage({
      api: ctx.api,
      targetTelegramId: res.requesterTelegramId,
      captionHtml: notifyHtml,
      media: { mediaType: 'TEXT', text: null, telegramFileId: null },
    });
    return;
  }

  await next();
});
