import { FA_MESSAGES, formatAnonymousAlias } from '@sayeh/shared';
import { apiClient } from '../api/client';
import type { HistoryFilter, MessageItem, ThreadMessageItem } from '../types';

export const SMART_FOLDERS: { id: HistoryFilter; label: string }[] = [
  { id: 'all', label: 'همه' },
  { id: 'unread', label: 'خوانده‌نشده' },
  { id: 'requests', label: 'درخواست‌ها' },
  { id: 'unanswered', label: 'بی‌پاسخ' },
  { id: 'starred', label: 'ستاره‌دار' },
  { id: 'media', label: 'رسانه‌ها' },
  { id: 'pinned', label: 'پین‌شده' },
];

export function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function formatSenderTitle(item: MessageItem): string {
  if (item.identityMode === 'REVEALED') {
    const name = item.revealedName ?? item.revealedUsername ?? item.revealedTelegramId;
    if (name) return name;
  }
  return formatAnonymousAlias(item.aliasNumber);
}

export async function loadInboxMeta() {
  const [wRes, aRes, dRes, qRes, sRes] = await Promise.all([
    apiClient.getWeeklyStats(),
    apiClient.getAdvancedStats(),
    apiClient.getWeeklyDigest(),
    apiClient.listQuickReplies(),
    apiClient.getStarsStatus(),
  ]);
  return {
    weekly: wRes.points,
    advStats: aRes,
    digest: dRes,
    quickReplies: qRes.items,
    isProUser: sRes.isPro,
  };
}

export async function downloadInboxJson(): Promise<void> {
  const data = await apiClient.exportMessages();
  triggerDownload(JSON.stringify(data, null, 2), 'sayeh-messages.json', 'application/json');
}

export async function downloadInboxHtml(): Promise<void> {
  const html = await apiClient.exportMessagesHtml();
  triggerDownload(html, 'sayeh-keepsake.html', 'text/html;charset=utf-8');
}

export function getLastOutgoingText(thread: ThreadMessageItem[]): string | undefined {
  return [...thread].reverse().find((m) => m.direction === 'outgoing')?.text ?? undefined;
}

export function buildScheduledPostText(
  message: MessageItem,
  thread: ThreadMessageItem[],
  replyDraft: string,
): string {
  const reply = replyDraft.trim() || (getLastOutgoingText(thread) ?? '');
  return [
    message.text ?? `[${FA_MESSAGES.mediaLabels[message.mediaType]}]`,
    reply ? `\nپاسخ: ${reply}` : '',
  ].join('\n');
}
