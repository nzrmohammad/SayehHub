import { detectMusicLink, FA_MESSAGES, MESSAGE_TAGS, toPersianDigits } from '@sayeh/shared';
import { Button, SearchField, Sheet } from 'glisse';
import {
  BookOpen,
  Copy,
  Download,
  Flame,
  Music,
  Pin,
  SlidersHorizontal,
  Star,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type {
  AdvancedUserStats,
  HistoryFilter,
  MessageItem,
  WeeklyDigest,
  WeeklyPoint,
} from '../types';
import { SparkBarChart } from './SparkBarChart';
import { SwipeMessageCard } from './SwipeMessageCard';
import {
  EmptyState,
  formatPersianDateParts,
  GlassCard,
  InlineError,
  InlineSuccess,
  LoadingState,
  SectionHeader,
  StatTile,
} from './UiPrimitives';

export interface InboxFeedViewProps {
  mode?: 'dashboard' | 'messages';
  onOpenAllMessages?: () => void;
  strings: {
    totalMessages: string;
    unreadMessages: string;
    searchPlaceholder: string;
    receivedTitle: string;
  };
  total: number;
  unread: number;
  advStats: AdvancedUserStats | null;
  digest: WeeklyDigest | null;
  weekly: WeeklyPoint[];
  search: string;
  setSearch: (v: string) => void;
  filter: HistoryFilter;
  setFilter: (v: HistoryFilter) => void;
  activeTag: string | null;
  setActiveTag: (v: string | null) => void;
  loading: boolean;
  items: MessageItem[];
  error: string | null;
  feedback: string | null;
  nextCursor: string | undefined;
  busyAction: boolean;
  setConfirmClearReadOpen: (v: boolean) => void;
  senderTitle: (m: MessageItem) => string;
  onExportHtml: () => Promise<void>;
  onExportJson: () => Promise<void>;
  onLoadMore: () => Promise<void>;
  onOpen: (m: MessageItem) => Promise<void>;
  onSwipeStar: (m: MessageItem) => void;
  onSwipeDelete: (m: MessageItem) => void;
  onApproveRequest: (id: string) => Promise<void>;
  onResetFilters: () => void;
  onCopyPlaylist?: (text: string, count: number) => void;
  SMART_FOLDERS: { id: HistoryFilter; label: string }[];
}

export function InboxFeedView(p: InboxFeedViewProps) {
  const {
    mode = 'dashboard',
    onOpenAllMessages,
    strings,
    total,
    unread,
    advStats,
    digest,
    weekly,
    search,
    setSearch,
    filter,
    setFilter,
    activeTag,
    setActiveTag,
    loading,
    items,
    error,
    feedback,
    nextCursor,
    busyAction,
    setConfirmClearReadOpen,
    senderTitle,
    SMART_FOLDERS,
  } = p;
  const [loadingMore, setLoadingMore] = useState(false);
  const [tagSheetOpen, setTagSheetOpen] = useState(false);
  const handleExportHtml = p.onExportHtml;
  const handleExportJson = p.onExportJson;
  const handleOpen = p.onOpen;
  const handleSwipeStar = p.onSwipeStar;
  const handleSwipeDelete = p.onSwipeDelete;
  const musicItems = items.filter((m) => m.mediaType === 'AUDIO' || detectMusicLink(m.text));
  const handleCopyPlaylist = () => {
    const lines = musicItems.map((m, idx) => {
      const hit = detectMusicLink(m.text);
      const label = m.text?.trim() ?? hit?.url ?? FA_MESSAGES.mediaLabels[m.mediaType];
      return `${String(idx + 1)}. ${label}`;
    });
    const text = lines.join('\n');
    void navigator.clipboard.writeText(text).catch(() => undefined);
    p.onCopyPlaylist?.(text, musicItems.length);
  };
  const fetchPage = async (_opts: {
    filter: HistoryFilter;
    cursor?: string;
    q?: string;
    tag?: string | null;
    append?: boolean;
  }) => {
    await p.onLoadMore();
  };

  const isDashboard = mode === 'dashboard';
  const visibleItems = isDashboard ? items.slice(0, 3) : items;

  return (
    <>
      {isDashboard ? (
        <>
          <div className="stats-grid">
            <StatTile label={strings.totalMessages} value={total} />
            <StatTile label={strings.unreadMessages} value={unread} accent />
          </div>

          {advStats ? (
            <GlassCard className="adv-stats-strip">
              <div>
                <span className="adv-stats__val">
                  {advStats.peakHour !== null ? `${toPersianDigits(advStats.peakHour)}:۰۰` : '—'}
                </span>
                <span className="adv-stats__lbl">شلوغ‌ترین ساعت</span>
              </div>
              <div>
                <span className="adv-stats__val text-accent">
                  {toPersianDigits(advStats.replyRatePercent)}٪
                </span>
                <span className="adv-stats__lbl">نرخ پاسخگویی</span>
              </div>
              <div>
                <span className="adv-stats__val">{toPersianDigits(advStats.topLinkClicks)}</span>
                <span className="adv-stats__lbl">{advStats.topLinkLabel ?? 'بهترین لینک'}</span>
              </div>
            </GlassCard>
          ) : null}

          {weekly.length > 0 ? (
            <div className="stack">
              <div className="row-between" style={{ padding: '0 2px' }}>
                <span className="text-secondary" style={{ fontSize: 12 }}>
                  روند فعالیت روزانه
                </span>
                <span className="tip-badge">
                  <Flame size={11} /> استریک:{' '}
                  {toPersianDigits(weekly.filter((p) => p.count > 0).length)} روز از ۷ روز
                </span>
              </div>
              <SparkBarChart
                title="روند ۷ روز گذشته"
                data={weekly.map((p) => ({ label: p.date.slice(5), value: p.count }))}
                unit="پیام"
              />
            </div>
          ) : null}

          {digest ? (
            <GlassCard className="stack">
              <div className="row-between">
                <strong style={{ fontSize: 13 }}>خلاصه هفته تو</strong>
                {digest.totalTipStars > 0 ? (
                  <span className="tip-badge">
                    <Star size={11} fill="currentColor" /> {toPersianDigits(digest.totalTipStars)}
                  </span>
                ) : null}
              </div>
              <div className="digest-grid">
                <div>
                  <span className="adv-stats__val">{toPersianDigits(digest.weekMessages)}</span>
                  <span className="adv-stats__lbl">پیام این هفته</span>
                </div>
                <div>
                  <span className="adv-stats__val text-accent">
                    {digest.topTag ? `#${digest.topTag}` : '—'}
                  </span>
                  <span className="adv-stats__lbl">برچسب غالب</span>
                </div>
                <div>
                  <span className="adv-stats__val">{digest.topReaction ?? '—'}</span>
                  <span className="adv-stats__lbl">واکنش محبوب</span>
                </div>
              </div>
            </GlassCard>
          ) : null}

          <SectionHeader
            title="آخرین پیام‌ها"
            trailing={
              onOpenAllMessages ? (
                <Button size="sm" variant="glass" onClick={onOpenAllMessages}>
                  مشاهده همه
                </Button>
              ) : null
            }
          />
        </>
      ) : (
        <>
          <div className="inbox-toolbar">
            <div className="inbox-search-row">
              <div style={{ flex: 1, minWidth: 0 }}>
                <SearchField
                  value={search}
                  onValueChange={setSearch}
                  placeholder={strings.searchPlaceholder}
                  aria-label={strings.searchPlaceholder}
                />
              </div>
              <button
                type="button"
                className={`inbox-filter-btn ${activeTag !== null ? 'inbox-filter-btn--active' : ''}`}
                aria-label="فیلتر برچسب‌ها"
                title="فیلتر برچسب‌ها"
                onClick={() => {
                  setTagSheetOpen(true);
                }}
              >
                <SlidersHorizontal size={16} />
                {activeTag !== null ? (
                  <span className="inbox-filter-dot" aria-hidden="true" />
                ) : null}
              </button>
            </div>

            <div className="inbox-folder-strip" aria-label="پوشه‌های هوشمند">
              {SMART_FOLDERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`filter-pill filter-pill--compact ${filter === f.id ? 'filter-pill--active' : ''}`}
                  onClick={() => {
                    setFilter(f.id);
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {activeTag !== null ? (
              <div className="row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="preset-chip theme-swatch--active row"
                  style={{ gap: 4 }}
                  onClick={() => {
                    setActiveTag(null);
                  }}
                >
                  <span>#{activeTag}</span>
                  <X size={12} />
                </button>
              </div>
            ) : null}
          </div>

          <Sheet
            open={tagSheetOpen}
            onOpenChange={setTagSheetOpen}
            title="فیلتر برچسب پیام‌ها"
            closeButton
            handle
          >
            <div className="sheet-stack">
              <div className="chip-wrap">
                <button
                  type="button"
                  className={`preset-chip ${activeTag === null ? 'theme-swatch--active' : ''}`}
                  onClick={() => {
                    setActiveTag(null);
                    setTagSheetOpen(false);
                  }}
                >
                  همه برچسب‌ها
                </button>
                {MESSAGE_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className={`preset-chip ${activeTag === tag ? 'theme-swatch--active' : ''}`}
                    onClick={() => {
                      setActiveTag(activeTag === tag ? null : tag);
                      setTagSheetOpen(false);
                    }}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </div>
          </Sheet>

          <SectionHeader title="پیام‌های دریافتی" />
          <div className="inbox-action-grid">
            <Button
              size="sm"
              variant="glass"
              icon={<BookOpen size={14} />}
              onClick={() => {
                void handleExportHtml();
              }}
            >
              کتابچه
            </Button>
            <Button
              size="sm"
              variant="glass"
              icon={<Download size={14} />}
              onClick={() => {
                void handleExportJson();
              }}
            >
              JSON
            </Button>
            <Button
              size="sm"
              variant="glass"
              icon={<Trash2 size={14} />}
              loading={busyAction}
              onClick={() => {
                setConfirmClearReadOpen(true);
              }}
            >
              پاک‌سازی
            </Button>
          </div>

          {musicItems.length > 0 ? (
            <Button
              size="sm"
              variant="glass"
              icon={<Copy size={14} />}
              onClick={handleCopyPlaylist}
            >
              کپی لیست آهنگ‌ها ({toPersianDigits(musicItems.length)})
            </Button>
          ) : null}
        </>
      )}

      {error ? <InlineError message={error} /> : null}
      {feedback ? <InlineSuccess message={feedback} /> : null}

      {loading ? (
        <LoadingState />
      ) : visibleItems.length === 0 ? (
        <EmptyState title={FA_MESSAGES.historyEmpty(filter)} />
      ) : (
        <div className="stack">
          {!isDashboard ? (
            <span className="text-muted" style={{ fontSize: 11 }}>
              نکته: برای ستاره به راست و برای حذف به چپ بکش.
            </span>
          ) : null}
          {visibleItems.map((item) => {
            const musicHit = detectMusicLink(item.text);
            const isMusic = item.mediaType === 'AUDIO' || musicHit !== null;
            const dt = formatPersianDateParts(item.createdAt);
            return (
              <SwipeMessageCard
                key={item.id}
                highlighted={item.isHighlighted}
                onClick={() => {
                  void handleOpen(item);
                }}
                onSwipeRight={() => {
                  handleSwipeStar(item);
                }}
                onSwipeLeft={() => {
                  handleSwipeDelete(item);
                }}
              >
                <div className="msg-card-head">
                  <div className="msg-card-sender">
                    {item.isPinned ? <Pin size={13} className="text-accent" /> : null}
                    {!item.isRead ? <span className="unread-dot" aria-label="خوانده‌نشده" /> : null}
                    <strong>{senderTitle(item)}</strong>
                    {item.tipStars && item.tipStars > 0 ? (
                      <span className="tip-badge">
                        <Star size={11} fill="currentColor" /> {toPersianDigits(item.tipStars)}
                      </span>
                    ) : null}
                    {item.senderActivityLevel === 'bulk' ? (
                      <span
                        className="activity-badge activity-badge--bulk"
                        title="این فرستنده در ۲۴ ساعت اخیر به چند کاربر مختلف پیام داده است"
                      >
                        فرستنده پرکار
                      </span>
                    ) : item.senderActivityLevel === 'high' ? (
                      <span
                        className="activity-badge activity-badge--high"
                        title="فعالیت بالای ارسالی در ۲۴ ساعت اخیر"
                      >
                        فعال بالا
                      </span>
                    ) : null}
                    {item.isFlaggedSpam ? <span className="spam-badge">مشکوک</span> : null}
                    {item.clueTag ? (
                      <span className="tag-badge row" style={{ gap: 4 }}>
                        <UserCheck size={11} /> {item.clueTag}
                      </span>
                    ) : null}
                    {isMusic ? (
                      <span className="badge-accent row" style={{ gap: 4 }}>
                        <Music size={11} /> {musicHit ? musicHit.label : 'آهنگ'}
                      </span>
                    ) : null}
                    {item.identityMode === 'REVEALED' ? (
                      <span className="badge-accent">تأییدشده</span>
                    ) : null}
                    {item.isStarred ? <Star size={14} fill="currentColor" /> : null}
                    {item.reaction ? <span style={{ fontSize: 13 }}>{item.reaction}</span> : null}
                  </div>
                  <div className="msg-card-meta">
                    {item.tag ? <span className="tag-badge">#{item.tag}</span> : null}
                    <div className="msg-datetime">
                      <span>{dt.date}</span>
                      <span className="msg-datetime__time">{dt.time}</span>
                    </div>
                  </div>
                </div>
                <p className="msg-body">
                  {item.text ?? `[${FA_MESSAGES.mediaLabels[item.mediaType]}]`}
                </p>
              </SwipeMessageCard>
            );
          })}

          {!isDashboard && nextCursor ? (
            <Button
              variant="glass"
              loading={loadingMore}
              onClick={() => {
                setLoadingMore(true);
                void fetchPage({
                  filter,
                  ...(search.trim() ? { q: search.trim() } : {}),
                  ...(activeTag ? { tag: activeTag } : {}),
                  cursor: nextCursor,
                  append: true,
                }).finally(() => {
                  setLoadingMore(false);
                });
              }}
            >
              بارگذاری پیام‌های بیشتر
            </Button>
          ) : null}
        </div>
      )}
    </>
  );
}
