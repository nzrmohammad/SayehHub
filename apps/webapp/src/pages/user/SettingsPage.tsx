import { SettingsProfileHero } from '../../components/SettingsProfileHero';
import { AccordionSection, type SettingsTab } from '../../components/SettingsAccordion';
import { SettingsAppearanceTab } from '../../components/SettingsAppearanceTab';
import { SettingsSecurityTab } from '../../components/SettingsSecurityTab';
import { FA_MESSAGES, LIMITS, toPersianDigits } from '@sayeh/shared';
import { Button, Input, SegmentedControl, Sheet, Switch } from 'glisse';
import { Clock, Copy, LifeBuoy, Radio, Sparkles, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiClient, ApiError } from '../../api/client';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { hasAppPin, saveAppPin } from '../../components/LockScreen';
import {
  formatPersianDate,
  GlassCard,
  InlineError,
  InlineSuccess,
  LoadingState,
} from '../../components/UiPrimitives';
import type {
  BlockedAliasItem,
  BlockedWordItem,
  QuickReplyItem,
  ReferralSummary,
  ScheduledPostItem,
  StarsStatus,
  SupportTicketItem,
  UserSettings,
} from '../../types';

const POST_STATUS_LABEL: Record<string, string> = {
  PENDING: 'در صف',
  PUBLISHED: 'منتشرشده',
  FAILED: 'ناموفق',
  CANCELLED: 'لغوشده',
};

const TICKET_STATUS_LABEL: Record<string, string> = {
  OPEN: 'باز',
  ANSWERED: 'پاسخ‌داده‌شده',
  CLOSED: 'بسته',
};

