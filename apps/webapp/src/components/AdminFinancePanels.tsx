import { toPersianDigits } from '@sayeh/shared';
import { Button, Input, Sheet, Switch } from 'glisse';
import { CreditCard, Package, Plus, ShieldCheck, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { apiClient } from '../api/client';
import type { PaymentGatewayConfig, StorePackageItem } from '../types';
import { EmptyState, GlassCard, SectionHeader } from './UiPrimitives';

export function AdminPackagesSection({
  packages,
  onReload,
  onNotify,
}: {
  packages: StorePackageItem[];
  onReload: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<StorePackageItem['category']>('USER_PERK');
  const [priceStars, setPriceStars] = useState('100');
  const [priceToman, setPriceToman] = useState('199000');
  const [durationDays, setDurationDays] = useState('30');
  const [open, setOpen] = useState(false);

  return (
    <div className="stack">
      <SectionHeader
        title="تعریف بسته‌ها و قیمت‌گذاری"
        trailing={
          <Button
            size="sm"
            variant="filled"
            icon={<Plus size={14} />}
            onClick={() => {
              setOpen(true);
            }}
          >
            بسته جدید
          </Button>
        }
      />
      <Sheet open={open} onOpenChange={setOpen} title="افزودن بسته و قیمت‌گذاری" closeButton handle>
        <div className="stack" style={{ padding: 16 }}>
          <div className="chip-scroll">
            {(
              [
                ['USER_PERK', 'مزایای کاربر'],
                ['TENANT_PLAN', 'پلن ربات اختصاصی'],
                ['CREDIT_PACK', 'بسته شارژ'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`preset-chip ${category === id ? 'theme-swatch--active' : ''}`}
                onClick={() => {
                  setCategory(id);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="health-grid">
            <Input value={title} onValueChange={setTitle} placeholder="نام بسته" />
            <Input value={code} onValueChange={setCode} placeholder="کد یکتا (مثلاً pro_90d)" />
          </div>
          <Input
            value={description}
            onValueChange={setDescription}
            placeholder="توضیح کوتاه بسته"
          />
          <div className="health-grid">
            <div className="stack" style={{ gap: 4 }}>
              <label className="text-secondary" style={{ fontSize: 11 }}>
                قیمت Stars
              </label>
              <Input value={priceStars} onValueChange={setPriceStars} placeholder="100" />
            </div>
            <div className="stack" style={{ gap: 4 }}>
              <label className="text-secondary" style={{ fontSize: 11 }}>
                قیمت تومان
              </label>
              <Input value={priceToman} onValueChange={setPriceToman} placeholder="199000" />
            </div>
          </div>
          <div className="stack" style={{ gap: 4 }}>
            <label className="text-secondary" style={{ fontSize: 11 }}>
              مدت اعتبار (روز)
            </label>
            <Input value={durationDays} onValueChange={setDurationDays} placeholder="30" />
          </div>
          <Button
            variant="filled"
            icon={<Package size={14} />}
            disabled={!title.trim() || !code.trim()}
            onClick={() => {
              void apiClient
                .upsertAdminPackage({
                  code: code.trim(),
                  title: title.trim(),
                  description: description.trim() || title.trim(),
                  category,
                  priceStars: Number(priceStars) || 0,
                  priceToman: Number(priceToman) || 0,
                  creditReward: 0,
                  durationDays: Number(durationDays) || 30,
                  maxUsers: category === 'TENANT_PLAN' ? 10_000 : 0,
                  bonusLinks: 0,
                  badge: null,
                  isActive: true,
                })
                .then(() => {
                  setTitle('');
                  setCode('');
                  setDescription('');
                  setOpen(false);
                  onNotify('بسته جدید ذخیره شد.');
                  return onReload();
                });
            }}
          >
            ذخیره بسته جدید
          </Button>
        </div>
      </Sheet>

      {packages.length === 0 ? (
        <EmptyState title="بسته‌ای ثبت نشده است." />
      ) : (
        packages.map((pkg) => (
          <GlassCard key={pkg.id} className="row-between">
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                <strong>{pkg.title}</strong>
                <span className="tag-badge">{pkg.category}</span>
              </div>
              <div className="text-secondary row" style={{ fontSize: 11, gap: 4 }}>
                <span className="row" style={{ gap: 3 }}>
                  {toPersianDigits(pkg.priceStars)} <Star size={10} fill="currentColor" />
                </span>
                <span>
                  • {toPersianDigits(pkg.priceToman.toLocaleString('en-US'))} تومان
                  {pkg.durationDays > 0 ? ` • ${toPersianDigits(pkg.durationDays)} روز` : ''}
                </span>
              </div>
            </div>
            <div className="row" style={{ flexShrink: 0, flexWrap: 'nowrap', gap: 8 }}>
              <Switch
                checked={pkg.isActive}
                aria-label={pkg.title}
                onCheckedChange={(checked) => {
                  void apiClient.upsertAdminPackage({ ...pkg, isActive: checked }).then(onReload);
                }}
              />
              <Button
                size="sm"
                destructive
                icon={<Trash2 size={13} />}
                onClick={() => {
                  void apiClient.deleteAdminPackage(pkg.id).then(onReload);
                }}
              />
            </div>
          </GlassCard>
        ))
      )}
    </div>
  );
}

export function AdminGatewaysSection({
  gateways,
  onChange,
  onNotify,
}: {
  gateways: PaymentGatewayConfig;
  onChange: (next: PaymentGatewayConfig) => void;
  onNotify: (msg: string) => void;
}) {
  return (
    <div className="stack">
      <SectionHeader
        title="مدیریت درگاه‌های پرداخت"
        trailing={<CreditCard size={15} className="text-accent" />}
      />
      <GlassCard className="stack">
        <div className="row-between">
          <div>
            <strong style={{ fontSize: 13 }}>Telegram Stars</strong>
            <div className="text-secondary" style={{ fontSize: 11 }}>
              پرداخت رسمی داخل تلگرام
            </div>
          </div>
          <Switch
            checked={gateways.starsEnabled}
            aria-label="Telegram Stars"
            onCheckedChange={(checked) => {
              onChange({ ...gateways, starsEnabled: checked });
            }}
          />
        </div>
        <div className="row-between">
          <div>
            <strong style={{ fontSize: 13 }}>کارت به کارت (مبلغ یکتا + پیامک)</strong>
            <div className="text-secondary" style={{ fontSize: 11 }}>
              تایید خودکار واریزی با وب‌هوک پیامک بانکی
            </div>
          </div>
          <Switch
            checked={gateways.cardEnabled}
            aria-label="کارت به کارت"
            onCheckedChange={(checked) => {
              onChange({ ...gateways, cardEnabled: checked });
            }}
          />
        </div>
        <div className="row-between">
          <div>
            <strong style={{ fontSize: 13 }}>ارز دیجیتال TON (Toncenter)</strong>
            <div className="text-secondary" style={{ fontSize: 11 }}>
              تایید آنچین با Memo یکتا
            </div>
          </div>
          <Switch
            checked={gateways.tonEnabled}
            aria-label="TON"
            onCheckedChange={(checked) => {
              onChange({ ...gateways, tonEnabled: checked });
            }}
          />
        </div>
      </GlassCard>

      <GlassCard className="stack">
        <strong style={{ fontSize: 13 }}>تنظیمات کارت بانکی و نرخ تبدیل</strong>
        <Input
          value={gateways.cardNumber ?? ''}
          onValueChange={(v) => {
            onChange({ ...gateways, cardNumber: v || null });
          }}
          placeholder="شماره کارت (مثلاً 6037-9975-1234-5678)"
        />
        <div className="health-grid">
          <Input
            value={gateways.cardHolder ?? ''}
            onValueChange={(v) => {
              onChange({ ...gateways, cardHolder: v || null });
            }}
            placeholder="نام دارنده کارت"
          />
          <Input
            value={gateways.bankName ?? ''}
            onValueChange={(v) => {
              onChange({ ...gateways, bankName: v || null });
            }}
            placeholder="نام بانک"
          />
        </div>
        <Input
          value={String(gateways.tomanPerCredit)}
          onValueChange={(v) => {
            onChange({ ...gateways, tomanPerCredit: Math.max(100, Number(v) || 2_000) });
          }}
          placeholder="نرخ هر امتیاز به تومان"
        />
        <strong style={{ fontSize: 13, marginTop: 4 }}>تنظیمات کیف پول TON</strong>
        <Input
          value={gateways.tonWalletAddress ?? ''}
          onValueChange={(v) => {
            onChange({ ...gateways, tonWalletAddress: v || null });
          }}
          placeholder="آدرس کیف پول TON"
        />
        <Input
          value={String(gateways.tonRateToman)}
          onValueChange={(v) => {
            onChange({ ...gateways, tonRateToman: Math.max(1_000, Number(v) || 450_000) });
          }}
          placeholder="نرخ هر TON به تومان"
        />
        <div className="row">
          <Button
            variant="filled"
            onClick={() => {
              void apiClient.patchAdminGateways(gateways).then((saved) => {
                onChange(saved);
                onNotify('تنظیمات درگاه‌های پرداخت ذخیره شد.');
              });
            }}
          >
            ذخیره درگاه‌ها
          </Button>
          <Button
            variant="glass"
            onClick={() => {
              void apiClient.getLiveTonRate().then((res) => {
                onChange({ ...gateways, tonRateToman: res.rateToman });
                onNotify(
                  `نرخ ${res.source === 'live' ? 'لحظه‌ای' : 'دستی'} TON دریافت شد: ${toPersianDigits(
                    res.rateToman.toLocaleString('en-US'),
                  )} تومان`,
                );
              });
            }}
          >
            دریافت نرخ لحظه‌ای TON
          </Button>
        </div>
      </GlassCard>

      <SmsParserTesterCard onNotify={onNotify} />
    </div>
  );
}

function SmsParserTesterCard({ onNotify }: { onNotify: (msg: string) => void }) {
  const [sample, setSample] = useState('واریز به حساب مبلغ 1,003,470 ریال');
  const [result, setResult] = useState<string | null>(null);

  return (
    <GlassCard className="stack">
      <strong style={{ fontSize: 13 }}>تست پارسر پیامک بانکی و راهنمای وب‌هوک</strong>
      <span className="text-secondary" style={{ fontSize: 11, lineHeight: 1.7 }}>
        آدرس وب‌هوک: <code className="handle-ltr">/api/webhooks/card-sms</code> با هدر{' '}
        <code className="handle-ltr">X-Sms-Secret</code> و بدنه{' '}
        <code className="handle-ltr">{`{"text":"..."}`}</code>
      </span>
      <textarea
        className="field-textarea"
        value={sample}
        onChange={(e) => {
          setSample(e.target.value);
        }}
        placeholder="متن پیامک واریز بانکی را اینجا پیست کن..."
      />
      <Button
        size="sm"
        variant="glass"
        onClick={() => {
          void apiClient.testAdminSms(sample).then((res) => {
            if (!res.parsed) {
              setResult('این پیامک به‌عنوان واریز بانکی تشخیص داده نشد.');
              return;
            }
            setResult(
              `مبلغ استخراج‌شده: ${toPersianDigits(
                res.parsed.amountToman.toLocaleString('en-US'),
              )} تومان${res.parsed.isRialConverted ? ' (تبدیل از ریال)' : ''}${
                res.matchingOrderCode
                  ? ` • فاکتور مطابق: ${res.matchingOrderCode}`
                  : ' • فاکتور باز مطابق پیدا نشد'
              }`,
            );
            onNotify('تست پارسر پیامک با موفقیت انجام شد.');
          });
        }}
      >
        تست تشخیص مبلغ پیامک
      </Button>
      {result ? (
        <div className="text-accent" style={{ fontSize: 12 }}>
          {result}
        </div>
      ) : null}
    </GlassCard>
  );
}

export function AdminRolesSection({
  roles,
  onReload,
  onNotify,
}: {
  roles: {
    telegramId: string;
    role: 'SUPER_ADMIN' | 'MODERATOR' | 'SUPPORT' | 'FINANCE';
    label: string;
  }[];
  onReload: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [tgId, setTgId] = useState('');
  const [label, setLabel] = useState('');
  const [role, setRole] = useState<'SUPER_ADMIN' | 'MODERATOR' | 'SUPPORT' | 'FINANCE'>(
    'MODERATOR',
  );
  const [open, setOpen] = useState(false);

  return (
    <div className="stack">
      <SectionHeader
        title="نقش‌ها و دسترسی مدیران (RBAC)"
        trailing={
          <Button
            size="sm"
            variant="filled"
            icon={<Plus size={14} />}
            onClick={() => {
              setOpen(true);
            }}
          >
            افزودن مدیر
          </Button>
        }
      />
      <Sheet open={open} onOpenChange={setOpen} title="تخصیص نقش مدیر (RBAC)" closeButton handle>
        <div className="stack" style={{ padding: 16 }}>
          <div className="health-grid">
            <Input value={tgId} onValueChange={setTgId} placeholder="آیدی عددی تلگرام" />
            <Input value={label} onValueChange={setLabel} placeholder="عنوان (مثلاً ناظر شب)" />
          </div>
          <div className="chip-scroll">
            {(['SUPER_ADMIN', 'MODERATOR', 'SUPPORT', 'FINANCE'] as const).map((r) => (
              <button
                key={r}
                type="button"
                className={`preset-chip ${role === r ? 'theme-swatch--active' : ''}`}
                onClick={() => {
                  setRole(r);
                }}
              >
                {r}
              </button>
            ))}
          </div>
          <Button
            variant="filled"
            icon={<ShieldCheck size={14} />}
            disabled={!/^\d{5,15}$/.test(tgId.trim()) || !label.trim()}
            onClick={() => {
              void apiClient
                .upsertAdminRole({ telegramId: tgId.trim(), role, label: label.trim() })
                .then(() => {
                  setTgId('');
                  setLabel('');
                  setOpen(false);
                  onNotify('نقش مدیر ذخیره شد.');
                  return onReload();
                });
            }}
          >
            ثبت نقش مدیر
          </Button>
        </div>
      </Sheet>

      {roles.map((r) => (
        <GlassCard key={r.telegramId} className="row-between">
          <div>
            <strong>{r.label}</strong>
            <div className="mono-code">{r.telegramId}</div>
          </div>
          <div className="row">
            <span className="badge-accent">{r.role}</span>
            <Button
              size="sm"
              destructive
              icon={<Trash2 size={13} />}
              onClick={() => {
                void apiClient.deleteAdminRole(r.telegramId).then(onReload);
              }}
            />
          </div>
        </GlassCard>
      ))}
    </div>
  );
}
