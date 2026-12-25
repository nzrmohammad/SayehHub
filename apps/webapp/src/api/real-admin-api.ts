import type {
  AdminConfigResponse,
  AdminReportDetail,
  AdminReportSummary,
  AdminStats,
  AdminUserFilter,
  AdminUserItem,
  AdminUserSort,
  AuditLogItem,
  AutoModRules,
  BroadcastItem,
  BroadcastSegment,
  DailyPoint,
  DynamicCopyConfig,
  FeatureFlags,
  FunnelStep,
  LegalCaseRecord,
  OwnerWalletSummary,
  PaymentGatewayConfig,
  PromoCodeItem,
  RevenueStats,
  SponsorChannelItem,
  StorePackageItem,
  SupportTicketItem,
  SystemHealth,
  TenantBotItem,
  TopicLogConfig,
  WalletOrderItem,
} from '../types';
import { getRawInitData, request } from './http-client';

const currentInitData = () => getRawInitData();

export const realAdminApi = {
  getAdminStats: () => request<AdminStats>('/api/admin/stats'),
  getAdminDailyStats: () => request<{ series: DailyPoint[] }>('/api/admin/stats/daily'),
  searchAdminUsers: (
    q: string,
    filter: AdminUserFilter = 'all',
    sort: AdminUserSort = 'newest',
  ) => {
    const qs = new URLSearchParams({ q, filter, sort });
    return request<{ users: AdminUserItem[] }>(`/api/admin/users?${qs.toString()}`);
  },
  getAdminUserAvatarUrl: (id: string) =>
    `/api/admin/users/${id}/avatar?initData=${encodeURIComponent(currentInitData())}`,
  updateAdminUserPerks: (
    id: string,
    patch: { isPro?: boolean; addBonusLinks?: number; creditDelta?: number },
  ) =>
    request<{ ok: boolean }>(`/api/admin/users/${id}/perks`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  listAdminSponsors: () => request<{ channels: SponsorChannelItem[] }>('/api/admin/sponsors'),
  createAdminSponsor: (body: {
    username: string;
    title: string;
    inviteUrl?: string;
    maxJoins?: number | null;
    expiresInDays?: number | null;
  }) =>
    request<{ channel: SponsorChannelItem }>('/api/admin/sponsors', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  toggleAdminSponsor: (id: string) =>
    request<{ isActive: boolean }>(`/api/admin/sponsors/${id}`, { method: 'PATCH' }),
  deleteAdminSponsor: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/sponsors/${id}`, { method: 'DELETE' }),
  getAdminTopics: () => request<TopicLogConfig>('/api/admin/topics'),
  patchAdminTopics: (patch: Partial<TopicLogConfig>) =>
    request<TopicLogConfig>('/api/admin/topics', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  testAdminTopics: () => request<{ ok: boolean }>('/api/admin/topics/test', { method: 'POST' }),
  getAdminFunnel: () => request<{ steps: FunnelStep[] }>('/api/admin/funnel'),
  getAdminRevenue: () => request<RevenueStats>('/api/admin/revenue'),
  listAdminPromos: () => request<{ promos: PromoCodeItem[] }>('/api/admin/promos'),
  createAdminPromo: (body: {
    code: string;
    rewardType: 'CREDITS' | 'PRO_DAYS' | 'EXTRA_LINKS';
    rewardValue: number;
    maxUses?: number | null;
    expiresInDays?: number | null;
  }) =>
    request<{ promo: PromoCodeItem }>('/api/admin/promos', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  toggleAdminPromo: (id: string) =>
    request<{ isActive: boolean }>(`/api/admin/promos/${id}`, { method: 'PATCH' }),
  deleteAdminPromo: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/promos/${id}`, { method: 'DELETE' }),
  listAdminTickets: (status = 'ALL') =>
    request<{ tickets: SupportTicketItem[] }>(`/api/admin/tickets?status=${status}`),
  replyAdminTicket: (id: string, reply: string, close = false) =>
    request<{ ticket: SupportTicketItem }>(`/api/admin/tickets/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ reply, close }),
    }),
  getAdminAutoMod: () => request<AutoModRules>('/api/admin/automod'),
  patchAdminAutoMod: (patch: Partial<AutoModRules>) =>
    request<AutoModRules>('/api/admin/automod', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  getAdminCms: () => request<DynamicCopyConfig>('/api/admin/cms'),
  patchAdminCms: (patch: Partial<DynamicCopyConfig>) =>
    request<DynamicCopyConfig>('/api/admin/cms', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  listAdminTenants: (status = 'ALL') =>
    request<{ bots: TenantBotItem[] }>(`/api/admin/tenants?status=${status}`),
  reviewAdminTenant: (
    id: string,
    body: { action: 'approve' | 'reject' | 'suspend'; reason?: string },
  ) =>
    request<{ bot: TenantBotItem }>(`/api/admin/tenants/${id}/review`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  listPackages: () => request<{ packages: StorePackageItem[] }>('/api/packages'),
  getWallet: () => request<OwnerWalletSummary>('/api/wallet'),
  createCardOrder: (baseToman: number) =>
    request<{
      ok: boolean;
      order: WalletOrderItem;
      cardNumber: string;
      cardHolder: string | null;
      bankName: string | null;
    }>('/api/wallet/card-order', {
      method: 'POST',
      body: JSON.stringify({ baseToman }),
    }),
  createTonOrder: (baseToman: number) =>
    request<{ ok: boolean; order: WalletOrderItem }>('/api/wallet/ton-order', {
      method: 'POST',
      body: JSON.stringify({ baseToman }),
    }),
  verifyTonOrder: (id: string) =>
    request<{ ok: boolean; status: string; txHash?: string }>(
      `/api/wallet/ton-order/${id}/verify`,
      { method: 'POST' },
    ),
  listAdminPackages: () => request<{ packages: StorePackageItem[] }>('/api/admin/packages'),
  upsertAdminPackage: (body: Omit<StorePackageItem, 'id'> & { id?: string }) =>
    request<{ package: StorePackageItem }>('/api/admin/packages', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deleteAdminPackage: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/packages/${id}`, { method: 'DELETE' }),
  getAdminGateways: () => request<PaymentGatewayConfig>('/api/admin/gateways'),
  patchAdminGateways: (
    patch: Partial<PaymentGatewayConfig> & {
      toncenterApiKey?: string | null;
      smsWebhookSecret?: string;
    },
  ) =>
    request<PaymentGatewayConfig>('/api/admin/gateways', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  testAdminSms: (text: string) =>
    request<{
      parsed: { amountToman: number; isRialConverted: boolean; rawText: string } | null;
      matchingOrderCode: string | null;
    }>('/api/admin/gateways/test-sms', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  getLiveTonRate: () =>
    request<{ rateToman: number; source: 'live' | 'fallback'; updatedAt: string }>(
      '/api/admin/gateways/ton-rate',
    ),
  listAdminRoles: () =>
    request<{
      roles: {
        telegramId: string;
        role: 'SUPER_ADMIN' | 'MODERATOR' | 'SUPPORT' | 'FINANCE';
        label: string;
      }[];
    }>('/api/admin/roles'),
  upsertAdminRole: (body: {
    telegramId: string;
    role: 'SUPER_ADMIN' | 'MODERATOR' | 'SUPPORT' | 'FINANCE';
    label: string;
  }) =>
    request<{
      roles: {
        telegramId: string;
        role: 'SUPER_ADMIN' | 'MODERATOR' | 'SUPPORT' | 'FINANCE';
        label: string;
      }[];
    }>('/api/admin/roles', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deleteAdminRole: (telegramId: string) =>
    request<{
      roles: {
        telegramId: string;
        role: 'SUPER_ADMIN' | 'MODERATOR' | 'SUPPORT' | 'FINANCE';
        label: string;
      }[];
    }>(`/api/admin/roles/${telegramId}`, { method: 'DELETE' }),
  getLegalCaseRecord: (reportId: string, justification: string) =>
    request<{ record: LegalCaseRecord }>(`/api/admin/reports/${reportId}/legal-record`, {
      method: 'POST',
      body: JSON.stringify({ justification }),
    }),
  setAdminUserBanned: (id: string, banned: boolean) =>
    request<{ ok: boolean }>(`/api/admin/users/${id}/ban`, {
      method: 'POST',
      body: JSON.stringify({ banned }),
    }),
  listAdminAudit: (q?: string) =>
    request<{ logs: AuditLogItem[] }>(
      q ? `/api/admin/audit?q=${encodeURIComponent(q)}` : '/api/admin/audit',
    ),
  getAdminHealth: () => request<SystemHealth>('/api/admin/health'),
  bulkBanUsers: (ids: string[], banned: boolean) =>
    request<{ count: number }>('/api/admin/users/bulk-ban', {
      method: 'POST',
      body: JSON.stringify({ ids, banned }),
    }),
  bulkDismissReports: (ids: string[]) =>
    request<{ count: number }>('/api/admin/reports/bulk-dismiss', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),
  bulkBanReports: (ids: string[]) =>
    request<{ count: number }>('/api/admin/reports/bulk-ban', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),
  getAdminConfig: () => request<AdminConfigResponse>('/api/admin/config'),
  setAdminConfig: (patch: { maintenanceMode?: boolean; featureFlags?: Partial<FeatureFlags> }) =>
    request<AdminConfigResponse>('/api/admin/config', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  listAdminReports: (status = 'OPEN', reason?: string) => {
    const qs = new URLSearchParams({ status });
    if (reason) qs.set('reason', reason);
    return request<{ reports: AdminReportSummary[] }>(`/api/admin/reports?${qs.toString()}`);
  },
  getAdminReport: (id: string) =>
    request<{ report: AdminReportDetail }>(`/api/admin/reports/${id}`),
  banFromReport: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/reports/${id}/ban`, { method: 'POST' }),
  dismissReport: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/reports/${id}/dismiss`, { method: 'POST' }),
  listAdminBroadcasts: () => request<{ broadcasts: BroadcastItem[] }>('/api/admin/broadcasts'),
  testBroadcast: (text: string) =>
    request<{ ok: boolean }>('/api/admin/broadcast/test', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  setBroadcastStatus: (id: string, status: 'PAUSED' | 'RUNNING' | 'CANCELLED') =>
    request<{ ok: boolean; status: string }>(`/api/admin/broadcasts/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),
  broadcast: (text: string, segment: BroadcastSegment = 'all') =>
    request<{ queuedCount: number }>('/api/admin/broadcast', {
      method: 'POST',
      body: JSON.stringify({ text, segment }),
    }),
};
