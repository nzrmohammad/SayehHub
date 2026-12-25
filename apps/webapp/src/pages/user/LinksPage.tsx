import {
  FA_MESSAGES,
  ICEBREAKER_CHALLENGES,
  LIMITS,
  PROMPT_PRESETS,
  toPersianDigits,
} from '@sayeh/shared';
import { Button, Input, SegmentedControl, Sheet, Switch } from 'glisse';
import { Ban, Clock, Copy, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { apiClient, ApiError } from '../../api/client';
import { ConfirmDialog } from '../../components/ConfirmDialog';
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

  const editLink = links.find((l) => l.id === editLinkId) ?? null;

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

          {error ? <InlineError message={error} /> : null}
          {feedback ? <InlineSuccess message={feedback} /> : null}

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
                      <strong>
                        {link.label ?? (link.isDefault ? 'لینک اصلی' : link.code)}
                        {link.isDefault ? ' (پیش‌فرض)' : ''}
                      </strong>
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

                  <div className="row-between">
                    <span className="mono-code">{url}</span>
                    <Button
                      size="sm"
                      variant="glass"
                      icon={<Copy size={14} />}
                      onClick={() => {
                        void handleCopy(link.code);
                      }}
                    >
                      کپی
                    </Button>
                  </div>

                  <div className="row-between">
                    <Button
                      size="sm"
                      variant="glass"
                      icon={<SlidersHorizontal size={14} />}
                      onClick={() => {
                        setEditLinkId(link.id);
                      }}
                    >
                      تنظیمات لینک
                    </Button>
                    {!link.isDefault ? (
                      <Button
                        size="sm"
                        destructive
                        icon={<Trash2 size={14} />}
                        onClick={() => {
                          setDeleteTargetId(link.id);
                        }}
                      >
                        حذف
                      </Button>
                    ) : null}
                  </div>
                </GlassCard>
              );
            })
          )}

          <Sheet
            open={createOpen}
            onOpenChange={setCreateOpen}
            title="ساخت لینک اختصاصی جدید"
            closeButton
            handle
          >
            <div className="stack" style={{ padding: 16 }}>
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
              if (!open) setEditLinkId(null);
            }}
            title="تنظیمات لینک اختصاصی"
            closeButton
            handle
          >
            {editLink ? (
              <div className="stack" style={{ padding: 16 }}>
                <div className="mono-code">{`https://t.me/${botUsername}?start=${editLink.code}`}</div>

                <div className="row">
                  <Input
                    value={aliasDrafts[editLink.id] ?? ''}
                    onValueChange={(val) => {
                      setAliasDrafts((prev) => ({ ...prev, [editLink.id]: val }));
                    }}
                    placeholder="تغییر نام لینک (Custom Alias)"
                    style={{ flex: 1 }}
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

                <div className="row">
                  <Input
                    value={promptDrafts[editLink.id] ?? ''}
                    onValueChange={(val) => {
                      setPromptDrafts((prev) => ({ ...prev, [editLink.id]: val }));
                    }}
                    placeholder={editLink.prompt}
                    style={{ flex: 1 }}
                  />
                  <Button
                    size="sm"
                    variant="glass"
                    onClick={() => {
                      void handleSavePrompt(editLink.id, promptDrafts[editLink.id] ?? '');
                    }}
                  >
                    ذخیره متن
                  </Button>
                </div>

                <div>
                  <div className="text-muted" style={{ fontSize: 11, marginBottom: 6 }}>
                    سوال‌های آماده (با یک کلیک اعمال می‌شود):
                  </div>
                  <div className="chip-scroll">
                    {PROMPT_PRESETS.slice(0, 4).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className="preset-chip"
                        onClick={() => {
                          void handleSavePrompt(editLink.id, preset);
                        }}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-muted" style={{ fontSize: 11, marginBottom: 6 }}>
                    محدودیت زمان و تعداد پیام:
                  </div>
                  <div className="chip-scroll">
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
                    <button
                      type="button"
                      className={`preset-chip ${editLink.maxMessages === null ? 'theme-swatch--active' : ''}`}
                      onClick={() => {
                        void apiClient.patchLink(editLink.id, { maxMessages: null }).then(load);
                      }}
                    >
                      سقف نامحدود
                    </button>
                    <button
                      type="button"
                      className={`preset-chip ${editLink.maxMessages === 10 ? 'theme-swatch--active' : ''}`}
                      onClick={() => {
                        void apiClient.patchLink(editLink.id, { maxMessages: 10 }).then(load);
                      }}
                    >
                      حداکثر ۱۰ پیام
                    </button>
                    <button
                      type="button"
                      className={`preset-chip ${editLink.maxMessages === 50 ? 'theme-swatch--active' : ''}`}
                      onClick={() => {
                        void apiClient.patchLink(editLink.id, { maxMessages: 50 }).then(load);
                      }}
                    >
                      حداکثر ۵۰ پیام
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </Sheet>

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
