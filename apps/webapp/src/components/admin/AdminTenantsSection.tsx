import { toPersianDigits } from '@sayeh/shared';
import { Button, Input } from 'glisse';
import { Bot, Check, Pause, Star, XCircle } from 'lucide-react';
import { useState } from 'react';
import { apiClient } from '../../api/client';
import type { TenantBotItem } from '../../types';
import { EmptyState, GlassCard, SectionHeader } from '../UiPrimitives';

const TENANT_STATUS_LABEL: Record<string, string> = {
  PENDING_APPROVAL: 'در انتظار تایید',
  ACTIVE: 'فعال',
  REJECTED: 'ردشده',
  SUSPENDED: 'معلق',
};

export function AdminTenantsSection({
  tenants,
  onReload,
  onNotify,
}: {
  tenants: TenantBotItem[];
  onReload: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [filter, setFilter] = useState<'ALL' | 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED'>('ALL');
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});

  const visible = filter === 'ALL' ? tenants : tenants.filter((t) => t.status === filter);
  const pendingCount = tenants.filter((t) => t.status === 'PENDING_APPROVAL').length;

  return (
    <div className="stack">
      <SectionHeader
        title={`ربات‌های متصل (${toPersianDigits(pendingCount)} منتظر تایید)`}
        trailing={<Bot size={16} className="text-accent" />}
      />

      <div className="folder-strip">
        {(
          [
            ['ALL', 'همه'],
            ['PENDING_APPROVAL', 'در انتظار تایید'],
            ['ACTIVE', 'فعال'],
            ['SUSPENDED', 'معلق'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`filter-pill ${filter === id ? 'filter-pill--active' : ''}`}
            onClick={() => {
              setFilter(id);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState title="رباتی در این وضعیت پیدا نشد." />
      ) : (
        visible.map((t) => (
          <GlassCard key={t.id} className="stack">
            <div className="row-between">
              <div>
                <strong>{t.displayName}</strong>
                <div className="mono-code">
                  <span className="handle-ltr">@{t.username ?? 'bot'}</span> • {t.maskedToken}
                </div>
                <div className="text-muted row" style={{ fontSize: 11, gap: 4 }}>
                  <span>
                    مالک: {t.ownerLabel ?? t.ownerId} • پلن: {t.plan} (
                    {toPersianDigits(t.monthlyPriceStars)}
                  </span>
                  <Star size={10} fill="currentColor" />
                  <span>/ ماه)</span>
                </div>
              </div>
              <span
                className={
                  t.status === 'ACTIVE'
                    ? 'badge-accent'
                    : t.status === 'PENDING_APPROVAL'
                      ? 'tip-badge'
                      : 'spam-badge'
                }
              >
                {TENANT_STATUS_LABEL[t.status] ?? t.status}
              </span>
            </div>

            {t.status === 'PENDING_APPROVAL' || t.status === 'ACTIVE' ? (
              <Input
                value={reasonDrafts[t.id] ?? ''}
                onValueChange={(v) => {
                  setReasonDrafts((prev) => ({ ...prev, [t.id]: v }));
                }}
                placeholder="دلیل رد یا تعلیق (اختیاری)..."
              />
            ) : null}

            <div className="row">
              {t.status !== 'ACTIVE' ? (
                <Button
                  size="sm"
                  variant="filled"
                  icon={<Check size={13} />}
                  onClick={() => {
                    void apiClient
                      .reviewAdminTenant(t.id, { action: 'approve' })
                      .then(() => {
                        onNotify(`ربات «${t.displayName}» تایید و فعال شد.`);
                        return onReload();
                      })
                      .catch(() => {
                        onNotify('تایید ربات ناموفق بود.');
                      });
                  }}
                >
                  تایید و فعال‌سازی
                </Button>
              ) : null}
              {t.status === 'PENDING_APPROVAL' ? (
                <Button
                  size="sm"
                  destructive
                  icon={<XCircle size={13} />}
                  onClick={() => {
                    void apiClient
                      .reviewAdminTenant(t.id, {
                        action: 'reject',
                        ...(reasonDrafts[t.id] ? { reason: reasonDrafts[t.id] } : {}),
                      })
                      .then(() => {
                        onNotify(`درخواست ربات «${t.displayName}» رد شد.`);
                        return onReload();
                      })
                      .catch(() => {
                        onNotify('رد درخواست ناموفق بود.');
                      });
                  }}
                >
                  رد درخواست
                </Button>
              ) : null}
              {t.status === 'ACTIVE' ? (
                <Button
                  size="sm"
                  destructive
                  icon={<Pause size={13} />}
                  onClick={() => {
                    void apiClient
                      .reviewAdminTenant(t.id, {
                        action: 'suspend',
                        ...(reasonDrafts[t.id] ? { reason: reasonDrafts[t.id] } : {}),
                      })
                      .then(() => {
                        onNotify(`ربات «${t.displayName}» معلق (Kill-Switch) شد.`);
                        return onReload();
                      })
                      .catch(() => {
                        onNotify('تعلیق ربات ناموفق بود.');
                      });
                  }}
                >
                  تعلیق آنی
                </Button>
              ) : null}
            </div>
          </GlassCard>
        ))
      )}
    </div>
  );
}
