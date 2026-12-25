import { FA_MESSAGES, ICEBREAKER_CHALLENGES, LIMITS, toPersianDigits } from '@sayeh/shared';
import { Button, Input, SegmentedControl, Sheet, Switch } from 'glisse';
import { BarChart3, Ban, Clock, Copy, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { apiClient, ApiError } from '../../api/client';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { LinkReportSheet } from '../../components/LinkReportSheet';
import {
  EmptyState,
  formatPersianDate,
  GlassCard,
  InlineError,
  InlineSuccess,
  LoadingState,
  SectionHeader,
} from '../../components/UiPrimitives';
import type { ShareLinkItem } from '../../types';

const PollsPage = lazy(() => import('./PollsPage').then((m) => ({ default: m.PollsPage })));

export function LinksPage() {
  const [section, setSection] = useState<'links' | 'polls'>('links');
  const [links, setLinks] = useState<ShareLinkItem[]>([]);
  const [botUsername, setBotUsername] = useState<string>(LIMITS.DEFAULT_BOT_USERNAME);
  const [maxLinks, setMaxLinks] = useState(5);
  const [loading, setLoading] = useState(true);
  const [newLabel, setNewLabel] = useState('');
  const [aliasDrafts, setAliasDrafts] = useState<Record<string, string>>({});
  const [promptDrafts, setPromptDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editLinkId, setEditLinkId] = useState<string | null>(null);
  const [reportLinkId, setReportLinkId] = useState<string | null>(null);

  const editLink = links.find((l) => l.id === editLinkId) ?? null;
  const reportLink = links.find((l) => l.id === reportLinkId) ?? null;

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await apiClient.listLinks();
      setLinks(res.links);
      setBotUsername(res.botUsername);
      setMaxLinks(res.maxLinks);
    } catch {
      setError('خطا در دریافت لیست لینک‌ها.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async () => {
    if (!newLabel.trim()) return;
    setError(null);
    setFeedback(null);
    try {
      await apiClient.createLink(newLabel.trim());
      setNewLabel('');
      setCreateOpen(false);
      setFeedback(FA_MESSAGES.linkCreated);
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'LIMIT_REACHED'
          ? FA_MESSAGES.linkLimitReached
          : FA_MESSAGES.linkLabelInvalid,
      );
    }
  };

  const handleCopy = async (code: string) => {
    const url = `https://t.me/${botUsername}?start=${code}`;
    await navigator.clipboard.writeText(url).catch(() => undefined);
    setFeedback('لینک کپی شد!');
  };

  const handleSaveAlias = async (link: ShareLinkItem) => {
    const value = aliasDrafts[link.id]?.trim();
    if (!value) return;
    setError(null);
    try {
      await apiClient.patchLink(link.id, { alias: value });
      setFeedback(FA_MESSAGES.aliasUpdated);
      setAliasDrafts((prev) => ({ ...prev, [link.id]: '' }));
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'TAKEN'
          ? FA_MESSAGES.aliasTaken
          : 'نام لینک نامعتبر است (۳ تا ۳۲ کاراکتر انگلیسی، عدد، - یا _).',
      );
    }
  };

  const handleSavePrompt = async (linkId: string, prompt: string) => {
    const value = prompt.trim();
    if (!value) return;
    setError(null);
    try {
      await apiClient.patchLink(linkId, { prompt: value });
      setFeedback(FA_MESSAGES.promptUpdated);
      setPromptDrafts((prev) => ({ ...prev, [linkId]: '' }));
      await load();
    } catch {
      setError('ذخیره متن بالای لینک ناموفق بود.');
    }
  };

  if (loading) return <LoadingState />;

  return (
    <div className="stack">
      <div dir="ltr" className="segmented-wrap">
        <SegmentedControl
          value={section}
          onValueChange={(v) => {
            setSection(v as 'links' | 'polls');
          }}
          items={[
            { value: 'polls', label: 'نظرسنجی‌ها' },
            { value: 'links', label: 'لینک‌های من' },
          ]}
        />
      </div>

      {section === 'polls' ? (
        <Suspense fallback={<LoadingState />}>
          <PollsPage />
        </Suspense>
      ) : (
        <>
          <SectionHeader
            title={`لینک‌های اختصاصی (${toPersianDigits(links.length)}/${toPersianDigits(maxLinks)})`}
            trailing={
              links.length < maxLinks ? (
                <Button
                  size="sm"
                  variant="filled"
                  icon={<Plus size={14} />}
                  onClick={() => {
                    setCreateOpen(true);
                  }}
                >
                  لینک جدید
                </Button>
              ) : null
            }
          />

          {!createOpen && !editLink && !reportLink && error ? (
            <InlineError message={error} />
          ) : null}
          {!createOpen && !editLink && !reportLink && feedback ? (
            <InlineSuccess message={feedback} />
          ) : null}

          {links.length === 0 ? (
            <EmptyState
              title="هنوز لینکی ساخته نشده است."
              subtitle="روی «لینک جدید» بزن تا اولین لینک اختصاصی خودت را بسازی."
            />
          ) : (
            links.map((link) => {
              const url = `https://t.me/${botUsername}?start=${link.code}`;
              return (
                <GlassCard key={link.id} className="stack">
                  <div className="row-between">
                    <div>
                      <strong>{link.label ?? link.code}</strong>
                      <div className="text-secondary" style={{ fontSize: 12 }}>
                        کلیک: {toPersianDigits(link.clickCount)} • پیام:{' '}
                        {toPersianDigits(link.messageCount)}
                        {link.maxMessages !== null ? ` / ${toPersianDigits(link.maxMessages)}` : ''}
                      </div>
                      {link.expiresAt ? (
                        <span className="expiry-badge" style={{ marginTop: 4 }}>
                          {new Date(link.expiresAt).getTime() <= Date.now() ? (
                            <>
                              <Ban size={11} /> منقضی شده
                            </>
                          ) : (
                            <>
                              <Clock size={11} /> تا {formatPersianDate(link.expiresAt)}
                            </>
                          )}
                        </span>
                      ) : null}
                    </div>
                    <Switch
                      checked={link.isActive}
                      aria-label="وضعیت لینک"
                      onCheckedChange={() => {
                        void apiClient.patchLink(link.id, { toggleActive: true }).then(load);
                      }}
                    />
                  </div>

                  <div className="link-copy-row">
                    <button
                      type="button"
                      className="link-copy-btn"
                      aria-label="کپی لینک"
                      title="کپی لینک"
                      onClick={() => {
                        void handleCopy(link.code);
                      }}
                    >
                      <Copy size={15} />
                    </button>
                    <span className="mono-code link-copy-url">{url}</span>
                  </div>

                  <div className="row-between">
                    <div className="row" style={{ gap: 8 }}>
                      <button
                        type="button"
                        className="link-copy-btn"
                        aria-label="تنظیمات لینک"
                        title="تنظیمات لینک"
                        onClick={() => {
                          setEditLinkId(link.id);
                        }}
                      >
                        <SlidersHorizontal size={15} />
                      </button>
                      <button
                        type="button"
                        className="link-copy-btn"
                        aria-label="گزارش لینک"
                        title="گزارش لینک"
                        onClick={() => {
                          setReportLinkId(link.id);
                        }}
                      >
                        <BarChart3 size={15} />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="link-delete-btn"
                      aria-label="حذف لینک"
                      title="حذف لینک"
                      onClick={() => {
                        setDeleteTargetId(link.id);
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </GlassCard>
              );
            })
          )}

          <Sheet
            open={createOpen}
            onOpenChange={(open) => {
              setCreateOpen(open);
              if (!open) setError(null);
            }}
            title="ساخت لینک اختصاصی جدید"
            closeButton
            handle
          >
            <div className="sheet-stack">
              {error ? <InlineError message={error} /> : null}
              <Input
                value={newLabel}
                onValueChange={setNewLabel}
                placeholder="نام لینک جدید (مثلاً: استوری اینستاگرام)"
                aria-label="نام لینک جدید"
              />
              <Button
                variant="filled"
                icon={<Plus size={15} />}
                disabled={!newLabel.trim()}
                onClick={() => {
                  void handleCreate();
                }}
              >
                ساخت لینک جدید
              </Button>
              <div>
                <div className="text-muted" style={{ fontSize: 11, marginBottom: 6 }}>
                  چالش‌های آماده (ساخت لینک با یک کلیک):
                </div>
                <div className="chip-scroll">
                  {ICEBREAKER_CHALLENGES.map((ch) => (
                    <button
                      key={ch.label}
                      type="button"
                      className="preset-chip"
                      onClick={() => {
                        void apiClient
                          .createLink(ch.label)
                          .then((res) => apiClient.patchLink(res.link.id, { prompt: ch.prompt }))
                          .then(() => {
                            setCreateOpen(false);
                            setFeedback(`چالش «${ch.label}» ساخته شد!`);
                            return load();
                          })
                          .catch((err: unknown) => {
                            setError(
                              err instanceof ApiError && err.code === 'LIMIT_REACHED'
                                ? FA_MESSAGES.linkLimitReached
                                : 'ساخت لینک چالش ناموفق بود.',
                            );
                          });
                      }}
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Sheet>

          <Sheet
            open={editLink !== null}
            onOpenChange={(open) => {
              if (!open) {
                setEditLinkId(null);
                setError(null);
              }
            }}
            title="تنظیمات لینک اختصاصی"
            closeButton
            handle
          >
            {editLink ? (
              <div className="sheet-stack">
                {error ? <InlineError message={error} /> : null}
                {feedback ? <div className="inline-success">{feedback}</div> : null}
                <div className="sheet-url-box">
                  <button
                    type="button"
                    className="link-copy-btn"
                    aria-label="کپی لینک"
                    title="کپی لینک"
                    onClick={() => {
                      void handleCopy(editLink.code);
                    }}
                  >
                    <Copy size={14} />
                  </button>
                  <span className="mono-code link-copy-url">
                    {`https://t.me/${botUsername}?start=${editLink.code}`}
                  </span>
                </div>

                <div>
                  <div className="sheet-section-label">نام دلخواه لینک</div>
                  <div className="row" style={{ flexWrap: 'nowrap' }}>
                    <Input
                      value={aliasDrafts[editLink.id] ?? ''}
                      onValueChange={(val) => {
                        setAliasDrafts((prev) => ({ ...prev, [editLink.id]: val }));
                      }}
                      placeholder="مثلاً: my-link"
                      style={{ flex: 1, minWidth: 0 }}
                    />
                    <Button
                      size="sm"
                      variant="glass"
                      onClick={() => {
                        void handleSaveAlias(editLink);
                      }}
                    >
                      ثبت
                    </Button>
                  </div>
                </div>

                <div>
                  <div className="sheet-section-label">متن بالای لینک</div>
                  <div className="row" style={{ flexWrap: 'nowrap' }}>
                    <Input
                      value={promptDrafts[editLink.id] ?? ''}
                      onValueChange={(val) => {
                        setPromptDrafts((prev) => ({ ...prev, [editLink.id]: val }));
                      }}
                      placeholder={editLink.prompt}
                      style={{ flex: 1, minWidth: 0 }}
                    />
                    <Button
                      size="sm"
                      variant="glass"
                      onClick={() => {
                        void handleSavePrompt(editLink.id, promptDrafts[editLink.id] ?? '');
                      }}
                    >
                      ذخیره
                    </Button>
                  </div>
                </div>

                <div className="sheet-divider" />

                <div>
                  <div className="sheet-section-label">زمان انقضا</div>
                  <div className="sheet-option-grid">
                    <button
                      type="button"
                      className={`preset-chip ${editLink.expiresAt === null ? 'theme-swatch--active' : ''}`}
                      onClick={() => {
                        void apiClient.patchLink(editLink.id, { expiresInHours: null }).then(load);
                      }}
                    >
                      بدون انقضا
                    </button>
                    <button
                      type="button"
                      className="preset-chip"
                      onClick={() => {
                        void apiClient.patchLink(editLink.id, { expiresInHours: 24 }).then(load);
                      }}
                    >
                      ۲۴ ساعت
                    </button>
                    <button
                      type="button"
                      className="preset-chip"
                      onClick={() => {
                        void apiClient.patchLink(editLink.id, { expiresInHours: 168 }).then(load);
                      }}
                    >
                      ۷ روز
                    </button>
                  </div>
                </div>

                <div>
                  <div className="sheet-section-label">سقف تعداد پیام</div>
                  <div className="sheet-option-grid">
                    <button
                      type="button"
                      className={`preset-chip ${editLink.maxMessages === null ? 'theme-swatch--active' : ''}`}
                      onClick={() => {
                        void apiClient.patchLink(editLink.id, { maxMessages: null }).then(load);
                      }}
                    >
                      نامحدود
                    </button>
                    <button
                      type="button"
                      className={`preset-chip ${editLink.maxMessages === 10 ? 'theme-swatch--active' : ''}`}
                      onClick={() => {
                        void apiClient.patchLink(editLink.id, { maxMessages: 10 }).then(load);
                      }}
                    >
                      ۱۰ پیام
                    </button>
                    <button
                      type="button"
                      className={`preset-chip ${editLink.maxMessages === 50 ? 'theme-swatch--active' : ''}`}
                      onClick={() => {
                        void apiClient.patchLink(editLink.id, { maxMessages: 50 }).then(load);
                      }}
                    >
                      ۵۰ پیام
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </Sheet>

          <LinkReportSheet
            link={reportLink}
            botUsername={botUsername}
            onClose={() => {
              setReportLinkId(null);
            }}
            onCopy={(code) => {
              void handleCopy(code);
            }}
          />

          <ConfirmDialog
            open={deleteTargetId !== null}
            onOpenChange={(open) => {
              if (!open) setDeleteTargetId(null);
            }}
            title="حذف لینک اختصاصی"
            description="آیا از حذف این لینک مطمئن هستی؟ پیام‌های قبلی که از این لینک گرفته‌ای حفظ می‌شوند."
            confirmLabel="بله، حذف لینک"
            onConfirm={() => {
              if (!deleteTargetId) return;
              void apiClient
                .deleteLink(deleteTargetId)
                .then(() => {
                  setDeleteTargetId(null);
                  setFeedback(FA_MESSAGES.linkDeleted);
                  return load();
                })
                .catch(() => {
                  setError('حذف لینک ناموفق بود.');
                });
            }}
          />
        </>
      )}
    </div>
  );
}
