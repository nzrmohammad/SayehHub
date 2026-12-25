import {
  BROADCAST_SEGMENTS,
  type BroadcastSegment,
  type FeatureFlags,
  toPersianDigits,
} from '@sayeh/shared';
import { Button, Input, SearchField, Sheet, Switch } from 'glisse';
import {
  Activity,
  Download,
  Megaphone,
  Pause,
  Play,
  Plus,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import { apiClient } from '../../api/client';
import type {
  AuditLogItem,
  BroadcastItem,
  PromoCodeItem,
  SponsorChannelItem,
  SupportTicketItem,
  SystemHealth,
} from '../../types';
import { AdminPromosSection, AdminTicketsSection } from '../AdminOpsExtras';
import { EmptyState, formatPersianDate, GlassCard, SectionHeader, StatTile } from '../UiPrimitives';

export type OpsSection = 'broadcast' | 'promos' | 'tickets' | 'sponsors' | 'health' | 'audit';

export interface AdminOpsTabProps {
  opsSection: OpsSection;
  setOpsSection: (s: OpsSection) => void;
  promos: PromoCodeItem[];
  tickets: SupportTicketItem[];
  broadcasts: BroadcastItem[];
  broadcastSegment: BroadcastSegment;
  setBroadcastSegment: (s: BroadcastSegment) => void;
  broadcastText: string;
  setBroadcastText: (v: string) => void;
  broadcastModalOpen: boolean;
  setBroadcastModalOpen: (v: boolean) => void;
  busy: boolean;
  handleBroadcast: () => Promise<void>;
  handleTestBroadcast: () => Promise<void>;
  flags: FeatureFlags | null;
  setFlags: (f: FeatureFlags) => void;
  sponsors: SponsorChannelItem[];
  sponsorModalOpen: boolean;
  setSponsorModalOpen: (v: boolean) => void;
  newSponsorTitle: string;
  setNewSponsorTitle: (v: string) => void;
  newSponsorUser: string;
  setNewSponsorUser: (v: string) => void;
  newSponsorMaxJoins: string;
  setNewSponsorMaxJoins: (v: string) => void;
  health: SystemHealth | null;
  setHealth: (h: SystemHealth) => void;
  auditLogs: AuditLogItem[];
  auditQuery: string;
  setAuditQuery: (v: string) => void;
  handleExportAuditCsv: () => void;
  setFeedback: (msg: string) => void;
  loadAll: () => Promise<void>;
}

export function AdminOpsTab(p: AdminOpsTabProps) {
  const {
    opsSection,
    setOpsSection,
    promos,
    tickets,
    broadcasts,
    broadcastSegment,
    setBroadcastSegment,
    broadcastText,
    setBroadcastText,
    broadcastModalOpen,
    setBroadcastModalOpen,
    busy,
    handleBroadcast,
    handleTestBroadcast,
    flags,
    setFlags,
    sponsors,
    sponsorModalOpen,
    setSponsorModalOpen,
    newSponsorTitle,
    setNewSponsorTitle,
    newSponsorUser,
    setNewSponsorUser,
    newSponsorMaxJoins,
    setNewSponsorMaxJoins,
    health,
    setHealth,
    auditLogs,
    auditQuery,
    setAuditQuery,
    handleExportAuditCsv,
    setFeedback,
    loadAll,
  } = p;

  return (
    <div className="stack">
      <div className="chip-wrap">
        {(
          [
            ['broadcast', 'ارسال'],
            ['promos', 'کد هدیه'],
            ['tickets', 'تیکت‌ها'],
            ['sponsors', 'اسپانسر'],
            ['health', 'سلامت'],
            ['audit', 'لاگ‌ها'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`filter-pill ${opsSection === id ? 'filter-pill--active' : ''}`}
            onClick={() => {
              setOpsSection(id);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {opsSection === 'promos' ? (
        <AdminPromosSection
          promos={promos}
          onReload={loadAll}
          onNotify={(msg) => {
            setFeedback(msg);
          }}
        />
      ) : null}

      {opsSection === 'tickets' ? (
        <AdminTicketsSection
          tickets={tickets}
          onReload={loadAll}
          onNotify={(msg) => {
            setFeedback(msg);
          }}
        />
      ) : null}

      {opsSection === 'broadcast' ? (
        <div className="stack">
          <SectionHeader
            title="ارسال همگانی هدفمند"
            trailing={
              <Button
                size="sm"
                variant="filled"
                icon={<Megaphone size={14} />}
                onClick={() => {
                  setBroadcastModalOpen(true);
                }}
              >
                ارسال جدید
              </Button>
            }
          />
          <Sheet
            open={broadcastModalOpen}
            onOpenChange={setBroadcastModalOpen}
            title="ایجاد ارسال همگانی هدفمند"
            closeButton
            handle
          >
            <div className="stack" style={{ padding: 16 }}>
              <div className="chip-scroll">
                {BROADCAST_SEGMENTS.map((seg) => (
                  <button
                    key={seg.id}
                    type="button"
                    className={`preset-chip ${broadcastSegment === seg.id ? 'theme-swatch--active' : ''}`}
                    onClick={() => {
                      setBroadcastSegment(seg.id);
                    }}
                  >
                    {seg.label}
                  </button>
                ))}
              </div>
              <textarea
                className="field-textarea"
                placeholder="متن پیام همگانی برای مخاطبان انتخاب‌شده..."
                value={broadcastText}
                onChange={(e) => {
                  setBroadcastText(e.target.value);
                }}
              />
              <div className="row">
                <Button
                  variant="filled"
                  icon={<Megaphone size={15} />}
                  loading={busy}
                  disabled={!broadcastText.trim()}
                  onClick={() => {
                    void handleBroadcast().then(() => {
                      setBroadcastModalOpen(false);
                    });
                  }}
                >
                  شروع ارسال
                </Button>
                <Button
                  variant="glass"
                  icon={<Send size={14} />}
                  loading={busy}
                  disabled={!broadcastText.trim()}
                  onClick={() => {
                    void handleTestBroadcast();
                  }}
                >
                  تست به خودم
                </Button>
              </div>
            </div>
          </Sheet>

          <SectionHeader title="تاریخچه ارسال‌های همگانی" />
          {broadcasts.length === 0 ? (
            <EmptyState title="هنوز پیام همگانی ثبت نشده است." />
          ) : (
            broadcasts.map((bc) => (
              <GlassCard key={bc.id} className="stack">
                <div className="row-between">
                  <div className="row">
                    <span className="badge-accent">{bc.status}</span>
                    <span className="tag-badge">{bc.segment}</span>
                  </div>
                  <span className="text-muted" style={{ fontSize: 12 }}>
                    {toPersianDigits(bc.sentCount)} / {toPersianDigits(bc.totalCount)}
                  </span>
                </div>
                <p className="msg-body">{bc.text}</p>
                {bc.status === 'RUNNING' || bc.status === 'PAUSED' ? (
                  <div className="row">
                    <Button
                      size="sm"
                      variant="glass"
                      icon={bc.status === 'RUNNING' ? <Pause size={13} /> : <Play size={13} />}
                      onClick={() => {
                        const next = bc.status === 'RUNNING' ? 'PAUSED' : 'RUNNING';
                        void apiClient.setBroadcastStatus(bc.id, next).then(loadAll);
                      }}
                    >
                      {bc.status === 'RUNNING' ? 'مکث' : 'ادامه'}
                    </Button>
                    <Button
                      size="sm"
                      destructive
                      icon={<XCircle size={13} />}
                      onClick={() => {
                        void apiClient.setBroadcastStatus(bc.id, 'CANCELLED').then(loadAll);
                      }}
                    >
                      لغو
                    </Button>
                  </div>
                ) : null}
              </GlassCard>
            ))
          )}
        </div>
      ) : null}

      {opsSection === 'sponsors' ? (
        <div className="stack">
          <SectionHeader
            title="کانال‌های اسپانسر (عضویت اجباری)"
            trailing={
              <Button
                size="sm"
                variant="filled"
                icon={<Plus size={14} />}
                onClick={() => {
                  setSponsorModalOpen(true);
                }}
              >
                افزودن کانال
              </Button>
            }
          />
          {flags ? (
            <GlassCard className="row-between">
              <div>
                <strong style={{ fontSize: 13 }}>فعال‌سازی عضویت اجباری</strong>
                <div className="text-secondary" style={{ fontSize: 11 }}>
                  کاربران دارای اشتراک Sayeh Pro خودکار معاف می‌شوند.
                </div>
              </div>
              <Switch
                checked={flags.requireSponsorJoin}
                aria-label="عضویت اجباری اسپانسر"
                onCheckedChange={(checked) => {
                  void apiClient
                    .setAdminConfig({ featureFlags: { requireSponsorJoin: checked } })
                    .then((res) => {
                      setFlags(res.featureFlags);
                      setFeedback(
                        checked ? 'عضویت اجباری اسپانسر فعال شد.' : 'عضویت اجباری خاموش شد.',
                      );
                    });
                }}
              />
            </GlassCard>
          ) : null}

          <Sheet
            open={sponsorModalOpen}
            onOpenChange={setSponsorModalOpen}
            title="افزودن کانال اسپانسر"
            closeButton
            handle
          >
            <div className="stack" style={{ padding: 16 }}>
              <Input
                value={newSponsorTitle}
                onValueChange={setNewSponsorTitle}
                placeholder="عنوان کانال (مثلاً: کانال رسمی سایه)"
              />
              <Input
                value={newSponsorUser}
                onValueChange={setNewSponsorUser}
                placeholder="یوزرنیم بدون @"
              />
              <Input
                value={newSponsorMaxJoins}
                onValueChange={setNewSponsorMaxJoins}
                placeholder="سقف عضو (اختیاری)"
              />
              <Button
                variant="filled"
                icon={<Plus size={14} />}
                disabled={!newSponsorTitle.trim() || !newSponsorUser.trim()}
                onClick={() => {
                  void apiClient
                    .createAdminSponsor({
                      title: newSponsorTitle.trim(),
                      username: newSponsorUser.trim(),
                      maxJoins: Number(newSponsorMaxJoins) > 0 ? Number(newSponsorMaxJoins) : null,
                    })
                    .then(() => {
                      setNewSponsorTitle('');
                      setNewSponsorUser('');
                      setNewSponsorMaxJoins('');
                      setSponsorModalOpen(false);
                      setFeedback('کانال اسپانسر اضافه شد.');
                      return loadAll();
                    });
                }}
              >
                ثبت کانال اسپانسر
              </Button>
            </div>
          </Sheet>

          {sponsors.length === 0 ? (
            <EmptyState title="هنوز کانال اسپانسری ثبت نشده است." />
          ) : (
            sponsors.map((ch) => (
              <GlassCard key={ch.id} className="row-between">
                <div>
                  <strong>{ch.title}</strong>
                  <div className="mono-code handle-ltr">@{ch.username}</div>
                </div>
                <div className="row">
                  <Switch
                    checked={ch.isActive}
                    aria-label={ch.title}
                    onCheckedChange={() => {
                      void apiClient
                        .toggleAdminSponsor(ch.id)
                        .then(loadAll)
                        .catch(() => undefined);
                    }}
                  />
                  <Button
                    size="sm"
                    destructive
                    icon={<Trash2 size={13} />}
                    onClick={() => {
                      void apiClient
                        .deleteAdminSponsor(ch.id)
                        .then(loadAll)
                        .catch(() => undefined);
                    }}
                  />
                </div>
              </GlassCard>
            ))
          )}
        </div>
      ) : null}

      {opsSection === 'health' && health ? (
        <div className="stack">
          <SectionHeader
            title="وضعیت زنده سرور و سیستم"
            trailing={
              <Button
                size="sm"
                variant="glass"
                icon={<Activity size={13} />}
                onClick={() => {
                  void apiClient.getAdminHealth().then(setHealth);
                }}
              >
                به‌روزرسانی
              </Button>
            }
          />
          <GlassCard className="stack">
            <div className="poll-bar-wrap">
              <div className="row-between" style={{ fontSize: 12 }}>
                <strong>رم مصرفی سرور (Server RAM)</strong>
                <span>
                  {toPersianDigits(health.serverRamUsedMb)} /{' '}
                  {toPersianDigits(health.serverRamTotalMb)} MB (
                  {toPersianDigits(health.serverRamPercent)}٪)
                </span>
              </div>
              <div className="poll-bar-track">
                <div
                  className="poll-bar-fill"
                  style={{ width: `${String(health.serverRamPercent)}%` }}
                />
              </div>
            </div>
            <div className="row-between text-secondary" style={{ fontSize: 12 }}>
              <span className="handle-ltr">
                CPU: {toPersianDigits(health.cpuCores)} cores • Load:{' '}
                {toPersianDigits(health.cpuLoad1m)}
              </span>
              <span className="mono-code" style={{ textAlign: 'left', flex: 'none' }}>
                {health.platform}
              </span>
            </div>
          </GlassCard>
          <div className="health-grid">
            <StatTile label="تاخیر PostgreSQL (ms)" value={health.dbLatencyMs} accent />
            <StatTile label="رم پروسس Node (MB)" value={health.memoryRssMb} />
            <StatTile label="حافظه Heap (MB)" value={health.memoryHeapMb} />
            <StatTile label="آپتایم (دقیقه)" value={Math.floor(health.uptimeSeconds / 60)} />
            <StatTile label="ربات‌های متصل فعال" value={health.activeTenantBots} accent />
            <StatTile label="ربات‌های منتظر تایید" value={health.pendingTenantBots} />
            <StatTile label="ارسال همگانی فعال" value={health.runningBroadcasts} />
            <StatTile label="صف زمان‌بندی کانال" value={health.pendingScheduledPosts} />
            <StatTile label="خطای 403 (ساعت اخیر)" value={health.lastHourErrors403} />
            <StatTile label="خطای 429 (ساعت اخیر)" value={health.lastHourErrors429} />
          </div>
        </div>
      ) : null}

      {opsSection === 'audit' ? (
        <div className="stack">
          <SectionHeader
            title="سابقه اقدامات ادمین (AuditLog)"
            trailing={
              <Button
                size="sm"
                variant="glass"
                icon={<Download size={13} />}
                onClick={handleExportAuditCsv}
              >
                خروجی CSV
              </Button>
            }
          />
          <SearchField
            value={auditQuery}
            onValueChange={setAuditQuery}
            placeholder="جستجو در اکشن یا آیدی هدف..."
            aria-label="جستجوی لاگ"
          />
          {auditLogs.length === 0 ? (
            <EmptyState title="لاگی پیدا نشد." />
          ) : (
            <GlassCard className="stack">
              {auditLogs.map((log) => (
                <div key={log.id} className="row-between" style={{ fontSize: 12 }}>
                  <div>
                    <span className="mono-code">{log.action}</span>
                    <div className="text-muted" style={{ fontSize: 11 }}>
                      {log.targetType}: {log.targetId}
                    </div>
                  </div>
                  <span className="text-muted">{formatPersianDate(log.createdAt)}</span>
                </div>
              ))}
            </GlassCard>
          )}
        </div>
      ) : null}
    </div>
  );
}
