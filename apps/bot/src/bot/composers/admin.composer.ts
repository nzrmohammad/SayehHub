import { decodeCallback, escapeHtml, FA_MESSAGES } from '@sayeh/shared';
import { Composer } from 'grammy';
import { env } from '../../config/env.js';
import { clearPendingState, setPendingState } from '../../lib/state-store.js';
import {
  banSenderFromReport,
  dismissReport,
  getAdminStats,
  getReportDetailForAdmin,
  listOpenReports,
} from '../../services/admin.service.js';
import {
  buildAdminBackKeyboard,
  buildAdminMenuKeyboard,
  buildAdminReportDetailKeyboard,
  buildAdminReportsKeyboard,
} from '../keyboards/admin.keyboard.js';
import { buildCancelKeyboard } from '../keyboards/main.keyboard.js';

export const adminComposer = new Composer();

export function isAdminTelegramId(telegramId: number): boolean {
  return env.adminTelegramIds.includes(BigInt(telegramId));
}

adminComposer.command('admin', async (ctx) => {
  const from = ctx.from;
  if (!from || !isAdminTelegramId(from.id)) {
    return;
  }

  await clearPendingState(from.id);
  await ctx.reply(FA_MESSAGES.adminMenu, {
    parse_mode: 'HTML',
    reply_markup: buildAdminMenuKeyboard(),
  });
});

adminComposer.on('callback_query:data', async (ctx, next) => {
  const action = decodeCallback(ctx.callbackQuery.data);
  if (!action?.type.startsWith('admin_')) {
    await next();
    return;
  }

  const from = ctx.from;
  if (!isAdminTelegramId(from.id)) {
    await ctx.answerCallbackQuery();
    return;
  }

  if (action.type === 'admin_menu') {
    await clearPendingState(from.id);
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(FA_MESSAGES.adminMenu, {
      parse_mode: 'HTML',
      reply_markup: buildAdminMenuKeyboard(),
    });
    return;
  }

  if (action.type === 'admin_stats') {
    const stats = await getAdminStats();
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(FA_MESSAGES.adminStats(stats), {
      parse_mode: 'HTML',
      reply_markup: buildAdminBackKeyboard(),
    });
    return;
  }

  if (action.type === 'admin_reports') {
    const reports = await listOpenReports();
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(FA_MESSAGES.adminReportsHeader(reports.length), {
      parse_mode: 'HTML',
      reply_markup: buildAdminReportsKeyboard(reports),
    });
    return;
  }

  if (action.type === 'admin_report_view') {
    const detail = await getReportDetailForAdmin(action.reportId);
    if (!detail) {
      await ctx.answerCallbackQuery({ text: FA_MESSAGES.adminReportNotFound, show_alert: true });
      return;
    }
    const body = detail.text
      ? escapeHtml(detail.text)
      : `<i>[${FA_MESSAGES.mediaLabels[detail.mediaType]}]</i>`;
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(
      FA_MESSAGES.adminReportDetail({
        reportId: detail.id,
        messageId: detail.messageId,
        mediaLabel: FA_MESSAGES.mediaLabels[detail.mediaType],
        body,
        senderBanned: detail.senderBanned,
      }),
      {
        parse_mode: 'HTML',
        reply_markup: buildAdminReportDetailKeyboard(detail.id),
      },
    );
    return;
  }

  if (action.type === 'admin_report_ban') {
    const ok = await banSenderFromReport(BigInt(from.id), action.reportId);
    await ctx.answerCallbackQuery({
      text: ok ? FA_MESSAGES.adminReportBanned : FA_MESSAGES.adminReportNotFound,
      show_alert: true,
    });
    const reports = await listOpenReports();
    await ctx.editMessageText(FA_MESSAGES.adminReportsHeader(reports.length), {
      parse_mode: 'HTML',
      reply_markup: buildAdminReportsKeyboard(reports),
    });
    return;
  }

  if (action.type === 'admin_report_dismiss') {
    const ok = await dismissReport(BigInt(from.id), action.reportId);
    await ctx.answerCallbackQuery({
      text: ok ? FA_MESSAGES.adminReportDismissed : FA_MESSAGES.adminReportNotFound,
      show_alert: true,
    });
    const reports = await listOpenReports();
    await ctx.editMessageText(FA_MESSAGES.adminReportsHeader(reports.length), {
      parse_mode: 'HTML',
      reply_markup: buildAdminReportsKeyboard(reports),
    });
    return;
  }

  if (action.type === 'admin_broadcast') {
    await setPendingState(from.id, { kind: 'admin_broadcast' });
    await ctx.answerCallbackQuery();
    await ctx.reply(FA_MESSAGES.adminBroadcastInstruction, {
      parse_mode: 'HTML',
      reply_markup: buildCancelKeyboard(),
    });
    return;
  }

  await next();
});
