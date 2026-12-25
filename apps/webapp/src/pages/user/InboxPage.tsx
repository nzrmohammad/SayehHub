import {
  buildScheduledPostText,
  downloadInboxHtml,
  downloadInboxJson,
  formatSenderTitle as senderTitle,
  getLastOutgoingText,
  loadInboxMeta,
  SMART_FOLDERS,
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
import { InboxConfirmDialogs, type InboxConfirmKind } from '../../components/InboxConfirmDialogs';
import type { ToastNotice } from '../../components/UiPrimitives';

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
  mode = 'dashboard',
  onOpenAllMessages,
  onCountsChange,
  channelUsername,
  anonymizeVoice,
  lang,
}: {
  mode?: 'dashboard' | 'messages';
  onOpenAllMessages?: () => void;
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
  const [sheetNotice, setSheetNotice] = useState<ToastNotice | null>(null);

  const notifyError = useCallback((text: string) => {
    setFeedback(null);
    setError(text);
    setSheetNotice({ id: Date.now(), tone: 'error', text });
  }, []);

  const notifySuccess = useCallback((text: string) => {
    setError(null);
    setFeedback(text);
    setSheetNotice({ id: Date.now(), tone: 'success', text });
  }, []);

  const [selected, setSelected] = useState<MessageItem | null>(null);
  const [thread, setThread] = useState<ThreadMessageItem[]>([]);
  const [replyText, setReplyText] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [confirmKind, setConfirmKind] = useState<InboxConfirmKind>(null);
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
    void loadInboxMeta()
      .then((m) => {
        setWeekly(m.weekly);
        setAdvStats(m.advStats);
        setDigest(m.digest);
        setQuickReplies(m.quickReplies);
        setIsProUser(m.isProUser);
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
    setSheetNotice(null);
    setReplyText('');
    setThread([]);
    setSelected(item);
    setNoteDraft(item.aliasNote ?? '');
    // Defer network fetch by 1 frame so the Sheet opens immediately on mobile WebViews.
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        resolve();
      });
    });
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

  const patchSelected = (patch: Partial<MessageItem>, sortByPin = false) => {
    if (!selected) return;
    const updated = { ...selected, ...patch };
    setSelected(updated);
    setItems((prev) => {
      const next = prev.map((m) => (m.id === selected.id ? updated : m));
      return sortByPin ? next.sort((a, b) => Number(b.isPinned) - Number(a.isPinned)) : next;
    });
  };

  const handleToggleStar = async () => {
    if (!selected) return;
    setBusyAction(true);
    try {
      const res = await apiClient.toggleStar(selected.id);
      patchSelected({ isStarred: res.isStarred });
    } finally {
      setBusyAction(false);
    }
  };

  const handleTogglePin = async () => {
    if (!selected) return;
    setBusyAction(true);
    try {
      const res = await apiClient.togglePin(selected.id);
      patchSelected({ isPinned: res.isPinned }, true);
      notifySuccess(res.isPinned ? 'پیام در بالای صندوق پین شد.' : 'پین پیام برداشته شد.');
    } catch {
      notifyError('حداکثر می‌توانی ۳ پیام همزمان پین کنی.');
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
      patchSelected({ tag: res.tag });
    } finally {
      setBusyAction(false);
    }
  };

  const handleReact = async (emoji: string) => {
    if (!selected) return;
    setBusyAction(true);
    try {
      const res = await apiClient.reactMessage(selected.id, emoji);
      patchSelected({ reaction: res.reaction });
      notifySuccess(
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
      notifyError('ابتدا آیدی کانالت را در بخش تنظیمات ثبت کن.');
      return;
    }
    setBusyAction(true);
    try {
      const res = await apiClient.publishToChannel(
        selected.id,
        replyText.trim() || getLastOutgoingText(thread),
      );
      notifySuccess(`پیام با موفقیت در کانال @${res.channel} منتشر شد.`);
    } catch {
      notifyError('انتشار در کانال ناموفق بود؛ مطمئن شو بات ادمین کانال است.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleScheduleChannel = async () => {
    if (!selected) return;
    if (!channelUsername) {
      notifyError('ابتدا آیدی کانالت را در بخش تنظیمات ثبت کن.');
      return;
    }
    setBusyAction(true);
    try {
      await apiClient.enqueueScheduledPost({
        messageId: selected.id,
        text: buildScheduledPostText(selected, thread, replyText),
      });
      notifySuccess('پیام به صف زمان‌بندی‌شده کانال اضافه شد.');
    } catch {
      notifyError('افزودن به صف زمان‌بندی ناموفق بود.');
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
    setConfirmKind('delete');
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
      setConfirmKind(null);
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
      setConfirmKind(null);
      notifySuccess(FA_MESSAGES.blockToggled(formatAnonymousAlias(res.aliasNumber), res.blocked));
    } catch {
      notifyError('تغییر وضعیت بلاک ناموفق بود.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleReport = async () => {
    if (!selected) return;
    setBusyAction(true);
    try {
      const res = await apiClient.reportMessage(selected.id);
      setConfirmKind(null);
      notifySuccess(
        res.status === 'duplicate' ? FA_MESSAGES.reportDuplicate : FA_MESSAGES.reportSubmitted,
      );
    } catch {
      notifyError('ثبت گزارش ناموفق بود.');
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
      notifySuccess(FA_MESSAGES.replySent);
    } catch {
      notifyError('ارسال پاسخ ناموفق بود.');
    } finally {
      setBusyAction(false);
    }
  };

  const runExport = async (fn: () => Promise<void>, okMessage: string) => {
    try {
      await fn();
      setFeedback(okMessage);
    } catch {
      setError('ساخت فایل خروجی ناموفق بود.');
    }
  };
  const handleExportJson = () => runExport(downloadInboxJson, 'فایل JSON تاریخچه دانلود شد.');
  const handleExportHtml = () => runExport(downloadInboxHtml, 'کتابچه یادگاری HTML دانلود شد!');

  const handleDeleteAllRead = async () => {
    setBusyAction(true);
    try {
      const res = await apiClient.deleteAllRead();
      setConfirmKind(null);
      setFeedback(FA_MESSAGES.deleteAllReadDone(res.deletedCount));
      await fetchPage({ filter, q: search.trim() || undefined, tag: activeTag });
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="stack">
      <InboxFeedView
        mode={mode}
        onOpenAllMessages={onOpenAllMessages}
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
        setConfirmClearReadOpen={(open) => {
          setConfirmKind(open ? 'clearRead' : null);
        }}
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
            setSheetNotice(null);
          }
        }}
        notice={sheetNotice}
        onDismissNotice={() => {
          setSheetNotice(null);
        }}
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
        setFeedback={notifySuccess}
        setConfirmDeleteOpen={(open) => {
          setConfirmKind(open ? 'delete' : null);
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
        onBlock={() => {
          setConfirmKind('block');
          return Promise.resolve();
        }}
        onReport={() => {
          setConfirmKind('report');
          return Promise.resolve();
        }}
      />

      {selected && storyOpen ? (
        <Suspense fallback={null}>
          <StoryCardModal
            open={storyOpen}
            onOpenChange={setStoryOpen}
            isPro={isProUser}
            messageText={selected.text ?? `[${FA_MESSAGES.mediaLabels[selected.mediaType]}]`}
            replyText={getLastOutgoingText(thread)}
          />
        </Suspense>
      ) : null}

      <InboxConfirmDialogs
        active={confirmKind}
        onClose={() => {
          setConfirmKind(null);
        }}
        isSelectedBlocked={Boolean(selected?.isBlocked)}
        busyAction={busyAction}
        onDelete={handleDelete}
        onBlock={handleBlock}
        onReport={handleReport}
        onDeleteAllRead={handleDeleteAllRead}
      />
    </div>
  );
}
