import { AdminOverviewTab } from './components/admin/AdminOverviewTab';
import type { OpsSection } from './components/admin/AdminOpsTab';
import type { SettingsSection } from './components/admin/AdminSettingsTab';
import {
  type BroadcastSegment,
  type FeatureFlags,
  toPersianDigits,
  UI_STRINGS,
} from '@sayeh/shared';
import { TabBar } from 'glisse';
import { ArrowRight, LayoutDashboard, Settings, ShieldAlert, Users, Wrench } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';

const AdminUsersTab = lazy(() =>
  import('./components/admin/AdminUsersTab').then((m) => ({ default: m.AdminUsersTab })),
);
const AdminReportsTab = lazy(() =>
  import('./components/admin/AdminReportsTab').then((m) => ({ default: m.AdminReportsTab })),
);
const AdminOpsTab = lazy(() =>
  import('./components/admin/AdminOpsTab').then((m) => ({ default: m.AdminOpsTab })),
);
const AdminSettingsTab = lazy(() =>
  import('./components/admin/AdminSettingsTab').then((m) => ({ default: m.AdminSettingsTab })),
);
import { apiClient, isPreviewMode } from './api/client';
import { ConfirmDialog } from './components/ConfirmDialog';
import { EmptyState, InlineError, InlineSuccess, LoadingState } from './components/UiPrimitives';
import { useTelegramWebApp } from './hooks/useTelegramWebApp';
import { applyDesignTokens } from './styles/apply-tokens';
import type {
  AdminReportDetail,
  AdminReportSummary,
  AdminStats,
  AdminUserFilter,
  AdminUserItem,
  AdminUserSort,
  AuditLogItem,
  AutoModRules,
  BroadcastItem,
  DailyPoint,
  DynamicCopyConfig,
  FunnelStep,
  LegalCaseRecord,
  PaymentGatewayConfig,
  PromoCodeItem,
  RevenueStats,
  SponsorChannelItem,
  StorePackageItem,
  SupportTicketItem,
  SystemHealth,
  TenantBotItem,
  TopicLogConfig,
} from './types';

type AdminTab = 'overview' | 'users' | 'reports' | 'ops' | 'settings';