export function SettingsPage(props: {
  acceptsMessages: boolean;
  linkCode?: string;
  displayName?: string;
  username?: string | null;
  photoUrl?: string | null;
  settings: UserSettings;
  onAcceptsChange: (val: boolean) => void;
  onSettingsChange: (next: UserSettings) => void;
  onAccountDeleted: () => void;
}) {
  const [subTab, setSubTab] = useState<SettingsTab>('account');
  const [blocked, setBlocked] = useState<BlockedAliasItem[]>([]);
  const [words, setWords] = useState<BlockedWordItem[]>([]);
  const [quickReplies, setQuickReplies] = useState<QuickReplyItem[]>([]);
  const [referral, setReferral] = useState<ReferralSummary | null>(null);
  const [stars, setStars] = useState<StarsStatus | null>(null);
  const [scheduledPosts, setScheduledPosts] = useState<ScheduledPostItem[]>([]);
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [pinEnabled, setPinEnabled] = useState(() => hasAppPin());
  const [pinDraft, setPinDraft] = useState('');
  const [botUsername, setBotUsername] = useState<string>(LIMITS.DEFAULT_BOT_USERNAME);
  const [maxWords, setMaxWords] = useState(50);
  const [newWord, setNewWord] = useState('');
  const [newQuickReply, setNewQuickReply] = useState('');
  const [channelDraft, setChannelDraft] = useState(props.settings.channelUsername ?? '');
  const [autoReplyDraft, setAutoReplyDraft] = useState(props.settings.autoReplyText ?? '');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [bRes, wRes, rRes, qRes, sRes, spRes, tRes] = await Promise.all([
        apiClient.listBlockedAliases(),
        apiClient.listBlockedWords(),
        apiClient.getReferral(),
        apiClient.listQuickReplies(),
        apiClient.getStarsStatus(),
        apiClient.listScheduledPosts(),
        apiClient.listMyTickets(),
      ]);
      setBlocked(bRes.blocked);
      setWords(wRes.words);
      setMaxWords(wRes.maxWords);
      setReferral(rRes.referral);
      setBotUsername(rRes.botUsername);
      setQuickReplies(qRes.items);
      setStars(sRes);
      setScheduledPosts(spRes.posts);
      setTickets(tRes.tickets);
    } catch {
      setError('بارگذاری تنظیمات ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePatchSettings = async (patch: Partial<UserSettings>) => {
    try {
      const res = await apiClient.updateMediaSettings(patch);
      props.onSettingsChange(res.settings);
      setFeedback('تنظیمات ذخیره شد.');
    } catch {
      setError('ذخیره تنظیمات ناموفق بود.');
    }
  };

  const handleAddWord = async () => {
    if (!newWord.trim()) return;
    setError(null);
    setFeedback(null);
    try {
      await apiClient.addBlockedWord(newWord.trim());
      setNewWord('');
      setFeedback('کلمه به لیست فیلتر اضافه شد.');
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'DUPLICATE'
          ? FA_MESSAGES.blockedWordExists
          : err instanceof ApiError && err.code === 'LIMIT'
            ? FA_MESSAGES.blockedWordLimitReached
            : FA_MESSAGES.blockedWordInvalid,
      );
    }
  };

  if (loading) return <LoadingState />;

  const referralUrl = referral ? `https://t.me/${botUsername}?start=${referral.referralCode}` : '';
  const quietEnabled =
    props.settings.quietStartHour !== null && props.settings.quietEndHour !== null;

  // Profile completion percentage
  const completedSteps = [
    Boolean(props.settings.channelUsername),
    quickReplies.length > 0,
    pinEnabled,
    quietEnabled,
  ].filter(Boolean).length;
  const completionPct = Math.round((completedSteps / 4) * 100);

  return (
    <div className="stack">
      <SettingsProfileHero
        {...(props.displayName ? { displayName: props.displayName } : {})}
        {...(props.username ? { username: props.username } : {})}
        {...(props.photoUrl ? { photoUrl: props.photoUrl } : {})}
        acceptsMessages={props.acceptsMessages}
        isPro={stars?.isPro ?? false}
        completionPct={completionPct}
      />

      {/* ── Unified Glisse SegmentedControl matching rest of SayehHub ── */}
      <div dir="ltr" className="segmented-wrap">
        <SegmentedControl
          value={subTab}
          onValueChange={(value) => {
            setSubTab(value as SettingsTab);
          }}
          items={[
            { value: 'security', label: 'امنیت' },
            { value: 'notifications', label: 'هشدارها' },
            { value: 'appearance', label: 'ظاهر' },
            { value: 'account', label: 'حساب' },
          ]}
        />
      </div>

      {error ? <InlineError message={error} /> : null}
      {feedback ? <InlineSuccess message={feedback} /> : null}

      {/* ── Tab 1: حساب (Account) ── */}
      {subTab === 'account' ? (
        <div className="stack">
          <GlassCard className="row-between">
            <div>
              <strong>دریافت پیام جدید</strong>
              <div className="text-secondary" style={{ fontSize: 12 }}>
                {props.acceptsMessages ? 'لینک‌های تو فعال هستند' : 'دریافت پیام موقتاً متوقف است'}
              </div>
            </div>
            <Switch
              checked={props.acceptsMessages}
              aria-label="دریافت پیام جدید"
              onCheckedChange={() => {
                void apiClient
                  .toggleAcceptMessages()
                  .then((res) => {
                    props.onAcceptsChange(res.acceptsMessages);
                  })
                  .catch(() => {
                    setError('تغییر وضعیت دریافت پیام ناموفق بود.');
                  });
              }}
            />
          </GlassCard>

          {referral ? (
            <AccordionSection
              title="دعوت دوستان و امتیاز"
              subtitle={`موجودی: ${toPersianDigits(referral.creditBalance)} امتیاز • ${toPersianDigits(referral.invitedCount)} دعوت موفق`}
              icon={<Sparkles size={16} />}
              defaultOpen
            >
              <div className="row-between">
                <span className="mono-code">{referralUrl}</span>
                <Button
                  size="sm"
                  variant="glass"
                  icon={<Copy size={14} />}
                  onClick={() => {
                    void navigator.clipboard.writeText(referralUrl).catch(() => undefined);
                    setFeedback('لینک دعوت کپی شد!');
                  }}
                >
                  کپی
                </Button>
              </div>
              <div className="text-secondary" style={{ fontSize: 11 }}>
                فقط {toPersianDigits(referral.nextBonusAt)} دعوت تا لینک هدیه بعدی (+
                {toPersianDigits(referral.bonusLinkSlots)} فعال)
              </div>
            </AccordionSection>
          ) : null}

          <AccordionSection
            title="اتصال کانال تلگرام"
            subtitle={
              props.settings.channelUsername ? (
                <>
                  متصل به <span className="handle-ltr">@{props.settings.channelUsername}</span>
                </>
              ) : (
                'برای انتشار یک‌کلیک یا صف ساعتی پیام‌ها'
              )
            }
            icon={<Radio size={16} />}
          >
            <div className="row">
              <Input
                value={channelDraft}
                onValueChange={setChannelDraft}
                placeholder="مثلاً: my_channel"
                style={{ flex: 1 }}
              />
              <Button
                size="sm"
                variant="filled"
                onClick={() => {
                  void handlePatchSettings({
                    channelUsername: channelDraft.trim() ? channelDraft.trim() : null,
                  });
                }}
              >
                ذخیره
              </Button>
            </div>
            {scheduledPosts.map((post) => (
              <div key={post.id} className="row-between" style={{ fontSize: 12 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row">
                    <Clock size={12} className="text-accent" />
                    <strong className="handle-ltr">@{post.channel}</strong>
                    <span className="tag-badge">
                      {POST_STATUS_LABEL[post.status] ?? post.status}
                    </span>
                  </div>
                  <div className="text-muted" style={{ fontSize: 11 }}>
                    {formatPersianDate(post.publishAt)}
                  </div>
                </div>
                {post.status === 'PENDING' ? (
                  <Button
                    size="sm"
                    variant="glass"
                    icon={<Trash2 size={13} />}
                    onClick={() => {
                      void apiClient
                        .cancelScheduledPost(post.id)
                        .then(load)
                        .catch(() => {
                          setError('لغو پست زمان‌بندی‌شده ناموفق بود.');
                        });
                    }}
                  >
                    لغو
                  </Button>
                ) : null}
              </div>
            ))}
          </AccordionSection>

          <AccordionSection
            title="پشتیبانی و ارسال تیکت"
            subtitle={`${toPersianDigits(tickets.length)} تیکت ثبت‌شده`}
            icon={<LifeBuoy size={16} />}
          >
            <Button
              size="sm"
              variant="filled"
              onClick={() => {
                setTicketModalOpen(true);
              }}
            >
              ثبت تیکت جدید
            </Button>
            {tickets.map((tk) => (
              <div key={tk.id} className="glass-card" style={{ padding: 10 }}>
                <div className="row-between">
                  <strong style={{ fontSize: 12 }}>{tk.subject}</strong>
                  <span className="tag-badge">{TICKET_STATUS_LABEL[tk.status] ?? tk.status}</span>
                </div>
                <p className="text-secondary" style={{ fontSize: 12, margin: '4px 0 0' }}>
                  {tk.message}
                </p>
                {tk.reply ? (
                  <p className="text-accent" style={{ fontSize: 12, margin: '6px 0 0' }}>
                    پاسخ پشتیبانی: {tk.reply}
                  </p>
                ) : null}
              </div>
            ))}
          </AccordionSection>

          <AccordionSection
            title="منطقه خطر (حذف حساب)"
            subtitle="پاک‌سازی دائمی تمام لینک‌ها و پیام‌ها"
            icon={<Trash2 size={16} />}
          >
            <Button
              destructive
              icon={<Trash2 size={15} />}
              onClick={() => {
                setConfirmDeleteAccount(true);
              }}
            >
              حذف کامل حساب کاربری
            </Button>
          </AccordionSection>
        </div>
      ) : null}

      {/* ── Tab 2: ظاهر (Appearance) ── */}
      {subTab === 'appearance' ? (
        <SettingsAppearanceTab
          settings={props.settings}
          isPro={stars?.isPro ?? false}
          quickReplies={quickReplies}
          newQuickReply={newQuickReply}
          setNewQuickReply={setNewQuickReply}
          setError={setError}
          onPatchSettings={handlePatchSettings}
          onAddQuickReply={async (text) => {
            try {
              setError(null);
              await apiClient.addQuickReply(text);
              setNewQuickReply('');
              setFeedback('پاسخ آماده اضافه شد!');
              await load();
            } catch {
              setError('افزودن پاسخ آماده ناموفق بود (حداکثر ۸ مورد مجاز است).');
            }
          }}
          onDeleteQuickReply={async (id) => {
            try {
              await apiClient.deleteQuickReply(id);
              await load();
            } catch {
              setError('حذف پاسخ آماده ناموفق بود.');
            }
          }}
        />
      ) : null}

      {subTab === 'notifications' || subTab === 'security' ? (
        <SettingsSecurityTab
          subTab={subTab}
          settings={props.settings}
          autoReplyDraft={autoReplyDraft}
          setAutoReplyDraft={setAutoReplyDraft}
          pinEnabled={pinEnabled}
          setPinEnabled={setPinEnabled}
          pinDraft={pinDraft}
          setPinDraft={setPinDraft}
          words={words}
          maxWords={maxWords}
          newWord={newWord}
          setNewWord={setNewWord}
          blocked={blocked}
          setFeedback={setFeedback}
          onPatchSettings={handlePatchSettings}
          onAddWord={handleAddWord}
          onDeleteWord={async (id) => {
            try {
              await apiClient.deleteBlockedWord(id);
              await load();
            } catch {
              setError('حذف کلمه ناموفق بود.');
            }
          }}
          onToggleBlockAlias={async (aliasId) => {
            try {
              await apiClient.toggleBlockAlias(aliasId);
              await load();
            } catch {
              setError('تغییر وضعیت بلاک ناموفق بود.');
            }
          }}
          onSetPin={(pin) => {
            saveAppPin(pin);
            return Promise.resolve();
          }}
          onClearPin={() => {
            saveAppPin(null);
          }}
        />
      ) : null}

      <Sheet
        open={ticketModalOpen}
        onOpenChange={setTicketModalOpen}
        title="ثبت تیکت پشتیبانی جدید"
        closeButton
        handle
      >
        <div className="stack" style={{ padding: 16 }}>
          <Input
            value={ticketSubject}
            onValueChange={setTicketSubject}
            placeholder="موضوع تیکت (مثلاً: پیشنهاد یا مشکل)"
          />
          <textarea
            className="field-textarea"
            placeholder="پیام خودت را برای تیم پشتیبانی بنویس..."
            value={ticketMessage}
            onChange={(e) => {
              setTicketMessage(e.target.value);
            }}
          />
          <Button
            variant="filled"
            disabled={!ticketSubject.trim() || ticketMessage.trim().length < 4}
            onClick={() => {
              setError(null);
              void apiClient
                .createTicket(ticketSubject.trim(), ticketMessage.trim())
                .then(() => {
                  setTicketSubject('');
                  setTicketMessage('');
                  setTicketModalOpen(false);
                  setFeedback('تیکت پشتیبانی با موفقیت ثبت شد!');
                  return load();
                })
                .catch(() => {
                  setError('ثبت تیکت ناموفق بود.');
                });
            }}
          >
            ارسال تیکت
          </Button>
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmDeleteAccount}
        onOpenChange={setConfirmDeleteAccount}
        title="حذف کامل حساب کاربری"
        description="این عملیات غیرقابل بازگشت است و تمام پیام‌ها، لینک‌ها و تنظیماتت برای همیشه پاک می‌شوند."
        confirmLabel="بله، حسابم حذف شود"
        onConfirm={() => {
          void apiClient
            .deleteAccount()
            .then(() => {
              setConfirmDeleteAccount(false);
              props.onAccountDeleted();
            })
            .catch(() => {
              setConfirmDeleteAccount(false);
              setError('حذف حساب کاربری ناموفق بود.');
            });
        }}
      />
    </div>
  );
}
