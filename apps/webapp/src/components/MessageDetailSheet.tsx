import { detectMusicLink, FA_MESSAGES, MESSAGE_TAGS, QUICK_REACTIONS } from '@sayeh/shared';
import { Button, Sheet } from 'glisse';
import {
  Ban,
  Check,
  Clock,
  ExternalLink,
  Flag,
  ImagePlus,
  Mic,
  Music,
  Pin,
  Send,
  Share2,
  Star,
  Trash2,
  Zap,
} from 'lucide-react';
import { apiClient } from '../api/client';
import { formatAnonymousAlias } from '@sayeh/shared';
import type { MessageItem, QuickReplyItem, ThreadMessageItem } from '../types';
import { formatPersianDate, GlassCard, InlineError } from './UiPrimitives';

export interface MessageDetailSheetProps {
  selected: MessageItem | null;
  setSelected: (m: MessageItem | null) => void;
  setItems: (updater: (prev: MessageItem[]) => MessageItem[]) => void;
  error?: string | null;
  feedback?: string | null;
  senderTitle: (m: MessageItem) => string;
  anonymizeVoice: boolean;
  thread: ThreadMessageItem[];
  quickReplies: QuickReplyItem[];
  noteDraft: string;
  setNoteDraft: (v: string) => void;
  replyText: string;
  setReplyText: (v: string) => void;
  busyAction: boolean;
  setFeedback: (v: string) => void;
  setConfirmDeleteOpen: (v: boolean) => void;
  onSaveNote: (aliasId: string, note: string | null) => Promise<void>;
  onReact: (emoji: string) => Promise<void>;
  onSetTag: (tag: string) => Promise<void>;
  onReply: (override?: string) => Promise<void>;
  onPublishChannel: () => Promise<void>;
  onScheduleChannel: () => Promise<void>;
  onApproveRequest: (id: string) => Promise<void>;
  onToggleStar: () => Promise<void>;
  onTogglePin: () => Promise<void>;
  onOpenStory: () => void;
  onBlock: () => Promise<void>;
  onReport: () => Promise<void>;
}

