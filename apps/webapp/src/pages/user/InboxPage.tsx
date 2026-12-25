import {
  formatSenderTitle as senderTitle,
  SMART_FOLDERS,
  triggerDownload,
} from '../../components/inbox-utils';
import { InboxFeedView } from '../../components/InboxFeedView';
import { MessageDetailSheet } from '../../components/MessageDetailSheet';
import {
  type AppLanguage,
  FA_MESSAGES,
  formatAnonymousAlias,
  type HistoryFilter,
  UI_STRINGS,
} from '@sayeh/shared';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../api/client';
import { ConfirmDialog } from '../../components/ConfirmDialog';

const StoryCardModal = lazy(() =>
  import('../../components/StoryCardModal').then((m) => ({ default: m.StoryCardModal })),
);
import type {
  AdvancedUserStats,
  MessageItem,
  QuickReplyItem,
  ThreadMessageItem,
  WeeklyDigest,
  WeeklyPoint,
} from '../../types';

export function InboxPage({
  onCountsChange,
  channelUsername,
  anonymizeVoice,
  lang,
}: {
  onCountsChange: (total: number, unread: number) => void;
  channelUsername: string | null;
  anonymizeVoice: boolean;
  lang: AppLanguage;
}) {
  const strings = UI_STRINGS[lang];
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<MessageItem[]>([]);
  const [weekly, setWeekly] = useState<WeeklyPoint[]>([]);
  const [advStats, setAdvStats] = useState<AdvancedUserStats | null>(null);
  const [digest, setDigest] = useState<WeeklyDigest | null>(null);
  const [isProUser, setIsProUser] = useState(false);
  const [quickReplies, setQuickReplies] = useState<QuickReplyItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [total, setTotal] = useState(0);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [selected, setSelected] = useState<MessageItem | null>(null);
  const [thread, setThread] = useState<ThreadMessageItem[]>([]);
  const [replyText, setReplyText] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [confirmClearReadOpen, setConfirmClearReadOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');

  const fetchPage = useCallback(
    async (opts: {
      filter: HistoryFilter;
      q?: string;
      tag?: string | null;
      cursor?: string;
      append?: boolean;
    }) => {
      try {
        setError(null);
        const page = await apiClient.listMessages({
          filter: opts.filter,
          ...(opts.q ? { q: opts.q } : {}),
          ...(opts.tag ? { tag: opts.tag } : {}),
          ...(opts.cursor ? { cursor: opts.cursor } : {}),
        });
        setItems((prev) => (opts.append ? [...prev, ...page.items] : page.items));
        setNextCursor(page.nextCursor);
        setTotal(page.totalReceived);
        setUnread(page.unreadCount);
        onCountsChange(page.totalReceived, page.unreadCount);
      } catch {
        setError('خطا در دریافت پیام‌ها. لطفاً دوباره تلاش کن.');
      }
    },
    [onCountsChange],
  );

  useEffect(() => {
    void Promise.all([
      apiClient.getWeeklyStats(),
      apiClient.getAdvancedStats(),
      apiClient.getWeeklyDigest(),
      apiClient.listQuickReplies(),
      apiClient.getStarsStatus(),
    ])
      .then(([wRes, aRes, dRes, qRes, sRes]) => {
        setWeekly(wRes.points);
        setAdvStats(aRes);
        setDigest(dRes);
        setQuickReplies(qRes.items);
        setIsProUser(sRes.isPro);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      void fetchPage({
        filter,
        q: search.trim() || undefined,
        tag: activeTag,
      }).finally(() => {
        setLoading(false);
      });
    }, 220);
    return () => {
      clearTimeout(timer);
    };
  }, [filter, search, activeTag, fetchPage]);

  const handleOpen = async (item: MessageItem) => {
    setError(null);
    setFeedback(null);
    setReplyText('');
    setThread([]);
    setSelected(item);
    setNoteDraft(item.aliasNote ?? '');
    try {
      const [detailRes, threadRes] = await Promise.all([
        apiClient.openMessage(item.id),
        apiClient.getMessageThread(item.id),
      ]);
      setSelected(detailRes.message);
      setThread(threadRes.thread);
      setItems((prev) => prev.map((m) => (m.id === item.id ? detailRes.message : m)));
      if (!item.isRead) {
        const nextUnread = Math.max(0, unread - 1);
        setUnread(nextUnread);
        onCountsChange(total, nextUnread);
      }
    } catch {
      setError('باز کردن پیام ناموفق بود.');
    }
  };

  const handleToggleStar = async () => {
    if (!selected) return;
    setBusyAction(true);
    try {
      const res = await apiClient.toggleStar(selected.id);
      const updated = { ...selected, isStarred: res.isStarred };
      setSelected(updated);
      setItems((prev) => prev.map((m) => (m.id === selected.id ? updated : m)));
    } finally {
      setBusyAction(false);
    }
  };

  const handleTogglePin = async () => {
    if (!selected) return;
    setBusyAction(true);
    try {
      const res = await apiClient.togglePin(selected.id);
      const updated = { ...selected, isPinned: res.isPinned };
      setSelected(updated);
      setItems((prev) =>
        prev
          .map((m) => (m.id === selected.id ? updated : m))
          .sort((a, b) => Number(b.isPinned) - Number(a.isPinned)),
      );
      setFeedback(res.isPinned ? 'پیام در بالای صندوق پین شد.' : 'پین پیام برداشته شد.');
    } catch {
      setError('حداکثر می‌توانی ۳ پیام همزمان پین کنی.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSetTag = async (tag: string) => {
    if (!selected) return;
    const nextTag = selected.tag === tag ? null : tag;
    setBusyAction(true);
    try {
      const res = await apiClient.setTag(selected.id, nextTag);
      const updated = { ...selected, tag: res.tag };
      setSelected(updated);
      setItems((prev) => prev.map((m) => (m.id === selected.id ? updated : m)));
    } finally {
      setBusyAction(false);
    }
  };

  const handleReact = async (emoji: string) => {
    if (!selected) return;
    setBusyAction(true);
    try {
      const res = await apiClient.reactMessage(selected.id, emoji);
      const updated = { ...selected, reaction: res.reaction };
      setSelected(updated);
      setItems((prev) => prev.map((m) => (m.id === selected.id ? updated : m)));
      setFeedback(
        res.reaction
          ? `واکنش ${res.reaction} ثبت شد و به فرستنده اطلاع داده شد.`
          : 'واکنش برداشته شد.',
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handlePublishChannel = async () => {
    if (!selected) return;
    if (!channelUsername) {
      setError('ابتدا آیدی کانالت را در بخش تنظیمات ثبت کن.');
      return;
    }
    setBusyAction(true);
    try {
      const lastReply =
        [...thread].reverse().find((m) => m.direction === 'outgoing')?.text ?? undefined;
      const res = await apiClient.publishToChannel(selected.id, replyText.trim() || lastReply);
      setFeedback(`پیام با موفقیت در کانال @${res.channel} منتشر شد.`);
    } catch {
      setError('انتشار در کانال ناموفق بود؛ مطمئن شو بات ادمین کانال است.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleScheduleChannel = async () => {
    if (!selected) return;
    if (!channelUsername) {
      setError('ابتدا آیدی کانالت را در بخش تنظیمات ثبت کن.');
      return;
    }
    setBusyAction(true);
    try {
      const lastReply = [...thread].reverse().find((m) => m.direction === 'outgoing')?.text;
      const replyDraft = replyText.trim() || (lastReply ?? '');
      const bodyText = [
        selected.text ?? `[${FA_MESSAGES.mediaLabels[selected.mediaType]}]`,
        replyDraft ? `\nپاسخ: ${replyDraft}` : '',
      ].join('\n');
      await apiClient.enqueueScheduledPost({
        messageId: selected.id,
        text: bodyText,
      });
      setFeedback('پیام به صف زمان‌بندی‌شده کانال اضافه شد.');
    } catch {
      setError('افزودن به صف زمان‌بندی ناموفق بود.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleApproveRequest = async (id: string) => {
    setBusyAction(true);
    try {
      await apiClient.approveMessage(id);
      setItems((prev) => prev.filter((m) => m.id !== id));
      setSelected(null);
      setFeedback('درخواست تأیید شد و به صندوق اصلی منتقل گردید.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSwipeStar = (item: MessageItem) => {
    void apiClient.toggleStar(item.id).then((res) => {
      setItems((prev) =>
        prev.map((m) => (m.id === item.id ? { ...m, isStarred: res.isStarred } : m)),
      );
      setFeedback(res.isStarred ? 'پیام ستاره‌دار شد.' : 'نشان ستاره برداشته شد.');
    });
  };

  const handleSwipeDelete = (item: MessageItem) => {
    setSelected(item);
    setConfirmDeleteOpen(true);
  };

  const handleDelete = async () => {
    if (!selected) return;
    setBusyAction(true);
    try {
      await apiClient.deleteMessage(selected.id);
      setItems((prev) => prev.filter((m) => m.id !== selected.id));
      const nextTotal = Math.max(0, total - 1);
      setTotal(nextTotal);
      onCountsChange(nextTotal, unread);
      setConfirmDeleteOpen(false);
      setSelected(null);
      setFeedback(FA_MESSAGES.messageDeleted);
    } finally {
      setBusyAction(false);
    }
  };

  const handleBlock = async () => {
    if (!selected) return;
    setBusyAction(true);
    try {
      const res = await apiClient.toggleBlockAlias(selected.aliasId);
      setSelected({ ...selected, isBlocked: res.blocked });
      setFeedback(FA_MESSAGES.blockToggled(formatAnonymousAlias(res.aliasNumber), res.blocked));
    } finally {
      setBusyAction(false);
    }
  };

  const handleReport = async () => {
    if (!selected) return;
    setBusyAction(true);
    try {
      const res = await apiClient.reportMessage(selected.id);
      setFeedback(
        res.status === 'duplicate' ? FA_MESSAGES.reportDuplicate : FA_MESSAGES.reportSubmitted,
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleReply = async (overrideText?: string) => {
    const outgoing = (overrideText ?? replyText).trim();
    if (!selected || !outgoing) return;
    setBusyAction(true);
    try {
      await apiClient.replyMessage(selected.id, outgoing);
      setThread((prev) => [
        ...prev,
        {
          id: `local-${String(Date.now())}`,
          direction: 'outgoing',
          mediaType: 'TEXT',
          text: outgoing,
          createdAt: new Date().toISOString(),
        },
      ]);
      setReplyText('');
      setFeedback(FA_MESSAGES.replySent);
    } catch {
      setError('ارسال پاسخ ناموفق بود.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleExportJson = async () => {
    try {
      const data = await apiClient.exportMessages();
      triggerDownload(JSON.stringify(data, null, 2), 'sayeh-messages.json', 'application/json');
      setFeedback('فایل JSON تاریخچه دانلود شد.');
    } catch {
      setError('ساخت فایل خروجی ناموفق بود.');
    }
  };

  const handleExportHtml = async () => {
    try {
      const html = await apiClient.exportMessagesHtml();
      triggerDownload(html, 'sayeh-keepsake.html', 'text/html;charset=utf-8');
      setFeedback('کتابچه یادگاری HTML دانلود شد!');
    } catch {
      setError('ساخت کتابچه HTML ناموفق بود.');
    }
  };

  const handleDeleteAllRead = async () => {
    setBusyAction(true);
    try {
      const res = await apiClient.deleteAllRead();
      setConfirmClearReadOpen(false);
      setFeedback(FA_MESSAGES.deleteAllReadDone(res.deletedCount));
      await fetchPage({ filter, q: search.trim() || undefined, tag: activeTag });
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="stack">
      <InboxFeedView
        strings={strings}
        total={total}
        unread={unread}
        advStats={advStats}
        digest={digest}
        weekly={weekly}
        search={search}
        setSearch={setSearch}
        filter={filter}
        setFilter={setFilter}
        activeTag={activeTag}
        setActiveTag={setActiveTag}
        loading={loading}
        items={items}
        error={selected ? null : error}
        feedback={selected ? null : feedback}
        nextCursor={nextCursor}
        busyAction={busyAction}
        setConfirmClearReadOpen={setConfirmClearReadOpen}
        senderTitle={senderTitle}
        SMART_FOLDERS={SMART_FOLDERS}
        onExportHtml={handleExportHtml}
        onExportJson={handleExportJson}
        onLoadMore={() =>
          fetchPage({
            filter,
            ...(nextCursor ? { cursor: nextCursor } : {}),
            ...(search.trim() ? { q: search.trim() } : {}),
            ...(activeTag ? { tag: activeTag } : {}),
            append: true,
          })
        }
        onOpen={handleOpen}
        onSwipeStar={handleSwipeStar}
        onSwipeDelete={handleSwipeDelete}
        onApproveRequest={handleApproveRequest}
        onCopyPlaylist={(_text, count) => {
          setFeedback(`لیست ${String(count)} آهنگ کپی شد!`);
        }}
        onResetFilters={() => {
          setFilter('all');
          setActiveTag(null);
          setSearch('');
        }}
      />
      <MessageDetailSheet
        selected={selected}
        setSelected={(m) => {
          setSelected(m);
          if (!m) {
            setError(null);
            setFeedback(null);
          }
        }}
        error={error}
        feedback={feedback}
        setItems={setItems}
        senderTitle={senderTitle}
        anonymizeVoice={anonymizeVoice}
        thread={thread}
        quickReplies={quickReplies}
        noteDraft={noteDraft}
        setNoteDraft={setNoteDraft}
        replyText={replyText}
        setReplyText={setReplyText}
        busyAction={busyAction}
        setFeedback={setFeedback}
        setConfirmDeleteOpen={setConfirmDeleteOpen}
        onSaveNote={async (aliasId, note) => {
          await apiClient.saveAliasNote(aliasId, note);
          setItems((prev) =>
            prev.map((m) => (m.aliasId === aliasId ? { ...m, aliasNote: note } : m)),
          );
          setSelected((prev) => (prev?.aliasId === aliasId ? { ...prev, aliasNote: note } : prev));
        }}
        onReact={handleReact}
        onSetTag={handleSetTag}
        onReply={handleReply}
        onPublishChannel={handlePublishChannel}
        onScheduleChannel={handleScheduleChannel}
        onApproveRequest={handleApproveRequest}
        onToggleStar={handleToggleStar}
        onTogglePin={handleTogglePin}
        onOpenStory={() => {
          setStoryOpen(true);
        }}
        onBlock={handleBlock}
        onReport={handleReport}
      />

      {selected && storyOpen ? (
        <Suspense fallback={null}>
          <StoryCardModal
            open={storyOpen}
            onOpenChange={setStoryOpen}
            isPro={isProUser}
            messageText={selected.text ?? `[${FA_MESSAGES.mediaLabels[selected.mediaType]}]`}
            replyText={
              [...thread].reverse().find((m) => m.direction === 'outgoing')?.text ?? undefined
            }
          />
        </Suspense>
      ) : null}

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="حذف پیام"
        description="آیا از حذف این پیام از تاریخچه‌ات مطمئن هستی؟"
        confirmLabel="بله، حذف شود"
        loading={busyAction}
        onConfirm={() => {
          void handleDelete();
        }}
      />

      <ConfirmDialog
        open={confirmClearReadOpen}
        onOpenChange={setConfirmClearReadOpen}
        title="پاک‌سازی پیام‌های خوانده‌شده"
        description="همه پیام‌هایی که قبلاً خوانده‌ای از تاریخچه پاک می‌شوند."
        confirmLabel="پاک‌سازی همه"
        loading={busyAction}
        onConfirm={() => {
          void handleDeleteAllRead();
        }}
      />
    </div>
  );
}
