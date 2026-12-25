import { toPersianDigits } from '@sayeh/shared';
import { Button, Input, Sheet, Switch } from 'glisse';
import { FileText, LifeBuoy, Plus, ShieldCheck, Ticket, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { apiClient } from '../api/client';
import type { AutoModRules, DynamicCopyConfig, PromoCodeItem, SupportTicketItem } from '../types';
import { EmptyState, formatPersianDate, GlassCard, SectionHeader } from './UiPrimitives';

export function AdminPromosSection({
  promos,
  onReload,
  onNotify,
}: {
  promos: PromoCodeItem[];
  onReload: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [code, setCode] = useState('');
  const [rewardType, setRewardType] = useState<'CREDITS' | 'PRO_DAYS' | 'EXTRA_LINKS'>('CREDITS');
  const [rewardValue, setRewardValue] = useState('50');
  const [maxUses, setMaxUses] = useState('100');
  const [open, setOpen] = useState(false);

  return (
    <div className="stack">
      <SectionHeader
        title="کدهای تخفیف و هدیه (Promo)"
        trailing={
          <Button
            size="sm"
            variant="filled"
            icon={<Plus size={14} />}
            onClick={() => {
              setOpen(true);
            }}
          >
            کد جدید
          </Button>
        }
      />
      <Sheet open={open} onOpenChange={setOpen} title="ساخت کد هدیه و تخفیف" closeButton handle>
        <div className="stack" style={{ padding: 16 }}>
          <Input value={code} onValueChange={setCode} placeholder="کد (مثلاً: SAYEH50)" />
          <div className="chip-scroll">
            {(
              [
                ['CREDITS', 'امتیاز Stars'],
                ['PRO_DAYS', 'روز اشتراک Pro'],
                ['EXTRA_LINKS', 'لینک اضافه'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`preset-chip ${rewardType === id ? 'theme-swatch--active' : ''}`}
                onClick={() => {
                  setRewardType(id);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="health-grid">
            <Input value={rewardValue} onValueChange={setRewardValue} placeholder="مقدار جایزه" />
            <Input value={maxUses} onValueChange={setMaxUses} placeholder="سقف استفاده" />
          </div>
          <Button
            variant="filled"
            icon={<Ticket size={14} />}
            disabled={!code.trim()}
            onClick={() => {
              void apiClient
                .createAdminPromo({
                  code: code.trim(),
                  rewardType,
                  rewardValue: Math.max(1, Number(rewardValue) || 1),
                  maxUses: Number(maxUses) > 0 ? Number(maxUses) : null,
                })
                .then(() => {
                  setCode('');
                  setOpen(false);
                  onNotify('کد هدیه ساخته شد.');
                  return onReload();
                });
            }}
          >
            ساخت کد هدیه
          </Button>
        </div>
      </Sheet>

      {promos.length === 0 ? (
        <EmptyState title="هنوز کد هدیه‌ای ساخته نشده است." />
      ) : (
        promos.map((p) => (
          <GlassCard key={p.id} className="row-between">
            <div>
              <div className="row">
                <strong className="mono-code">{p.code}</strong>
                <span className="tag-badge">
                  {toPersianDigits(p.rewardValue)} {p.rewardType}
                </span>
              </div>
              <div className="text-secondary" style={{ fontSize: 11 }}>
                استفاده: {toPersianDigits(p.usedCount)} /{' '}
                {p.maxUses ? toPersianDigits(p.maxUses) : '∞'}
              </div>
            </div>
            <div className="row">
              <Switch
                checked={p.isActive}
                aria-label={p.code}
                onCheckedChange={() => {
                  void apiClient.toggleAdminPromo(p.id).then(onReload);
                }}
              />
              <Button
                size="sm"
                destructive
                icon={<Trash2 size={13} />}
                onClick={() => {
                  void apiClient.deleteAdminPromo(p.id).then(onReload);
                }}
              />
            </div>
          </GlassCard>
        ))
      )}
    </div>
  );
}

export function AdminTicketsSection({
  tickets,
  onReload,
  onNotify,
}: {
  tickets: SupportTicketItem[];
  onReload: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  return (
    <div className="stack">
      <SectionHeader
        title={`تیکت‌های پشتیبانی (${toPersianDigits(tickets.length)})`}
        trailing={<LifeBuoy size={15} className="text-accent" />}
      />
      {tickets.length === 0 ? (
        <EmptyState title="هیچ تیکت پشتیبانی ثبت نشده است." />
      ) : (
        tickets.map((t) => (
          <GlassCard key={t.id} className="stack">
            <div className="row-between">
              <strong>{t.subject}</strong>
              <span className="badge-accent">{t.status}</span>
            </div>
            <div className="text-muted" style={{ fontSize: 11 }}>
              {t.userLabel} • {formatPersianDate(t.createdAt)}
            </div>
            <p className="msg-body" style={{ margin: 0 }}>
              {t.message}
            </p>
            {t.reply ? (
              <div className="text-accent" style={{ fontSize: 12 }}>
                پاسخ ادمین: {t.reply}
              </div>
            ) : (
              <div className="row">
                <Input
                  value={drafts[t.id] ?? ''}
                  onValueChange={(v) => {
                    setDrafts((prev) => ({ ...prev, [t.id]: v }));
                  }}
                  placeholder="پاسخ پشتیبانی..."
                  style={{ flex: 1 }}
                />
                <Button
                  size="sm"
                  variant="filled"
                  disabled={!(drafts[t.id] ?? '').trim()}
                  onClick={() => {
                    void apiClient
                      .replyAdminTicket(t.id, (drafts[t.id] ?? '').trim(), true)
                      .then(() => {
                        onNotify('پاسخ تیکت ارسال و بسته شد.');
                        return onReload();
                      });
                  }}
                >
                  ارسال
                </Button>
              </div>
            )}
          </GlassCard>
        ))
      )}
    </div>
  );
}

export function AdminAutoModSection({
  rules,
  onChange,
  onNotify,
}: {
  rules: AutoModRules;
  onChange: (next: AutoModRules) => void;
  onNotify: (msg: string) => void;
}) {
  const [wordsText, setWordsText] = useState(rules.globalBannedWords.join('، '));

  return (
    <div className="stack">
      <SectionHeader
        title={
          <span className="row" style={{ gap: 6 }}>
            <ShieldCheck size={15} className="text-accent" />
            <span>قوانین خودکار ضداسپم (Auto-Mod)</span>
          </span>
        }
      />
      <GlassCard className="stack">
        <div className="row-between">
          <strong style={{ fontSize: 13 }}>فعال‌سازی فیلتر سراسری</strong>
          <Switch
            checked={rules.enabled}
            aria-label="Auto-Mod"
            onCheckedChange={(checked) => {
              onChange({ ...rules, enabled: checked });
            }}
          />
        </div>
        <div className="row-between">
          <strong style={{ fontSize: 13 }}>مسدودسازی الگوهای فیشینگ</strong>
          <Switch
            checked={rules.blockPhishingPatterns}
            aria-label="فیشینگ"
            onCheckedChange={(checked) => {
              onChange({ ...rules, blockPhishingPatterns: checked });
            }}
          />
        </div>
        <div className="stack" style={{ gap: 4 }}>
          <label className="text-secondary" style={{ fontSize: 11 }}>
            سقف ارسال روزانه هر فرستنده
          </label>
          <Input
            value={String(rules.maxDailyMessagesPerSender)}
            onValueChange={(v) => {
              onChange({
                ...rules,
                maxDailyMessagesPerSender: Math.max(5, Number(v) || 120),
              });
            }}
            placeholder="120"
          />
        </div>
        <textarea
          className="field-textarea"
          placeholder="کلمات ممنوعه سراسری (با کاما جدا کن)..."
          value={wordsText}
          onChange={(e) => {
            setWordsText(e.target.value);
          }}
        />
        <Button
          variant="filled"
          onClick={() => {
            const globalBannedWords = wordsText
              .split(/[،,]/)
              .map((w) => w.trim())
              .filter((w) => w.length > 0);
            void apiClient.patchAdminAutoMod({ ...rules, globalBannedWords }).then((saved) => {
              onChange(saved);
              onNotify('قوانین ضداسپم سراسری ذخیره شد.');
            });
          }}
        >
          ذخیره قوانین Auto-Mod
        </Button>
      </GlassCard>
    </div>
  );
}

export function AdminCmsSection({
  copy,
  onChange,
  onNotify,
}: {
  copy: DynamicCopyConfig;
  onChange: (next: DynamicCopyConfig) => void;
  onNotify: (msg: string) => void;
}) {
  return (
    <div className="stack">
      <SectionHeader
        title={
          <span className="row" style={{ gap: 6 }}>
            <FileText size={15} className="text-accent" />
            <span>ویرایش متن‌های بات (CMS)</span>
          </span>
        }
      />
      <GlassCard className="stack">
        <label style={{ fontSize: 12 }} className="text-secondary">
          متن خوش‌آمد (/start)
        </label>
        <textarea
          className="field-textarea"
          value={copy.welcomeText}
          onChange={(e) => {
            onChange({ ...copy, welcomeText: e.target.value });
          }}
        />
        <label style={{ fontSize: 12 }} className="text-secondary">
          متن راهنما
        </label>
        <textarea
          className="field-textarea"
          value={copy.helpText}
          onChange={(e) => {
            onChange({ ...copy, helpText: e.target.value });
          }}
        />
        <label style={{ fontSize: 12 }} className="text-secondary">
          قوانین استفاده
        </label>
        <textarea
          className="field-textarea"
          value={copy.rulesText}
          onChange={(e) => {
            onChange({ ...copy, rulesText: e.target.value });
          }}
        />
        <Button
          variant="filled"
          onClick={() => {
            void apiClient.patchAdminCms(copy).then((saved) => {
              onChange(saved);
              onNotify('متن‌های پویای بات ذخیره شد.');
            });
          }}
        >
          ذخیره متن‌ها
        </Button>
      </GlassCard>
    </div>
  );
}

export { AdminTenantsSection } from './admin/AdminTenantsSection';
