import { TENANT_PLANS, toPersianDigits } from '@sayeh/shared';
import { Button, Input, Sheet } from 'glisse';
import { Bot, CheckCircle2, Crown, Sparkles, Star, Ticket, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../api/client';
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
import type { StorePackageItem, TenantBotItem } from '../../types';

export function StorePage() {
  const [packages, setPackages] = useState<StorePackageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [promoCode, setPromoCode] = useState('');
  const [promoBusy, setPromoBusy] = useState(false);
  const [tenants, setTenants] = useState<TenantBotItem[]>([]);
  const [botName, setBotName] = useState('');
  const [botToken, setBotToken] = useState('');
  const [botPlan, setBotPlan] = useState<'FREE' | 'PRO' | 'ENTERPRISE'>('PRO');
  const [botBusy, setBotBusy] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [botModalOpen, setBotModalOpen] = useState(false);
  const [deleteTenantTarget, setDeleteTenantTarget] = useState<TenantBotItem | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [pkgRes, tnRes] = await Promise.all([
        apiClient.listPackages(),
        apiClient.listMyTenants(),
      ]);
      setPackages(
        pkgRes.packages.filter((p) => p.category === 'USER_PERK' || p.category === 'CREDIT_PACK'),
      );
      setTenants(tnRes.bots);
    } catch {
      setError('بارگذاری فروشگاه ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRedeem = async (
    itemId: 'extra_link' | 'pro_month' | 'sponsor_bypass',
    title: string,
  ) => {
    setBusyId(itemId);
    setError(null);
    setFeedback(null);
    try {
      await apiClient.redeemStarsItem(itemId);
      setFeedback(`«${title}» با موفقیت فعال شد!`);
      await load();
    } catch {
      setError('موجودی امتیاز کافی نیست. برای شارژ Stars دستور /buy را در بات بزن.');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <LoadingState />;

  const anySheetOpen = promoOpen || botModalOpen;

  return (
    <div className="stack">
      <SectionHeader title="فروشگاه سایه" />

      {!anySheetOpen && error ? <InlineError message={error} /> : null}
      {!anySheetOpen && feedback ? <InlineSuccess message={feedback} /> : null}

      <div className="stack">
        {packages.length === 0 ? (
          <EmptyState
            title="فعلاً بسته‌ای برای نمایش موجود نیست"
            subtitle="بسته‌های فروشگاه پس از تعریف توسط مدیریت اینجا نمایش داده می‌شوند."
          />
        ) : (
          packages.map((item) => {
            const featured = item.code === 'pro_month';
            const redeemable =
              item.code === 'extra_link' ||
              item.code === 'pro_month' ||
              item.code === 'sponsor_bypass';
            return (
              <GlassCard
                key={item.id}
                className={`stack store-card ${featured ? 'store-card--featured' : ''}`}
              >
                <div className="row-between">
                  <div className="row">
                    {featured ? (
                      <Crown size={17} className="text-accent" />
                    ) : (
                      <Sparkles size={16} className="text-accent" />
                    )}
                    <strong>{item.title}</strong>
                  </div>
                  {item.badge ? <span className="tag-badge">{item.badge}</span> : null}
                </div>

                <p className="text-secondary" style={{ margin: 0, fontSize: 13, lineHeight: 1.7 }}>
                  {item.description}
                </p>

                <div className="row-between">
                  <span className="tip-badge">
                    <Star size={11} fill="currentColor" />{' '}
                    {item.priceStars > 0
                      ? `${toPersianDigits(item.priceStars)} Stars`
                      : `${toPersianDigits(item.priceToman.toLocaleString('en-US'))} تومان`}
                  </span>
                  {item.category === 'CREDIT_PACK' || !redeemable ? (
                    <Button
                      size="sm"
                      variant="glass"
                      onClick={() => {
                        setFeedback('برای خرید مستقیم بسته Stars، دستور /buy را در ربات ارسال کن.');
                      }}
                    >
                      خرید در بات (/buy)
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant={featured ? 'filled' : 'glass'}
                      loading={busyId === item.code}
                      icon={<CheckCircle2 size={14} />}
                      onClick={() => {
                        if (
                          item.code === 'extra_link' ||
                          item.code === 'pro_month' ||
                          item.code === 'sponsor_bypass'
                        ) {
                          void handleRedeem(item.code, item.title);
                        }
                      }}
                    >
                      فعال‌سازی با امتیاز
                    </Button>
                  )}
                </div>
              </GlassCard>
            );
          })
        )}
      </div>

      <SectionHeader
        title="ساخت ربات اختصاصی (Sayeh Cloud)"
        trailing={<Bot size={16} className="text-accent" />}
      />
      <GlassCard className="stack">
        <p className="text-secondary" style={{ margin: 0, fontSize: 12, lineHeight: 1.7 }}>
          ربات خودت را در @BotFather بساز و توکن را با رمزنگاری <code>AES-256-GCM</code> ثبت کن. پس
          از تایید ادمین، با لوگو و برند خودت روی سرور امن سایه اجرا می‌شود.
        </p>
        <Button
          variant="filled"
          icon={<Bot size={15} />}
          onClick={() => {
            setError(null);
            setBotModalOpen(true);
          }}
        >
          اتصال ربات جدید
        </Button>
      </GlassCard>

      <Sheet
        open={promoOpen}
        onOpenChange={(open) => {
          setPromoOpen(open);
          if (!open) setError(null);
        }}
        title="ثبت کد تخفیف و هدیه"
        closeButton
        handle
      >
        <div className="sheet-stack">
          {error ? <InlineError message={error} /> : null}
          <Input
            value={promoCode}
            onValueChange={(v) => {
              setPromoCode(v.toUpperCase());
            }}
            placeholder="مثلاً: SAYEH50"
          />
          <Button
            variant="filled"
            icon={<Ticket size={15} />}
            loading={promoBusy}
            disabled={!promoCode.trim()}
            onClick={() => {
              setPromoBusy(true);
              setError(null);
              void apiClient
                .redeemPromoCode(promoCode.trim())
                .then((res) => {
                  setPromoCode('');
                  setPromoOpen(false);
                  setFeedback(
                    `کد هدیه فعال شد! (${toPersianDigits(res.rewardValue)} ${res.rewardType})`,
                  );
                  return load();
                })
                .catch(() => {
                  setError('کد هدیه نامعتبر، منقضی یا قبلاً استفاده شده است.');
                })
                .finally(() => {
                  setPromoBusy(false);
                });
            }}
          >
            اعمال کد هدیه
          </Button>
        </div>
      </Sheet>

      <Sheet
        open={botModalOpen}
        onOpenChange={(open) => {
          setBotModalOpen(open);
          if (!open) setError(null);
        }}
        title="اتصال ربات اختصاصی (Sayeh Cloud)"
        closeButton
        handle
      >
        <div className="sheet-stack">
          {error ? <InlineError message={error} /> : null}
          <p className="text-secondary" style={{ margin: 0, fontSize: 12, lineHeight: 1.7 }}>
            توکن @BotFather با <code>AES-256-GCM</code> رمزنگاری می‌شود و پس از{' '}
            <strong>تایید ادمین</strong> فعال خواهد شد.
          </p>
          <div className="chip-scroll">
            {TENANT_PLANS.map((plan) => (
              <button
                key={plan.id}
                type="button"
                className={`preset-chip ${botPlan === plan.id ? 'theme-swatch--active' : ''}`}
                onClick={() => {
                  setBotPlan(plan.id);
                }}
              >
                {plan.title} •{' '}
                {plan.monthlyStars > 0
                  ? `${toPersianDigits(plan.monthlyStars)} Stars/ماه`
                  : 'رایگان'}
              </button>
            ))}
          </div>
          <Input
            value={botName}
            onValueChange={setBotName}
            placeholder="نام برند ربات (مثلاً: صندوق ناشناس علی)"
          />
          <Input
            value={botToken}
            onValueChange={setBotToken}
            placeholder="توکن @BotFather (مثلاً 123456:ABC...)"
          />
          <Button
            variant="filled"
            icon={<Bot size={15} />}
            loading={botBusy}
            disabled={botName.trim().length < 2 || botToken.trim().length < 20}
            onClick={() => {
              setBotBusy(true);
              setError(null);
              void apiClient
                .submitTenantBot({
                  displayName: botName.trim(),
                  token: botToken.trim(),
                  plan: botPlan,
                })
                .then(() => {
                  setBotName('');
                  setBotToken('');
                  setBotModalOpen(false);
                  setFeedback('درخواست ربات اختصاصی ثبت شد و در انتظار تایید ادمین است.');
                  return load();
                })
                .catch(() => {
                  setError('توکن نامعتبر است، قبلاً ثبت شده یا توسط تلگرام رد شد.');
                })
                .finally(() => {
                  setBotBusy(false);
                });
            }}
          >
            ارسال برای تایید ادمین
          </Button>
        </div>
      </Sheet>

      {tenants.map((tn) => (
        <GlassCard key={tn.id} className="stack">
          <div className="row-between">
            <div>
              <strong>{tn.displayName}</strong>
              <div className="mono-code">
                <span className="handle-ltr">@{tn.username ?? 'pending'}</span> • {tn.maskedToken}
              </div>
            </div>
            <span
              className={
                tn.status === 'ACTIVE'
                  ? 'badge-accent'
                  : tn.status === 'PENDING_APPROVAL'
                    ? 'tip-badge'
                    : 'spam-badge'
              }
            >
              {tn.status === 'ACTIVE'
                ? 'فعال'
                : tn.status === 'PENDING_APPROVAL'
                  ? 'در انتظار تایید'
                  : tn.status === 'REJECTED'
                    ? 'ردشده'
                    : 'معلق'}
            </span>
          </div>
          <div className="text-secondary" style={{ fontSize: 11 }}>
            پلن: <strong>{tn.plan}</strong> • سقف: {toPersianDigits(tn.maxUsers)} کاربر
            {tn.subscriptionUntil ? ` • اعتبار تا ${formatPersianDate(tn.subscriptionUntil)}` : ''}
          </div>
          {tn.rejectReason ? <div className="spam-badge">دلیل: {tn.rejectReason}</div> : null}
          <div className="row-between">
            <Button
              size="sm"
              variant="glass"
              onClick={() => {
                void apiClient
                  .renewTenantBot(tn.id, tn.plan === 'FREE' ? 'PRO' : tn.plan)
                  .then(() => {
                    setFeedback('اشتراک ماهانه ربات تمدید شد!');
                    return load();
                  })
                  .catch(() => {
                    setError('موجودی امتیاز برای تمدید ماهانه کافی نیست.');
                  });
              }}
            >
              تمدید ماهانه (
              {toPersianDigits(
                TENANT_PLANS.find((p) => p.id === (tn.plan === 'FREE' ? 'PRO' : tn.plan))
                  ?.monthlyStars ?? 250,
              )}{' '}
              Stars)
            </Button>
            <Button
              size="sm"
              destructive
              icon={<Trash2 size={13} />}
              onClick={() => {
                setDeleteTenantTarget(tn);
              }}
            >
              حذف
            </Button>
          </div>
        </GlassCard>
      ))}

      <GlassCard className="row-between">
        <div className="row" style={{ fontSize: 13 }}>
          <Ticket size={16} className="text-accent" />
          <div>
            <strong>کد تخفیف / هدیه</strong>
            <div className="text-secondary" style={{ fontSize: 11 }}>
              امتیاز، روز Pro یا لینک اضافه دریافت کن
            </div>
          </div>
        </div>
        <Button
          size="sm"
          variant="glass"
          onClick={() => {
            setError(null);
            setPromoOpen(true);
          }}
        >
          ثبت کد
        </Button>
      </GlassCard>

      <ConfirmDialog
        open={deleteTenantTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTenantTarget(null);
        }}
        title="حذف ربات اختصاصی"
        description={
          deleteTenantTarget
            ? `آیا از حذف «${deleteTenantTarget.displayName}» مطمئن هستی؟ این عملیات قابل بازگشت نیست.`
            : ''
        }
        confirmLabel="بله، حذف ربات"
        onConfirm={() => {
          if (!deleteTenantTarget) return;
          void apiClient
            .deleteTenantBot(deleteTenantTarget.id)
            .then(() => {
              setDeleteTenantTarget(null);
              setFeedback('ربات اختصاصی حذف شد.');
              return load();
            })
            .catch(() => {
              setError('حذف ربات ناموفق بود.');
            });
        }}
      />
    </div>
  );
}