export function MessageDetailSheet(p: MessageDetailSheetProps) {
  const {
    selected,
    setSelected,
    setItems,
    error,
    feedback,
    senderTitle,
    anonymizeVoice,
    thread,
    quickReplies,
    noteDraft,
    setNoteDraft,
    replyText,
    setReplyText,
    busyAction,
    setFeedback,
    setConfirmDeleteOpen,
  } = p;
  const handleReact = p.onReact;
  const handleSetTag = p.onSetTag;
  const handleReply = p.onReply;
  const handlePublishChannel = p.onPublishChannel;
  const handleScheduleChannel = p.onScheduleChannel;
  const handleApproveRequest = p.onApproveRequest;
  const handleToggleStar = p.onToggleStar;
  const handleTogglePin = p.onTogglePin;
  const handleBlock = p.onBlock;
  const handleReport = p.onReport;
  const setStoryOpen = (v: boolean) => {
    if (v) p.onOpenStory();
  };
  const musicLink = selected ? detectMusicLink(selected.text) : null;

  return (
    <Sheet
      open={selected !== null}
      onOpenChange={(open) => {
        if (!open) setSelected(null);
      }}
      title={selected ? senderTitle(selected) : 'جزئیات پیام'}
      closeButton
      handle
    >
      {selected ? (
        <div className="sheet-stack">
          {error ? <InlineError message={error} /> : null}
          {feedback ? (
            <div className="inline-success" role="status">
              {feedback}
            </div>
          ) : null}
          <div className="sheet-msg-box">
            <span className="text-secondary" style={{ fontSize: 11.5 }}>
              {formatPersianDate(selected.createdAt)} •{' '}
              {FA_MESSAGES.mediaLabels[selected.mediaType]}
            </span>

            {selected.identityMode === 'REVEALED' &&
            (selected.revealedUsername || selected.revealedTelegramId) ? (
              <GlassCard className="row-between">
                <div className="stack" style={{ gap: 2 }}>
                  <strong style={{ fontSize: 12 }}>
                    {selected.revealedName ?? 'کاربر تاییدشده'}
                  </strong>
                  <div className="row" style={{ gap: 8, fontSize: 11 }}>
                    {selected.revealedUsername ? (
                      <a
                        href={`https://t.me/${selected.revealedUsername}`}
                        target="_blank"
                        rel="noreferrer"
                        className="handle-ltr text-accent"
                        style={{ textDecoration: 'none' }}
                      >
                        @{selected.revealedUsername}
                      </a>
                    ) : null}
                    {selected.revealedTelegramId ? (
                      <span className="mono-code">ID: {selected.revealedTelegramId}</span>
                    ) : null}
                  </div>
                </div>
                {selected.revealedTelegramId ? (
                  <Button
                    size="sm"
                    variant="glass"
                    onClick={() => {
                      const contact = selected.revealedUsername
                        ? `@${selected.revealedUsername}`
                        : (selected.revealedTelegramId ?? '');
                      void navigator.clipboard.writeText(contact).catch(() => undefined);
                      setFeedback('مشخصات تماس کپی شد!');
                    }}
                  >
                    کپی
                  </Button>
                ) : null}
              </GlassCard>
            ) : null}

            {selected.mediaUrl && selected.mediaType === 'PHOTO' ? (
              <img src={selected.mediaUrl} alt="تصویر پیام" className="media-preview-img" />
            ) : null}

            {musicLink ? (
              <GlassCard className="row-between">
                <div className="row" style={{ gap: 8, minWidth: 0, flexWrap: 'nowrap', flex: 1 }}>
                  <Music size={17} className="text-accent" style={{ flexShrink: 0 }} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <strong style={{ fontSize: 13 }}>پیشنهاد آهنگ • {musicLink.label}</strong>
                    <div
                      className="text-secondary mono-code"
                      style={{
                        fontSize: 11,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {musicLink.url}
                    </div>
                  </div>
                </div>
                <a
                  href={musicLink.url}
                  target="_blank"
                  rel="noreferrer"
                  className="preset-chip theme-swatch--active row"
                  style={{ gap: 4, textDecoration: 'none', flexShrink: 0 }}
                >
                  <ExternalLink size={12} />
                  <span>باز کردن</span>
                </a>
              </GlassCard>
            ) : null}

            {selected.mediaUrl &&
            (selected.mediaType === 'VOICE' || selected.mediaType === 'AUDIO') ? (
              <div className="stack">
                <audio
                  controls
                  src={selected.mediaUrl}
                  className="media-preview-audio"
                  onPlay={(e) => {
                    const shouldShift = anonymizeVoice && selected.mediaType === 'VOICE';
                    if (!shouldShift) {
                      e.currentTarget.preservesPitch = true;
                      e.currentTarget.playbackRate = 1;
                      return;
                    }
                    e.currentTarget.preservesPitch = false;
                    e.currentTarget.playbackRate = 0.84;
                  }}
                />
                {anonymizeVoice && selected.mediaType === 'VOICE' ? (
                  <span className="voice-pitch-hint row" style={{ gap: 4 }}>
                    <Mic size={12} /> فیلتر تغییر تن صدا فقط روی پیام صوتی (ویس) فعال است.
                  </span>
                ) : null}
              </div>
            ) : null}

            {thread.length > 0 ? (
              <div className="thread-list">
                {thread.map((msg) => (
                  <div
                    key={msg.id}
                    className={`thread-bubble ${msg.direction === 'outgoing' ? 'thread-bubble--out' : 'thread-bubble--in'}`}
                  >
                    {msg.text ?? `[${FA_MESSAGES.mediaLabels[msg.mediaType]}]`}
                  </div>
                ))}
              </div>
            ) : (
              <p className="msg-body" style={{ fontSize: 15, margin: 0 }}>
                {selected.text ?? `[${FA_MESSAGES.mediaLabels[selected.mediaType]}]`}
              </p>
            )}
          </div>

          <div className="reaction-row" aria-label="واکنش سریع">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                disabled={busyAction}
                className={`reaction-pill ${selected.reaction === emoji ? 'reaction-pill--active' : ''}`}
                onClick={() => {
                  void handleReact(emoji);
                }}
              >
                {emoji}
              </button>
            ))}
          </div>

          <div className="inbox-folder-strip" aria-label="برچسب پیام">
            {MESSAGE_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`preset-chip filter-pill--compact ${selected.tag === tag ? 'theme-swatch--active' : ''}`}
                onClick={() => {
                  void handleSetTag(tag);
                }}
              >
                #{tag}
              </button>
            ))}
          </div>

          {selected.isApproved === false ? (
            <Button
              variant="filled"
              icon={<Check size={15} />}
              loading={busyAction}
              onClick={() => {
                void handleApproveRequest(selected.id);
              }}
            >
              تأیید و انتقال به صندوق
            </Button>
          ) : null}

          <div className="sheet-divider" />

          <div className="stack" style={{ gap: 8 }}>
            <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
              <input
                type="text"
                className="field-input"
                style={{ flex: 1, minWidth: 0, fontSize: 12, padding: '8px 11px' }}
                placeholder={`یادداشت خصوصی روی ${formatAnonymousAlias(selected.aliasNumber)}...`}
                value={noteDraft}
                onChange={(e) => {
                  setNoteDraft(e.target.value);
                }}
              />
              <Button
                size="sm"
                variant="glass"
                onClick={() => {
                  void apiClient
                    .saveAliasNote(selected.aliasId, noteDraft.trim() || null)
                    .then(() => {
                      setItems((prev) =>
                        prev.map((m) =>
                          m.aliasId === selected.aliasId
                            ? { ...m, aliasNote: noteDraft.trim() || null }
                            : m,
                        ),
                      );
                      setFeedback('یادداشت خصوصی ذخیره شد.');
                    });
                }}
              >
                ذخیره
              </Button>
            </div>

            {quickReplies.length > 0 ? (
              <div className="inbox-folder-strip" aria-label="پاسخ‌های سریع">
                {quickReplies.map((qr) => (
                  <button
                    key={qr.id}
                    type="button"
                    disabled={busyAction}
                    className="preset-chip filter-pill--compact row"
                    style={{ gap: 4 }}
                    onClick={() => {
                      void handleReply(qr.text);
                    }}
                  >
                    <Zap size={11} className="text-accent" />
                    <span>{qr.text}</span>
                  </button>
                ))}
              </div>
            ) : null}

            <textarea
              className="field-textarea"
              style={{ minHeight: 78 }}
              placeholder="پاسخ خود را بنویس..."
              value={replyText}
              onChange={(e) => {
                setReplyText(e.target.value);
              }}
            />

            <Button
              variant="filled"
              icon={<Send size={15} />}
              loading={busyAction}
              disabled={!replyText.trim()}
              onClick={() => {
                void handleReply();
              }}
            >
              ارسال پاسخ
            </Button>
          </div>

          <div className="sheet-divider" />

          <div className="sheet-channel-row" aria-label="انتشار در کانال">
            <button
              type="button"
              className="sheet-channel-card sheet-channel-card--publish"
              disabled={busyAction}
              onClick={() => {
                void handlePublishChannel();
              }}
            >
              <span className="sheet-channel-icon sheet-channel-icon--publish" aria-hidden="true">
                <Share2 size={15} />
              </span>
              <span className="sheet-channel-meta">
                <strong className="sheet-channel-title">انتشار در کانال</strong>
                <span className="sheet-channel-sub">ارسال فوری</span>
              </span>
            </button>
            <button
              type="button"
              className="sheet-channel-card sheet-channel-card--schedule"
              disabled={busyAction}
              onClick={() => {
                void handleScheduleChannel();
              }}
            >
              <span className="sheet-channel-icon sheet-channel-icon--schedule" aria-hidden="true">
                <Clock size={15} />
              </span>
              <span className="sheet-channel-meta">
                <strong className="sheet-channel-title">صف ساعتی</strong>
                <span className="sheet-channel-sub">زمان‌بندی</span>
              </span>
            </button>
          </div>

          <div className="sheet-actions-grid" aria-label="ابزارهای پیام">
            <button
              type="button"
              className={`sheet-action-tile ${selected.isPinned ? 'sheet-action-tile--active' : ''}`}
              disabled={busyAction}
              onClick={() => {
                void handleTogglePin();
              }}
            >
              <Pin size={15} />
              <span>{selected.isPinned ? 'لغو پین' : 'پین'}</span>
            </button>
            <button
              type="button"
              className={`sheet-action-tile ${selected.isStarred ? 'sheet-action-tile--active' : ''}`}
              disabled={busyAction}
              onClick={() => {
                void handleToggleStar();
              }}
            >
              <Star size={15} fill={selected.isStarred ? 'currentColor' : 'none'} />
              <span>{selected.isStarred ? 'برداشتن نشان' : 'ستاره'}</span>
            </button>
            <button
              type="button"
              className="sheet-action-tile"
              onClick={() => {
                setStoryOpen(true);
              }}
            >
              <ImagePlus size={15} />
              <span>کارت تصویر</span>
            </button>
            <button
              type="button"
              className={`sheet-action-tile ${selected.isBlocked ? 'sheet-action-tile--active' : ''}`}
              disabled={busyAction}
              onClick={() => {
                void handleBlock();
              }}
            >
              <Ban size={15} />
              <span>{selected.isBlocked ? 'رفع بلاک' : 'بلاک'}</span>
            </button>
            <button
              type="button"
              className="sheet-action-tile"
              disabled={busyAction}
              onClick={() => {
                void handleReport();
              }}
            >
              <Flag size={15} />
              <span>گزارش</span>
            </button>
            <button
              type="button"
              className="sheet-action-tile sheet-action-tile--danger"
              disabled={busyAction}
              onClick={() => {
                setConfirmDeleteOpen(true);
              }}
            >
              <Trash2 size={15} />
              <span>حذف پیام</span>
            </button>
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}
