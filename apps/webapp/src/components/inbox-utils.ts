import { formatAnonymousAlias } from '@sayeh/shared';
import type { HistoryFilter, MessageItem } from '../types';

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
