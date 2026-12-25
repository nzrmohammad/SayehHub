import type {
  AdminConfigResponse,
  AdminReportDetail,
  AdminReportSummary,
  AuditLogItem,
  AutoModRules,
  BroadcastItem,
  BroadcastSegment,
  DynamicCopyConfig,
  FeatureFlags,
  LegalCaseRecord,
  OwnerWalletSummary,
  PaymentGatewayConfig,
  PromoCodeItem,
  StorePackageItem,
  SupportTicketItem,
  SystemHealth,
  TenantBotItem,
  WalletOrderItem,
} from '../../types';
import { hoursAgo } from './preview-base-data';
import { pv } from './preview-store';

export const previewAdminOpsApi = {
  listAdminPromos: async (): Promise<{ promos: PromoCodeItem[] }> =>
    Promise.resolve({ promos: pv.previewPromos }),

  createAdminPromo: async (body: {
    code: string;
    rewardType: 'CREDITS' | 'PRO_DAYS' | 'EXTRA_LINKS';
    rewardValue: number;
    maxUses?: number | null;
    expiresInDays?: number | null;
  }): Promise<{ promo: PromoCodeItem }> => {
    const promo: PromoCodeItem = {
      id: `pr-${String(Date.now())}`,
      code: body.code.toUpperCase(),
      rewardType: body.rewardType,
      rewardValue: body.rewardValue,
      maxUses: body.maxUses ?? null,
      usedCount: 0,
      isActive: true,
      expiresAt: body.expiresInDays
        ? new Date(Date.now() + body.expiresInDays * 86_400_000).toISOString()
        : null,
      createdAt: new Date().toISOString(),
    };
    pv.previewPromos = [promo, ...pv.previewPromos];
    return Promise.resolve({ promo });
  },

  toggleAdminPromo: async (id: string): Promise<{ isActive: boolean }> => {
    let next = false;
    pv.previewPromos = pv.previewPromos.map((p) => {
      if (p.id !== id) return p;
      next = !p.isActive;
      return { ...p, isActive: next };
    });
    return Promise.resolve({ isActive: next });
  },

  deleteAdminPromo: async (id: string): Promise<{ ok: boolean }> => {
    pv.previewPromos = pv.previewPromos.filter((p) => p.id !== id);
    return Promise.resolve({ ok: true });
  },

  listAdminTickets: async (status = 'ALL'): Promise<{ tickets: SupportTicketItem[] }> =>
    Promise.resolve({
      tickets:
        status === 'ALL' ? pv.previewTickets : pv.previewTickets.filter((t) => t.status === status),
    }),

  replyAdminTicket: async (
    id: string,
    reply: string,
    close = false,
  ): Promise<{ ticket: SupportTicketItem }> => {
    let updated: SupportTicketItem | undefined;
    pv.previewTickets = pv.previewTickets.map((t) => {
      if (t.id !== id) return t;
      updated = { ...t, reply, status: close ? 'CLOSED' : 'ANSWERED' };
      return updated;
    });
    if (!updated) throw new Error('NOT_FOUND');
    return Promise.resolve({ ticket: updated });
  },

  getAdminAutoMod: async (): Promise<AutoModRules> => Promise.resolve(pv.previewAutoMod),

  patchAdminAutoMod: async (patch: Partial<AutoModRules>): Promise<AutoModRules> => {
    pv.previewAutoMod = { ...pv.previewAutoMod, ...patch };
    return Promise.resolve(pv.previewAutoMod);
  },

  getAdminCms: async (): Promise<DynamicCopyConfig> => Promise.resolve(pv.previewCms),

  patchAdminCms: async (patch: Partial<DynamicCopyConfig>): Promise<DynamicCopyConfig> => {
    pv.previewCms = { ...pv.previewCms, ...patch };
    return Promise.resolve(pv.previewCms);
  },

  setAdminUserBanned: async (id: string, banned: boolean): Promise<{ ok: boolean }> => {
    pv.previewUsers = pv.previewUsers.map((u) => (u.id === id ? { ...u, isBanned: banned } : u));
    return Promise.resolve({ ok: true });
  },

  listAdminAudit: async (q?: string): Promise<{ logs: AuditLogItem[] }> => {
    const query = q?.trim().toLowerCase();
    return Promise.resolve({
      logs: query
        ? pv.previewAudit.filter(
            (l) =>
              l.action.toLowerCase().includes(query) ||
              l.targetId.toLowerCase().includes(query) ||
              l.targetType.toLowerCase().includes(query),
          )
        : pv.previewAudit,
    });
  },

  getAdminHealth: async (): Promise<SystemHealth> =>
    Promise.resolve({
      dbLatencyMs: 6,
      uptimeSeconds: 4320,
      memoryRssMb: 118,
      memoryHeapMb: 52,
      serverRamTotalMb: 16_384,
      serverRamUsedMb: 9_120,
      serverRamPercent: 56,
      cpuCores: 8,
      cpuLoad1m: 0.42,
      platform: 'win32 x64',
      activeTenantBots: pv.previewTenants.filter((t) => t.status === 'ACTIVE').length,
      pendingTenantBots: pv.previewTenants.filter((t) => t.status === 'PENDING_APPROVAL').length,
      runningBroadcasts: pv.previewBroadcasts.filter((b) => b.status === 'RUNNING').length,
      pausedBroadcasts: pv.previewBroadcasts.filter((b) => b.status === 'PAUSED').length,
      pendingScheduledPosts: pv.previewScheduledPosts.filter((p) => p.status === 'PENDING').length,
      lastHourErrors403: 4,
      lastHourErrors429: 0,
    }),

  listMyTenants: async (): Promise<{ bots: TenantBotItem[] }> =>
    Promise.resolve({ bots: pv.previewTenants }),

  submitTenantBot: async (body: {
    displayName: string;
    token: string;
    plan: 'FREE' | 'PRO' | 'ENTERPRISE';
  }): Promise<{ bot: TenantBotItem }> => {
    const monthlyStars = body.plan === 'ENTERPRISE' ? 600 : body.plan === 'PRO' ? 250 : 0;
    const item: TenantBotItem = {
      id: `tn-${String(Date.now())}`,
      ownerId: 'preview-user',
      ownerLabel: 'کاربر پیش‌نمایش',
      botTelegramId: String(Math.floor(1_000_000_000 + Math.random() * 8_000_000_000)),
      username: 'MyCustomSayehBot',
      displayName: body.displayName,
      maskedToken: '12345678:***demo',
      status: 'PENDING_APPROVAL',
      plan: body.plan,
      monthlyPriceStars: monthlyStars,
      subscriptionUntil: null,
      showWatermark: body.plan === 'FREE',
      maxUsers: body.plan === 'ENTERPRISE' ? 100_000 : body.plan === 'PRO' ? 10_000 : 500,
      rejectReason: null,
      approvedAt: null,
      createdAt: new Date().toISOString(),
    };
    pv.previewTenants = [item, ...pv.previewTenants];
    return Promise.resolve({ bot: item });
  },

  renewTenantBot: async (
    id: string,
    plan: 'FREE' | 'PRO' | 'ENTERPRISE',
  ): Promise<{ bot: TenantBotItem }> => {
    let found: TenantBotItem | undefined;
    pv.previewTenants = pv.previewTenants.map((t) => {
      if (t.id !== id) return t;
      found = {
        ...t,
        plan,
        monthlyPriceStars: plan === 'ENTERPRISE' ? 600 : plan === 'PRO' ? 250 : 0,
        showWatermark: plan === 'FREE',
        subscriptionUntil:
          plan === 'FREE' ? null : new Date(Date.now() + 30 * 86_400_000).toISOString(),
      };
      return found;
    });
    if (!found) throw new Error('NOT_FOUND');
    return Promise.resolve({ bot: found });
  },

  deleteTenantBot: async (id: string): Promise<{ ok: boolean }> => {
    pv.previewTenants = pv.previewTenants.filter((t) => t.id !== id);
    return Promise.resolve({ ok: true });
  },

  listAdminTenants: async (status = 'ALL'): Promise<{ bots: TenantBotItem[] }> =>
    Promise.resolve({
      bots:
        status === 'ALL' ? pv.previewTenants : pv.previewTenants.filter((t) => t.status === status),
    }),

  reviewAdminTenant: async (
    id: string,
    body: { action: 'approve' | 'reject' | 'suspend'; reason?: string },
  ): Promise<{ bot: TenantBotItem }> => {
    let found: TenantBotItem | undefined;
    const nextStatus =
      body.action === 'approve' ? 'ACTIVE' : body.action === 'reject' ? 'REJECTED' : 'SUSPENDED';
    pv.previewTenants = pv.previewTenants.map((t) => {
      if (t.id !== id) return t;
      found = {
        ...t,
        status: nextStatus,
        rejectReason: nextStatus === 'ACTIVE' ? null : (body.reason ?? null),
        approvedAt: nextStatus === 'ACTIVE' ? new Date().toISOString() : t.approvedAt,
      };
      return found;
    });
    if (!found) throw new Error('NOT_FOUND');
    return Promise.resolve({ bot: found });
  },

  listPackages: async (): Promise<{ packages: StorePackageItem[] }> =>
    Promise.resolve({ packages: pv.previewPackages.filter((p) => p.isActive) }),

  getWallet: async (): Promise<OwnerWalletSummary> =>
    Promise.resolve({
      hasBot: pv.previewTenants.length > 0,
      botsCount: pv.previewTenants.length,
      balanceCredits: pv.previewCreditBalance,
      balanceTomanEstimate: pv.previewCreditBalance * pv.previewGateways.tomanPerCredit,
      gateways: pv.previewGateways,
      transactions: [
        {
          id: 'tx-1',
          delta: 100,
          reason: 'TON_TOPUP_CR99AA',
          createdAt: hoursAgo(4),
        },
        {
          id: 'tx-2',
          delta: -25,
          reason: 'REDEEM_EXTRA_LINK',
          createdAt: hoursAgo(12),
        },
      ],
      orders: pv.previewOrders,
    }),

  createCardOrder: async (baseToman: number) => {
    const order: WalletOrderItem = {
      id: `ord-${String(Date.now())}`,
      code: `C2C-${String(Date.now()).slice(-4)}`,
      gateway: 'CARD_TO_CARD',
      baseToman,
      uniqueToman: baseToman + Math.floor(101 + Math.random() * 890),
      creditAmount: Math.floor(baseToman / pv.previewGateways.tomanPerCredit),
      expectedTon: null,
      tonAddress: null,
      memo: null,
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 45 * 60_000).toISOString(),
      createdAt: new Date().toISOString(),
    };
    pv.previewOrders = [order, ...pv.previewOrders];
    return Promise.resolve({
      ok: true,
      order,
      cardNumber: pv.previewGateways.cardNumber ?? '',
      cardHolder: pv.previewGateways.cardHolder,
      bankName: pv.previewGateways.bankName,
    });
  },

  createTonOrder: async (baseToman: number) => {
    const code = `CR${String(Date.now()).slice(-6)}`;
    const order: WalletOrderItem = {
      id: `ord-${String(Date.now())}`,
      code,
      gateway: 'TON',
      baseToman,
      uniqueToman: null,
      creditAmount: Math.floor(baseToman / pv.previewGateways.tomanPerCredit),
      expectedTon: (baseToman / pv.previewGateways.tonRateToman).toFixed(3),
      tonAddress: pv.previewGateways.tonWalletAddress,
      memo: code,
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 60 * 60_000).toISOString(),
      createdAt: new Date().toISOString(),
    };
    pv.previewOrders = [order, ...pv.previewOrders];
    return Promise.resolve({ ok: true, order });
  },

  verifyTonOrder: async (id: string) => {
    pv.previewOrders = pv.previewOrders.map((o) => (o.id === id ? { ...o, status: 'PAID' } : o));
    return Promise.resolve({ ok: true, status: 'PAID', txHash: 'demo_ton_tx_hash' });
  },

  listAdminPackages: async (): Promise<{ packages: StorePackageItem[] }> =>
    Promise.resolve({ packages: pv.previewPackages }),

  upsertAdminPackage: async (body: Omit<StorePackageItem, 'id'> & { id?: string }) => {
    if (body.id) {
      const updated: StorePackageItem = { ...body, id: body.id };
      pv.previewPackages = pv.previewPackages.map((p) => (p.id === body.id ? updated : p));
      return Promise.resolve({ package: updated });
    }
    const created: StorePackageItem = { ...body, id: `pkg-${String(Date.now())}` };
    pv.previewPackages = [...pv.previewPackages, created];
    return Promise.resolve({ package: created });
  },

  deleteAdminPackage: async (id: string): Promise<{ ok: boolean }> => {
    pv.previewPackages = pv.previewPackages.filter((p) => p.id !== id);
    return Promise.resolve({ ok: true });
  },

  getAdminGateways: async (): Promise<PaymentGatewayConfig> => Promise.resolve(pv.previewGateways),

  patchAdminGateways: async (
    patch: Partial<PaymentGatewayConfig>,
  ): Promise<PaymentGatewayConfig> => {
    pv.previewGateways = { ...pv.previewGateways, ...patch };
    return Promise.resolve(pv.previewGateways);
  },

  testAdminSms: async (text: string) => {
    const match = /(\d{4,})/.exec(text.replace(/,/g, ''));
    const raw = match ? Number(match[1]) : 0;
    const isRial = /ریال|rial/i.test(text);
    const amountToman = isRial ? Math.floor(raw / 10) : raw;
    if (amountToman <= 0) return Promise.resolve({ parsed: null, matchingOrderCode: null });
    const ord = pv.previewOrders.find(
      (o) => o.uniqueToman === amountToman && o.status === 'PENDING',
    );
    return Promise.resolve({
      parsed: { amountToman, isRialConverted: isRial, rawText: text.slice(0, 180) },
      matchingOrderCode: ord?.code ?? null,
    });
  },

  getLiveTonRate: async () =>
    Promise.resolve({
      rateToman: 462_500,
      source: 'live' as const,
      updatedAt: new Date().toISOString(),
    }),

  listAdminRoles: async () => Promise.resolve({ roles: pv.previewRoles }),

  upsertAdminRole: async (body: {
    telegramId: string;
    role: 'SUPER_ADMIN' | 'MODERATOR' | 'SUPPORT' | 'FINANCE';
    label: string;
  }) => {
    pv.previewRoles = [...pv.previewRoles.filter((r) => r.telegramId !== body.telegramId), body];
    return Promise.resolve({ roles: pv.previewRoles });
  },

  deleteAdminRole: async (telegramId: string) => {
    pv.previewRoles = pv.previewRoles.filter((r) => r.telegramId !== telegramId);
    return Promise.resolve({ roles: pv.previewRoles });
  },

  getLegalCaseRecord: async (
    reportId: string,
    _justification: string,
  ): Promise<{ record: LegalCaseRecord }> =>
    Promise.resolve({
      record: {
        caseId: 'CASE-DEMO1234',
        reportId,
        reportStatus: 'OPEN',
        reason: 'AUTO_DUPLICATE_SPAM',
        reportedAt: hoursAgo(1),
        messageId: 'prev-msg-99',
        messageText: 'پیام گزارش‌شده برای بررسی قانونی توسط ادمین ارشد.',
        mediaType: 'TEXT',
        messageCreatedAt: hoursAgo(1.5),
        senderTelegramId: '400500600',
        senderUsername: 'spammer_test',
        senderBanned: false,
        auditLoggedAt: new Date().toISOString(),
      },
    }),

  bulkBanUsers: async (ids: string[], banned: boolean): Promise<{ count: number }> => {
    const set = new Set(ids);
    pv.previewUsers = pv.previewUsers.map((u) => (set.has(u.id) ? { ...u, isBanned: banned } : u));
    return Promise.resolve({ count: ids.length });
  },

  bulkDismissReports: async (ids: string[]): Promise<{ count: number }> => {
    const set = new Set(ids);
    pv.previewReports = pv.previewReports.filter((r) => !set.has(r.id));
    return Promise.resolve({ count: ids.length });
  },

  bulkBanReports: async (ids: string[]): Promise<{ count: number }> => {
    const set = new Set(ids);
    pv.previewReports = pv.previewReports.filter((r) => !set.has(r.id));
    return Promise.resolve({ count: ids.length });
  },

  getAdminConfig: async (): Promise<AdminConfigResponse> =>
    Promise.resolve({ maintenanceMode: pv.previewMaintenance, featureFlags: pv.previewFlags }),

  setAdminConfig: async (patch: {
    maintenanceMode?: boolean;
    featureFlags?: Partial<FeatureFlags>;
  }): Promise<AdminConfigResponse> => {
    if (patch.maintenanceMode !== undefined) pv.previewMaintenance = patch.maintenanceMode;
    if (patch.featureFlags) pv.previewFlags = { ...pv.previewFlags, ...patch.featureFlags };
    return Promise.resolve({
      maintenanceMode: pv.previewMaintenance,
      featureFlags: pv.previewFlags,
    });
  },

  listAdminReports: async (
    status = 'OPEN',
    reason?: string,
  ): Promise<{ reports: AdminReportSummary[] }> =>
    Promise.resolve({
      reports: pv.previewReports.filter((r) => {
        if (status !== 'ALL' && (r.status ?? 'OPEN') !== status) return false;
        if (reason === 'AUTO_DUPLICATE_SPAM' && r.reason !== 'AUTO_DUPLICATE_SPAM') return false;
        if (reason === 'USER_REPORT' && r.reason === 'AUTO_DUPLICATE_SPAM') return false;
        return true;
      }),
    }),

  getAdminReport: async (id: string): Promise<{ report: AdminReportDetail }> => {
    const found = pv.previewReports.find((r) => r.id === id) ?? pv.previewReports[0];
    if (!found) throw new Error('NOT_FOUND');
    return Promise.resolve({
      report: {
        id: found.id,
        messageId: found.messageId,
        mediaType: found.mediaType,
        text: found.text,
        senderBanned: found.senderBanned,
      },
    });
  },

  banFromReport: async (id: string): Promise<{ ok: boolean }> => {
    pv.previewReports = pv.previewReports.filter((r) => r.id !== id);
    return Promise.resolve({ ok: true });
  },

  dismissReport: async (id: string): Promise<{ ok: boolean }> => {
    pv.previewReports = pv.previewReports.filter((r) => r.id !== id);
    return Promise.resolve({ ok: true });
  },

  listAdminBroadcasts: async (): Promise<{ broadcasts: BroadcastItem[] }> =>
    Promise.resolve({ broadcasts: pv.previewBroadcasts }),

  testBroadcast: async (_text: string): Promise<{ ok: boolean }> => Promise.resolve({ ok: true }),

  setBroadcastStatus: async (
    id: string,
    status: 'PAUSED' | 'RUNNING' | 'CANCELLED',
  ): Promise<{ ok: boolean; status: string }> => {
    pv.previewBroadcasts = pv.previewBroadcasts.map((b) => (b.id === id ? { ...b, status } : b));
    return Promise.resolve({ ok: true, status });
  },

  broadcast: async (
    text: string,
    segment: BroadcastSegment = 'all',
  ): Promise<{ queuedCount: number }> => {
    const count = segment === 'all' ? 1190 : segment === 'active_7d' ? 640 : 410;
    pv.previewBroadcasts = [
      {
        id: `bc-${String(Date.now())}`,
        text,
        segment,
        status: 'RUNNING',
        totalCount: count,
        sentCount: Math.floor(count * 0.35),
        failedCount: 3,
        createdAt: new Date().toISOString(),
      },
      ...pv.previewBroadcasts,
    ];
    return Promise.resolve({ queuedCount: count });
  },
};
