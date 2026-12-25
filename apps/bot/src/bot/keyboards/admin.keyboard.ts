import { encodeCallback, FA_MESSAGES } from '@sayeh/shared';
import { InlineKeyboard } from 'grammy';
import { env } from '../../config/env.js';
import type { AdminReportSummaryDTO } from '../../services/admin.service.js';

export function buildAdminMenuKeyboard(): InlineKeyboard {
  const kb = new InlineKeyboard();
  if (env.WEBAPP_URL) {
    const adminUrl = `${env.WEBAPP_URL.replace(/\/$/, '')}/admin.html`;
    kb.webApp('🛡 پنل مدیریت شیشه‌ای (مینی‌اپ)', adminUrl).row();
  }
  return kb
    .text(FA_MESSAGES.buttons.adminStats, encodeCallback({ type: 'admin_stats' }))
    .text(FA_MESSAGES.buttons.adminReports, encodeCallback({ type: 'admin_reports' }))
    .row()
    .text(FA_MESSAGES.buttons.adminBroadcast, encodeCallback({ type: 'admin_broadcast' }))
    .row()
    .text(FA_MESSAGES.buttons.backToMenu, encodeCallback({ type: 'menu' }));
}

export function buildAdminBackKeyboard(): InlineKeyboard {
  return new InlineKeyboard().text(
    FA_MESSAGES.buttons.adminBack,
    encodeCallback({ type: 'admin_menu' }),
  );
}

export function buildAdminReportsKeyboard(reports: AdminReportSummaryDTO[]): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const report of reports) {
    kb.text(
      `🚨 ${report.snippet}`,
      encodeCallback({ type: 'admin_report_view', reportId: report.id }),
    ).row();
  }
  kb.text(FA_MESSAGES.buttons.adminBack, encodeCallback({ type: 'admin_menu' }));
  return kb;
}

export function buildAdminReportDetailKeyboard(reportId: string): InlineKeyboard {
  return new InlineKeyboard()
    .text(
      FA_MESSAGES.buttons.adminBanSender,
      encodeCallback({ type: 'admin_report_ban', reportId }),
    )
    .text(
      FA_MESSAGES.buttons.adminDismissReport,
      encodeCallback({ type: 'admin_report_dismiss', reportId }),
    )
    .row()
    .text(FA_MESSAGES.buttons.adminReports, encodeCallback({ type: 'admin_reports' }));
}
