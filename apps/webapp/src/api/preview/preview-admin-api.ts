import type {
  AdminStats,
  AdminUserFilter,
  AdminUserItem,
  AdminUserSort,
  DailyPoint,
  FunnelStep,
  RevenueStats,
  SponsorChannelItem,
  TopicLogConfig,
} from '../../types';
import { daysAgoDate } from './preview-base-data';
import { pv } from './preview-store';

export const previewAdminApi = {
  getAdminStats: async (): Promise<AdminStats> =>
    Promise.resolve({
      totalUsers: 1284,
      activeUsers: 1190,
      bannedUsers: 14,
      totalMessages: 9420,
      openReports: pv.previewReports.length,
      todayNewUsers: 47,
      todayMessages: 312,
      todayReports: pv.previewReports.length,
    }),

  getAdminDailyStats: async (): Promise<{ series: DailyPoint[] }> =>
    Promise.resolve({
      series: Array.from({ length: 30 }, (_, idx) => ({
        date: daysAgoDate(29 - idx),
        newUsers: 10 + ((idx * 7) % 35),
        messagesSent: 80 + ((idx * 37) % 240),
        reportsOpened: idx % 5 === 0 ? 2 : 0,
      })),
    }),

  searchAdminUsers: async (
    q: string,
    filter: AdminUserFilter = 'all',
    sort: AdminUserSort = 'newest',
  ): Promise<{ users: AdminUserItem[] }> => {
    const query = q.trim().toLowerCase();
    const list = pv.previewUsers
      .filter((u) => {
        if (filter === 'active' && (!u.isActive || u.isBanned)) return false;
        if (filter === 'banned' && !u.isBanned) return false;
        if (filter === 'pro' && !u.isPro) return false;
        if (filter === 'high_activity' && u.sentLast24h < 8) return false;
        if (
          query &&
          !u.telegramId.includes(query) &&
          !(u.username ?? '').toLowerCase().includes(query) &&
          !(u.firstName ?? '').toLowerCase().includes(query)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) =>
        sort === 'most_received'
          ? b.receivedCount - a.receivedCount
          : sort === 'most_sent'
            ? b.sentCount - a.sentCount
            : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    return Promise.resolve({ users: list });
  },

  getAdminUserAvatarUrl: (_id: string) => '',

  updateAdminUserPerks: async (
    id: string,
    patch: { isPro?: boolean; addBonusLinks?: number; creditDelta?: number },
  ): Promise<{ ok: boolean }> => {
    pv.previewUsers = pv.previewUsers.map((u) =>
      u.id === id
        ? {
            ...u,
            isPro: patch.isPro ?? u.isPro,
            proUntil:
              patch.isPro === true
                ? new Date(Date.now() + 30 * 86_400_000).toISOString()
                : patch.isPro === false
                  ? null
                  : u.proUntil,
            bonusLinkSlots: u.bonusLinkSlots + (patch.addBonusLinks ?? 0),
            creditBalance: u.creditBalance + (patch.creditDelta ?? 0),
          }
        : u,
    );
    return Promise.resolve({ ok: true });
  },

  listAdminSponsors: async (): Promise<{ channels: SponsorChannelItem[] }> =>
    Promise.resolve({ channels: pv.previewSponsors }),

  createAdminSponsor: async (body: {
    username: string;
    title: string;
    inviteUrl?: string;
  }): Promise<{ channel: SponsorChannelItem }> => {
    const ch: SponsorChannelItem = {
      id: `sp-ch-${String(Date.now())}`,
      username: body.username.replace(/^@/, ''),
      title: body.title,
      inviteUrl: body.inviteUrl ?? `https://t.me/${body.username.replace(/^@/, '')}`,
      isActive: true,
      orderIndex: pv.previewSponsors.length,
    };
    pv.previewSponsors = [...pv.previewSponsors, ch];
    return Promise.resolve({ channel: ch });
  },

  toggleAdminSponsor: async (id: string): Promise<{ isActive: boolean }> => {
    let next = false;
    pv.previewSponsors = pv.previewSponsors.map((c) => {
      if (c.id !== id) return c;
      next = !c.isActive;
      return { ...c, isActive: next };
    });
    return Promise.resolve({ isActive: next });
  },

  deleteAdminSponsor: async (id: string): Promise<{ ok: boolean }> => {
    pv.previewSponsors = pv.previewSponsors.filter((c) => c.id !== id);
    return Promise.resolve({ ok: true });
  },

  getAdminTopics: async (): Promise<TopicLogConfig> => Promise.resolve(pv.previewTopicConfig),

  patchAdminTopics: async (patch: Partial<TopicLogConfig>): Promise<TopicLogConfig> => {
    pv.previewTopicConfig = { ...pv.previewTopicConfig, ...patch };
    return Promise.resolve(pv.previewTopicConfig);
  },

  testAdminTopics: async (): Promise<{ ok: boolean }> => Promise.resolve({ ok: true }),

  getAdminFunnel: async (): Promise<{ steps: FunnelStep[] }> =>
    Promise.resolve({
      steps: [
        { label: 'شروع ربات', count: 1284, percent: 100 },
        { label: 'دارای لینک', count: 940, percent: 73 },
        { label: 'دریافت حداقل ۱ پیام', count: 618, percent: 48 },
        { label: 'بازگشت ۷ روز اخیر', count: 412, percent: 32 },
        { label: 'مشترک Sayeh Pro', count: 64, percent: 5 },
      ],
    }),

  getAdminRevenue: async (): Promise<RevenueStats> =>
    Promise.resolve({
      totalCreditsIssued: 14850,
      totalCreditsRedeemed: 9320,
      activeProUsers: 64,
      promoRedemptions: 118,
      totalSponsorJoins: 742,
    }),
};