export function AdminApp() {
  const { initData, ready, haptic } = useTelegramWebApp();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [opsSection, setOpsSection] = useState<OpsSection>('broadcast');
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('general');
  const [authorized, setAuthorized] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [daily, setDaily] = useState<DailyPoint[]>([]);
  const [reports, setReports] = useState<AdminReportSummary[]>([]);
  const [reportStatusFilter, setReportStatusFilter] = useState<
    'OPEN' | 'ACTION_TAKEN' | 'DISMISSED' | 'ALL'
  >('OPEN');
  const [reportReasonFilter, setReportReasonFilter] = useState<string | undefined>();

  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [userQuery, setUserQuery] = useState('');
  const [userFilter, setUserFilter] = useState<AdminUserFilter>('all');
  const [userSort, setUserSort] = useState<AdminUserSort>('newest');
  const [selectedUser, setSelectedUser] = useState<AdminUserItem | null>(null);

  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [auditQuery, setAuditQuery] = useState('');
  const [broadcasts, setBroadcasts] = useState<BroadcastItem[]>([]);
  const [broadcastSegment, setBroadcastSegment] = useState<BroadcastSegment>('all');
  const [maintenance, setMaintenance] = useState(false);
  const [flags, setFlags] = useState<FeatureFlags | null>(null);
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [sponsors, setSponsors] = useState<SponsorChannelItem[]>([]);
  const [newSponsorUser, setNewSponsorUser] = useState('');
  const [newSponsorTitle, setNewSponsorTitle] = useState('');
  const [newSponsorMaxJoins, setNewSponsorMaxJoins] = useState('');
  const [topics, setTopics] = useState<TopicLogConfig | null>(null);
  const [funnel, setFunnel] = useState<FunnelStep[]>([]);
  const [revenue, setRevenue] = useState<RevenueStats | null>(null);
  const [promos, setPromos] = useState<PromoCodeItem[]>([]);
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [autoMod, setAutoMod] = useState<AutoModRules | null>(null);
  const [cms, setCms] = useState<DynamicCopyConfig | null>(null);
  const [tenants, setTenants] = useState<TenantBotItem[]>([]);
  const [packages, setPackages] = useState<StorePackageItem[]>([]);
  const [gateways, setGateways] = useState<PaymentGatewayConfig | null>(null);
  const [roles, setRoles] = useState<
    {
      telegramId: string;
      role: 'SUPER_ADMIN' | 'MODERATOR' | 'SUPPORT' | 'FINANCE';
      label: string;
    }[]
  >([]);
  const [legalJustification, setLegalJustification] = useState('');
  const [legalRecord, setLegalRecord] = useState<LegalCaseRecord | null>(null);

  const [selectedReport, setSelectedReport] = useState<AdminReportDetail | null>(null);
  const [banTarget, setBanTarget] = useState<AdminUserItem | null>(null);
  const [broadcastText, setBroadcastText] = useState('');
  const [broadcastModalOpen, setBroadcastModalOpen] = useState(false);
  const [sponsorModalOpen, setSponsorModalOpen] = useState(false);

  // Bulk selection state
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [selectedReportIds, setSelectedReportIds] = useState<string[]>([]);

  const strings = UI_STRINGS.fa;
  const preview = isPreviewMode();

  const loadAll = useCallback(async () => {
    try {
      setError(null);
      const [
        sRes,
        dRes,
        rRes,
        uRes,
        aRes,
        cRes,
        bRes,
        hRes,
        spRes,
        tRes,
        fRes,
        revRes,
        prRes,
        tkRes,
        amRes,
        cmsRes,
        tnRes,
        pkgRes,
        gwRes,
        rlRes,
      ] = await Promise.all([
        apiClient.getAdminStats(),
        apiClient.getAdminDailyStats(),
        apiClient.listAdminReports(reportStatusFilter, reportReasonFilter),
        apiClient.searchAdminUsers(userQuery, userFilter, userSort),
        apiClient.listAdminAudit(auditQuery),
        apiClient.getAdminConfig(),
        apiClient.listAdminBroadcasts(),
        apiClient.getAdminHealth(),
        apiClient.listAdminSponsors(),
        apiClient.getAdminTopics(),
        apiClient.getAdminFunnel(),
        apiClient.getAdminRevenue(),
        apiClient.listAdminPromos(),
        apiClient.listAdminTickets('ALL'),
        apiClient.getAdminAutoMod(),
        apiClient.getAdminCms(),
        apiClient.listAdminTenants('ALL'),
        apiClient.listAdminPackages(),
        apiClient.getAdminGateways(),
        apiClient.listAdminRoles(),
      ]);
      setStats(sRes);
      setDaily(dRes.series);
      setReports(rRes.reports);
      setUsers(uRes.users);
      setAuditLogs(aRes.logs);
      setMaintenance(cRes.maintenanceMode);
      setFlags(cRes.featureFlags);
      setBroadcasts(bRes.broadcasts);
      setHealth(hRes);
      setSponsors(spRes.channels);
      setTopics(tRes);
      setFunnel(fRes.steps);
      setRevenue(revRes);
      setPromos(prRes.promos);
      setTickets(tkRes.tickets);
      setAutoMod(amRes);
      setCms(cmsRes);
      setTenants(tnRes.bots);
      setPackages(pkgRes.packages);
      setGateways(gwRes);
      setRoles(rlRes.roles);
    } catch {
      setError('بارگذاری داده‌های مدیریت ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, [reportStatusFilter, reportReasonFilter, userQuery, userFilter, userSort, auditQuery]);

  useEffect(() => {
    if (!ready) return;
    if (!initData && !isPreviewMode()) {
      setAuthorized(false);
      setAuthChecked(true);
      setLoading(false);
      return;
    }

    apiClient
      .getMe()
      .then((res) => {
        applyDesignTokens(res.settings.accentTheme);
        if (!res.isAdmin) {
          setAuthorized(false);
          setLoading(false);
          return;
        }
        setAuthorized(true);
        void loadAll();
      })
      .catch(() => {
        setAuthorized(false);
        setLoading(false);
      })
      .finally(() => {
        setAuthChecked(true);
      });
  }, [ready, initData, loadAll]);

  useEffect(() => {
    if (!authorized) return;
    const timer = setTimeout(() => {
      void apiClient
        .searchAdminUsers(userQuery, userFilter, userSort)
        .then((res) => {
          setUsers(res.users);
        })
        .catch(() => undefined);
    }, 180);
    return () => {
      clearTimeout(timer);
    };
  }, [userQuery, userFilter, userSort, authorized]);

  useEffect(() => {
    if (!authorized) return;
    void apiClient
      .listAdminReports(reportStatusFilter, reportReasonFilter)
      .then((res) => {
        setReports(res.reports);
      })
      .catch(() => undefined);
  }, [reportStatusFilter, reportReasonFilter, authorized]);

  useEffect(() => {
    if (!authorized) return;
    const timer = setTimeout(() => {
      void apiClient
        .listAdminAudit(auditQuery)
        .then((res) => {
          setAuditLogs(res.logs);
        })
        .catch(() => undefined);
    }, 220);
    return () => {
      clearTimeout(timer);
    };
  }, [auditQuery, authorized]);

  const handleOpenReport = async (id: string) => {
    try {
      const res = await apiClient.getAdminReport(id);
      setSelectedReport(res.report);
    } catch {
      setError('دریافت جزئیات گزارش ناموفق بود.');
    }
  };

  const handleBroadcast = async () => {
    if (!broadcastText.trim()) return;
    setBusy(true);
    try {
      const res = await apiClient.broadcast(broadcastText.trim(), broadcastSegment);
      setBroadcastText('');
      setFeedback(`ارسال همگانی برای ${toPersianDigits(res.queuedCount)} کاربر آغاز شد.`);
      await loadAll();
    } catch {
      setError('ارسال همگانی ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  const handleTestBroadcast = async () => {
    if (!broadcastText.trim()) return;
    setBusy(true);
    try {
      await apiClient.testBroadcast(broadcastText.trim());
      setFeedback('پیش‌نمایش پیام به تلگرام خودت ارسال شد!');
    } catch {
      setError('ارسال تستی ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportAuditCsv = () => {
    const header = 'id,action,targetType,targetId,actorId,createdAt';
    const rows = auditLogs.map((l) =>
      [l.id, l.action, l.targetType, l.targetId, l.actorId ?? '', l.createdAt]
        .map((v) => `"${v.replace(/"/g, '""')}"`)
        .join(','),
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sayeh-audit-logs.csv';
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('فایل CSV لاگ‌های مدیریت دانلود شد.');
  };

  const navItems = [
    { value: 'settings', label: strings.adminTabSettings, icon: <Settings size={17} /> },
    { value: 'ops', label: strings.adminTabOps, icon: <Wrench size={17} /> },
    { value: 'reports', label: strings.adminTabReports, icon: <ShieldAlert size={17} /> },
    { value: 'users', label: strings.adminTabUsers, icon: <Users size={17} /> },
    { value: 'overview', label: strings.adminTabOverview, icon: <LayoutDashboard size={17} /> },
  ];

  return (
    <div className="app-shell">
      <div className="ambient-backdrop" />
      <main className="app-content">
        <header className="top-header">
          <div>
            <h1 className="brand-title">{strings.brand} • ادمین</h1>
            <p className="brand-subtitle">{strings.subtitleAdmin}</p>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button
              type="button"
              className="admin-entry-btn"
              onClick={() => {
                window.location.href = '/';
              }}
            >
              <ArrowRight size={14} />
              <span>بازگشت</span>
            </button>
            <span className="badge-accent">
              {preview ? strings.previewBadge : strings.adminBadge}
            </span>
          </div>
        </header>

        {!authChecked || loading ? (
          <LoadingState />
        ) : !authorized ? (
          <EmptyState
            title={strings.adminUnauthorizedTitle}
            subtitle={strings.adminUnauthorizedSubtitle}
          />
        ) : (
          <div className="stack">
            {error ? <InlineError message={error} /> : null}
            {feedback ? <InlineSuccess message={feedback} /> : null}

            {tab === 'overview' && stats ? (
              <AdminOverviewTab stats={stats} daily={daily} revenue={revenue} funnel={funnel} />
            ) : null}
            <Suspense fallback={<LoadingState />}>
              {tab === 'users' ? (
                <AdminUsersTab
                  users={users}
                  userQuery={userQuery}
                  setUserQuery={setUserQuery}
                  userFilter={userFilter}
                  setUserFilter={setUserFilter}
                  userSort={userSort}
                  setUserSort={setUserSort}
                  selectedUserIds={selectedUserIds}
                  setSelectedUserIds={setSelectedUserIds}
                  selectedUser={selectedUser}
                  setSelectedUser={setSelectedUser}
                  setBanTarget={setBanTarget}
                  setFeedback={setFeedback}
                  loadAll={loadAll}
                />
              ) : null}
              {tab === 'reports' ? (
                <AdminReportsTab
                  reports={reports}
                  reportStatusFilter={reportStatusFilter}
                  setReportStatusFilter={setReportStatusFilter}
                  reportReasonFilter={reportReasonFilter}
                  setReportReasonFilter={setReportReasonFilter}
                  selectedReportIds={selectedReportIds}
                  setSelectedReportIds={setSelectedReportIds}
                  selectedReport={selectedReport}
                  setSelectedReport={setSelectedReport}
                  legalJustification={legalJustification}
                  setLegalJustification={setLegalJustification}
                  legalRecord={legalRecord}
                  setLegalRecord={setLegalRecord}
                  setFeedback={setFeedback}
                  loadAll={loadAll}
                  handleOpenReport={handleOpenReport}
                />
              ) : null}
              {tab === 'ops' ? (
                <AdminOpsTab
                  opsSection={opsSection}
                  setOpsSection={setOpsSection}
                  promos={promos}
                  tickets={tickets}
                  broadcasts={broadcasts}
                  broadcastSegment={broadcastSegment}
                  setBroadcastSegment={setBroadcastSegment}
                  broadcastText={broadcastText}
                  setBroadcastText={setBroadcastText}
                  broadcastModalOpen={broadcastModalOpen}
                  setBroadcastModalOpen={setBroadcastModalOpen}
                  busy={busy}
                  handleBroadcast={handleBroadcast}
                  handleTestBroadcast={handleTestBroadcast}
                  flags={flags}
                  setFlags={setFlags}
                  sponsors={sponsors}
                  sponsorModalOpen={sponsorModalOpen}
                  setSponsorModalOpen={setSponsorModalOpen}
                  newSponsorTitle={newSponsorTitle}
                  setNewSponsorTitle={setNewSponsorTitle}
                  newSponsorUser={newSponsorUser}
                  setNewSponsorUser={setNewSponsorUser}
                  newSponsorMaxJoins={newSponsorMaxJoins}
                  setNewSponsorMaxJoins={setNewSponsorMaxJoins}
                  health={health}
                  setHealth={setHealth}
                  auditLogs={auditLogs}
                  auditQuery={auditQuery}
                  setAuditQuery={setAuditQuery}
                  handleExportAuditCsv={handleExportAuditCsv}
                  setFeedback={setFeedback}
                  loadAll={loadAll}
                />
              ) : null}
              {tab === 'settings' ? (
                <AdminSettingsTab
                  settingsSection={settingsSection}
                  setSettingsSection={setSettingsSection}
                  maintenance={maintenance}
                  setMaintenance={setMaintenance}
                  packages={packages}
                  gateways={gateways}
                  setGateways={setGateways}
                  roles={roles}
                  tenants={tenants}
                  flags={flags}
                  setFlags={setFlags}
                  autoMod={autoMod}
                  setAutoMod={setAutoMod}
                  cms={cms}
                  setCms={setCms}
                  topics={topics}
                  setTopics={setTopics}
                  setFeedback={setFeedback}
                  loadAll={loadAll}
                />
              ) : null}
            </Suspense>
          </div>
        )}
      </main>

      {authorized ? (
        <div className="bottom-nav" dir="ltr">
          <TabBar
            value={tab}
            onValueChange={(value) => {
              haptic();
              setTab(value as AdminTab);
            }}
            items={navItems}
          />
        </div>
      ) : null}

      <ConfirmDialog
        open={banTarget !== null}
        onOpenChange={(open) => {
          if (!open) setBanTarget(null);
        }}
        title="مسدودسازی کاربر"
        description={
          banTarget
            ? `آیا از بن کردن «${banTarget.firstName ?? banTarget.telegramId}» مطمئن هستی؟`
            : ''
        }
        confirmLabel="بله، بن شود"
        onConfirm={() => {
          if (!banTarget) return;
          void apiClient.setAdminUserBanned(banTarget.id, true).then(() => {
            setBanTarget(null);
            setFeedback('کاربر مسدود شد.');
            return loadAll();
          });
        }}
      />
    </div>
  );
}
