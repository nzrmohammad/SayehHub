import { toPersianDigits } from '@sayeh/shared';
import { Button, Input, Sheet } from 'glisse';
import { CheckCircle2, Copy, CreditCard, RefreshCw, Sparkles, Star, Wallet } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../api/client';
import {
  formatPersianDate,
  GlassCard,
  InlineError,
  InlineSuccess,
  LoadingState,
  SectionHeader,
} from '../../components/UiPrimitives';
import type { OwnerWalletSummary, WalletOrderItem } from '../../types';

const PRESET_AMOUNTS = [50_000, 100_000, 250_000, 500_000] as const;

const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING: 'در انتظار پرداخت',
  PAID: 'پرداخت‌شده',
  EXPIRED: 'منقضی‌شده',
  CANCELLED: 'لغوشده',
};

export function WalletPage() {
  const [wallet, setWallet] = useState<OwnerWalletSummary | null>(null);
  const [amountInput, setAmountInput] = useState('100000');
  const [cardInfo, setCardInfo] = useState<{
    cardNumber: string;
    cardHolder: string | null;
    bankName: string | null;
  } | null>(null);
  const [activeOrder, setActiveOrder] = useState<WalletOrderItem | null>(null);
  const [topupModal, setTopupModal] = useState<'card' | 'ton' | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await apiClient.getWallet();
      setWallet(res);
      if (res.gateways.cardNumber) {
        setCardInfo({
          cardNumber: res.gateways.cardNumber,
          cardHolder: res.gateways.cardHolder,
          bankName: res.gateways.bankName,
        });
      }
    } catch {
      setError('بارگذاری کیف پول ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const copy = (value: string, label: string) => {
    void navigator.clipboard.writeText(value).catch(() => undefined);
    setFeedback(`${label} کپی شد!`);
  };

  if (loading || !wallet) return <LoadingState />;

  const amountNum = Math.max(10_000, Number(amountInput.replace(/\D/g, '')) || 100_000);

  const handleCreateOrder = async (mode: 'card' | 'ton') => {
    setBusy(true);
    setError(null);
    try {
      if (mode === 'card') {
        const res = await apiClient.createCardOrder(amountNum);
        setCardInfo({
          cardNumber: res.cardNumber,
          cardHolder: res.cardHolder,
          bankName: res.bankName,
        });
        setTopupModal(null);
        setActiveOrder(res.order);
      } else {
        const res = await apiClient.createTonOrder(amountNum);
        setTopupModal(null);
        setActiveOrder(res.order);
      }
      await load();
    } catch {
      setError('ساخت فاکتور پرداخت ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <SectionHeader
        title="کیف پول دارندگان ربات"
        trailing={<Wallet size={17} className="text-accent" />}
      />

      {error ? <InlineError message={error} /> : null}
      {feedback ? <InlineSuccess message={feedback} /> : null}

      <GlassCard className="stack">
        <div className="row-between">
          <div>
            <span className="text-secondary" style={{ fontSize: 12 }}>
              موجودی قابل استفاده
            </span>
            <div className="row" style={{ fontSize: 24, fontWeight: 800, gap: 6 }}>
              <span>{toPersianDigits(wallet.balanceCredits)}</span>
              <Star size={19} fill="currentColor" className="text-accent" />
            </div>
            <div className="text-accent" style={{ fontSize: 12 }}>
              معادل {toPersianDigits(wallet.balanceTomanEstimate.toLocaleString('en-US'))} تومان
            </div>
          </div>
          <span className="badge-accent">{toPersianDigits(wallet.botsCount)} ربات متصل</span>
        </div>

        <div className="row">
          {wallet.gateways.cardEnabled ? (
            <Button
              size="sm"
              variant="filled"
              icon={<CreditCard size={14} />}
              onClick={() => {
                setTopupModal('card');
              }}
            >
              شارژ کارت به کارت
            </Button>
          ) : null}
          {wallet.gateways.tonEnabled ? (
            <Button
              size="sm"
              variant="glass"
              icon={<Sparkles size={14} />}
              onClick={() => {
                setTopupModal('ton');
              }}
            >
              شارژ با TON
            </Button>
          ) : null}
        </div>
      </GlassCard>

      {wallet.orders.length > 0 ? (
        <>
          <SectionHeader title="فاکتورها و سفارش‌ها" />
          <div className="stack">
            {wallet.orders.map((ord) => (
              <GlassCard
                key={ord.id}
                onClick={() => {
                  setActiveOrder(ord);
                }}
              >
                <div className="row-between">
                  <div>
                    <strong className="mono-code">{ord.code}</strong>
                    <div className="text-secondary" style={{ fontSize: 11 }}>
                      {ord.gateway === 'CARD_TO_CARD'
                        ? `${toPersianDigits((ord.uniqueToman ?? ord.baseToman).toLocaleString('en-US'))} تومان`
                        : `${ord.expectedTon ?? '0'} TON`}
                    </div>
                  </div>
                  <div className="row">
                    <span className={ord.status === 'PAID' ? 'badge-accent' : 'tip-badge'}>
                      {ORDER_STATUS_LABEL[ord.status] ?? ord.status}
                    </span>
                    <Button size="sm" variant="glass">
                      جزئیات
                    </Button>
                  </div>
                </div>
              </GlassCard>
            ))}
          </div>
        </>
      ) : null}

      <SectionHeader title="تاریخچه تراکنش‌ها" />
      <GlassCard className="stack">
        {wallet.transactions.length === 0 ? (
          <span className="text-secondary" style={{ fontSize: 12 }}>
            تراکنشی ثبت نشده است.
          </span>
        ) : (
          wallet.transactions.map((tx) => (
            <div key={tx.id} className="row-between" style={{ fontSize: 12 }}>
              <div>
                <span className="mono-code">{tx.reason}</span>
                <div className="text-muted" style={{ fontSize: 11 }}>
                  {formatPersianDate(tx.createdAt)}
                </div>
              </div>
              <strong
                className={`row ${tx.delta >= 0 ? 'text-accent' : 'danger-text'}`}
                style={{ gap: 4 }}
              >
                <span>
                  {tx.delta >= 0 ? '+' : ''}
                  {toPersianDigits(tx.delta)}
                </span>
                <Star size={11} fill="currentColor" />
              </strong>
            </div>
          ))
        )}
      </GlassCard>

      <GlassCard className="row">
        <CheckCircle2 size={14} className="text-accent" />
        <span className="text-secondary" style={{ fontSize: 11 }}>
          تسویه و شارژ فقط از طریق درگاه‌های فعال‌شده توسط مدیریت مرکزی سایه انجام می‌شود.
        </span>
      </GlassCard>

      {/* ── Top-Up Amount Modal ── */}
      <Sheet
        open={topupModal !== null}
        onOpenChange={(open) => {
          if (!open) setTopupModal(null);
        }}
        title={topupModal === 'ton' ? 'شارژ کیف پول با TON' : 'شارژ کیف پول (کارت به کارت)'}
        closeButton
        handle
      >
        <div className="stack" style={{ padding: 16 }}>
          <div className="chip-scroll">
            {PRESET_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                className={`preset-chip ${amountNum === amt ? 'theme-swatch--active' : ''}`}
                onClick={() => {
                  setAmountInput(String(amt));
                }}
              >
                {toPersianDigits(amt.toLocaleString('en-US'))} ت
              </button>
            ))}
          </div>
          <Input
            value={amountInput}
            onValueChange={(v) => {
              setAmountInput(v.replace(/\D/g, ''));
            }}
            placeholder="مبلغ دلخواه (تومان)"
          />
          <Button
            variant="filled"
            loading={busy}
            onClick={() => {
              if (topupModal) void handleCreateOrder(topupModal);
            }}
          >
            {topupModal === 'ton' ? 'صدور فاکتور TON' : 'صدور فاکتور با مبلغ یکتا'}
          </Button>
        </div>
      </Sheet>

      {/* ── Order / Invoice Payment Modal ── */}
      <Sheet
        open={activeOrder !== null}
        onOpenChange={(open) => {
          if (!open) setActiveOrder(null);
        }}
        title={activeOrder ? `فاکتور ${activeOrder.code}` : 'جزئیات فاکتور'}
        closeButton
        handle
      >
        {activeOrder ? (
          <div className="stack" style={{ padding: 16 }}>
            <div className="row-between">
              <span className="text-secondary" style={{ fontSize: 12 }}>
                وضعیت سفارش
              </span>
              <span className={activeOrder.status === 'PAID' ? 'badge-accent' : 'tip-badge'}>
                {ORDER_STATUS_LABEL[activeOrder.status] ?? activeOrder.status}
              </span>
            </div>

            {activeOrder.gateway === 'CARD_TO_CARD' ? (
              <div className="stack" style={{ fontSize: 13 }}>
                <GlassCard className="row-between">
                  <span>مبلغ دقیق یکتا:</span>
                  <button
                    type="button"
                    className="preset-chip"
                    onClick={() => {
                      copy(String(activeOrder.uniqueToman ?? activeOrder.baseToman), 'مبلغ یکتا');
                    }}
                  >
                    <Copy size={12} />{' '}
                    {toPersianDigits(
                      (activeOrder.uniqueToman ?? activeOrder.baseToman).toLocaleString('en-US'),
                    )}{' '}
                    تومان
                  </button>
                </GlassCard>
                {cardInfo ? (
                  <GlassCard className="stack">
                    <div className="text-secondary" style={{ fontSize: 12 }}>
                      {cardInfo.bankName ?? 'کارت بانکی'} • {cardInfo.cardHolder ?? ''}
                    </div>
                    <button
                      type="button"
                      className="preset-chip mono-code"
                      onClick={() => {
                        copy(cardInfo.cardNumber, 'شماره کارت');
                      }}
                    >
                      {cardInfo.cardNumber}
                    </button>
                  </GlassCard>
                ) : null}
                <p className="text-secondary" style={{ margin: 0, fontSize: 12, lineHeight: 1.7 }}>
                  حتماً همین مبلغ دقیق را واریز کن؛ پس از ثبت پیامک بانکی به‌صورت خودکار تایید و کیف
                  پولت شارژ می‌شود.
                </p>
              </div>
            ) : (
              <div className="stack" style={{ fontSize: 13 }}>
                <GlassCard className="row-between">
                  <span>مقدار قابل پرداخت:</span>
                  <strong className="mono-code" style={{ flex: 'none' }}>
                    {activeOrder.expectedTon} TON
                  </strong>
                </GlassCard>
                <GlassCard className="row-between">
                  <span>Memo (اجباری):</span>
                  <button
                    type="button"
                    className="preset-chip mono-code"
                    style={{ flex: 'none' }}
                    onClick={() => {
                      copy(activeOrder.memo ?? '', 'Memo');
                    }}
                  >
                    {activeOrder.memo}
                  </button>
                </GlassCard>
                {activeOrder.tonAddress ? (
                  <GlassCard className="stack">
                    <span className="text-secondary" style={{ fontSize: 12 }}>
                      آدرس کیف پول TON:
                    </span>
                    <button
                      type="button"
                      className="preset-chip mono-code"
                      onClick={() => {
                        copy(activeOrder.tonAddress ?? '', 'آدرس TON');
                      }}
                    >
                      {activeOrder.tonAddress}
                    </button>
                  </GlassCard>
                ) : null}
                {activeOrder.status === 'PENDING' ? (
                  <Button
                    variant="filled"
                    loading={busy}
                    icon={<RefreshCw size={14} />}
                    onClick={() => {
                      setBusy(true);
                      setError(null);
                      void apiClient
                        .verifyTonOrder(activeOrder.id)
                        .then((res) => {
                          setFeedback(
                            res.status === 'PAID'
                              ? 'واریز TON تایید و کیف پول شارژ شد!'
                              : 'هنوز تراکنشی روی شبکه TON شناسایی نشد.',
                          );
                          if (res.status === 'PAID') setActiveOrder(null);
                          return load();
                        })
                        .catch(() => {
                          setError('بررسی تراکنش TON ناموفق بود؛ کمی بعد دوباره تلاش کن.');
                        })
                        .finally(() => {
                          setBusy(false);
                        });
                    }}
                  >
                    بررسی واریز TON
                  </Button>
                ) : null}
              </div>
            )}
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
