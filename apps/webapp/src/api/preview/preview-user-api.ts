import { STARS_CATALOG } from '@sayeh/shared';
import type {
  AdvancedUserStats,
  BlockedAliasItem,
  BlockedWordItem,
  HistoryFilter,
  HistoryPageResponse,
  MeResponse,
  MessageItem,
  PollItem,
  QuickReplyItem,
  ReferralSummary,
  ScheduledPostItem,
  ShareLinkItem,
  SponsorCheckStatus,
  StarsStatus,
  SupportTicketItem,
  ThreadMessageItem,
  UserSettings,
  WeeklyDigest,
  WeeklyPoint,
} from '../../types';
import { daysAgoDate, hoursAgo } from './preview-base-data';
import { computeCounts, pv } from './preview-store';

export const previewUserApi = {
  getMe: async (): Promise<MeResponse> => {
    const counts = computeCounts();
    return Promise.resolve({
      user: {
        id: 'preview-user',
        defaultShareLinkId: pv.previewLinks[0]?.id ?? 'prev-link-1',
        linkCode: pv.previewLinks[0]?.code ?? 'sayeh_main',
        welcomePrompt: pv.previewLinks[0]?.prompt ?? 'هرچی تو دلته بی‌نام برام بنویس...',
        acceptsMessages: pv.previewAcceptsMessages,
        receivedCount: counts.receivedCount,
        unreadCount: counts.unreadCount,
        phoneVerified: false,
      },
      settings: pv.previewSettings,
      isAdmin: true,
      botUsername: 'SayehHubBot',
    });
  },

  getWeeklyStats: async (): Promise<{ points: WeeklyPoint[] }> =>
    Promise.resolve({
      points: [4, 7, 3, 11, 8, 15, 12].map((count, i) => ({
        date: daysAgoDate(6 - i),
        count,
      })),
    }),

  getAdvancedStats: async (): Promise<AdvancedUserStats> =>
    Promise.resolve({
      peakHour: 22,
      replyRatePercent: 74,
      topLinkLabel: 'لینک اصلی',
      topLinkClicks: 142,
    }),

  getWeeklyDigest: async (): Promise<WeeklyDigest> =>
    Promise.resolve({
      weekMessages: pv.previewMessages.length + 24,
      unansweredCount: 3,
      topTag: 'مهم',
      topReaction: '❤️',
      peakHour: 22,
      totalTipStars: 15,
    }),

  getStarsStatus: async (): Promise<StarsStatus> =>
    Promise.resolve({
      balance: pv.previewCreditBalance,
      isPro: pv.previewIsPro,
      proUntil: pv.previewProUntil,
      bonusLinkSlots: pv.previewIsPro ? 16 : 1,
      catalog: STARS_CATALOG,
    }),

  getSponsorStatus: async (): Promise<SponsorCheckStatus> =>
    Promise.resolve({
      required: pv.previewFlags.requireSponsorJoin && !pv.previewIsPro,
      bypassedByPro: pv.previewIsPro,
      missingChannels:
        pv.previewFlags.requireSponsorJoin && !pv.previewIsPro
          ? pv.previewSponsors.filter((c) => c.isActive)
          : [],
    }),

  redeemPromoCode: async (code: string) => {
    const match = pv.previewPromos.find((p) => p.code === code.trim().toUpperCase() && p.isActive);
    if (!match) throw new Error('INVALID');
    pv.previewCreditBalance += match.rewardType === 'CREDITS' ? match.rewardValue : 0;
    return Promise.resolve({
      ok: true,
      rewardType: match.rewardType,
      rewardValue: match.rewardValue,
    });
  },

  saveAliasNote: async (aliasId: string, note: string | null) => {
    pv.previewMessages = pv.previewMessages.map((m) =>
      m.aliasId === aliasId ? { ...m, aliasNote: note } : m,
    );
    return Promise.resolve({ ok: true });
  },

  listMyTickets: async (): Promise<{ tickets: SupportTicketItem[] }> =>
    Promise.resolve({ tickets: pv.previewTickets }),

  createTicket: async (
    subject: string,
    message: string,
  ): Promise<{ ticket: SupportTicketItem }> => {
    const ticket: SupportTicketItem = {
      id: `tk-${String(Date.now())}`,
      userId: 'preview-user',
      userLabel: 'کاربر پیش‌نمایش',
      subject,
      message,
      reply: null,
      status: 'OPEN',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    pv.previewTickets = [ticket, ...pv.previewTickets];
    return Promise.resolve({ ticket });
  },

  redeemStarsItem: async (itemId: 'extra_link' | 'pro_month' | 'sponsor_bypass') => {
    const cost = itemId === 'pro_month' ? 100 : itemId === 'sponsor_bypass' ? 35 : 25;
    if (pv.previewCreditBalance < cost) throw new Error('INSUFFICIENT_CREDITS');
    pv.previewCreditBalance -= cost;
    if (itemId !== 'extra_link') {
      pv.previewIsPro = true;
      const days = itemId === 'pro_month' ? 30 : 7;
      pv.previewProUntil = new Date(Date.now() + days * 86_400_000).toISOString();
    }
    return Promise.resolve({ ok: true, balance: pv.previewCreditBalance, isPro: pv.previewIsPro });
  },

  listScheduledPosts: async (): Promise<{ posts: ScheduledPostItem[] }> =>
    Promise.resolve({ posts: pv.previewScheduledPosts }),

  enqueueScheduledPost: async (body: {
    messageId?: string;
    text: string;
    delayMinutes?: number;
  }): Promise<{ post: ScheduledPostItem }> => {
    const post: ScheduledPostItem = {
      id: `sp-${String(Date.now())}`,
      channel: pv.previewSettings.channelUsername ?? 'sayeh_updates',
      text: body.text,
      publishAt: new Date(Date.now() + (body.delayMinutes ?? 60) * 60_000).toISOString(),
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };
    pv.previewScheduledPosts = [...pv.previewScheduledPosts, post];
    return Promise.resolve({ post });
  },

  cancelScheduledPost: async (id: string): Promise<{ ok: boolean }> => {
    pv.previewScheduledPosts = pv.previewScheduledPosts.map((p) =>
      p.id === id ? { ...p, status: 'CANCELLED' } : p,
    );
    return Promise.resolve({ ok: true });
  },

  approveMessage: async (id: string): Promise<{ ok: boolean }> => {
    pv.previewMessages = pv.previewMessages.map((m) =>
      m.id === id ? { ...m, isApproved: true } : m,
    );
    return Promise.resolve({ ok: true });
  },

  deleteAccount: async (): Promise<{ ok: boolean }> => Promise.resolve({ ok: true }),

  listQuickReplies: async (): Promise<{ items: QuickReplyItem[] }> =>
    Promise.resolve({ items: pv.previewQuickReplies }),

  addQuickReply: async (text: string): Promise<{ item: QuickReplyItem }> => {
    const item = { id: `qr-${String(Date.now())}`, text: text.trim() };
    pv.previewQuickReplies = [item, ...pv.previewQuickReplies];
    return Promise.resolve({ item });
  },

  deleteQuickReply: async (id: string): Promise<{ ok: boolean }> => {
    pv.previewQuickReplies = pv.previewQuickReplies.filter((q) => q.id !== id);
    return Promise.resolve({ ok: true });
  },

  listPolls: async (): Promise<{ polls: PollItem[]; botUsername: string }> =>
    Promise.resolve({ polls: pv.previewPolls, botUsername: 'SayehHubBot' }),

  createPoll: async (question: string, options: string[]): Promise<{ poll: PollItem }> => {
    const poll: PollItem = {
      id: `poll-${String(Date.now())}`,
      code: `poll_${String(Date.now()).slice(-6)}`,
      question,
      isActive: true,
      totalVotes: 0,
      createdAt: new Date().toISOString(),
      options: options.map((label, i) => ({
        id: `po-${String(Date.now())}-${String(i)}`,
        label,
        voteCount: 0,
      })),
    };
    pv.previewPolls = [poll, ...pv.previewPolls];
    return Promise.resolve({ poll });
  },

  deletePoll: async (id: string): Promise<{ ok: boolean }> => {
    pv.previewPolls = pv.previewPolls.filter((p) => p.id !== id);
    return Promise.resolve({ ok: true });
  },

  exportMessagesHtml: async (): Promise<string> =>
    Promise.resolve(
      '<!doctype html><html lang="fa" dir="rtl"><body style="background:#0b0d12;color:#f3f5f9;font-family:Tahoma;padding:32px"><h1>کتابچه یادگاری سایه (پیش‌نمایش)</h1></body></html>',
    ),

  togglePin: async (id: string): Promise<{ isPinned: boolean }> => {
    let next = false;
    pv.previewMessages = pv.previewMessages.map((m) => {
      if (m.id !== id) return m;
      next = !m.isPinned;
      return { ...m, isPinned: next };
    });
    return Promise.resolve({ isPinned: next });
  },

  setTag: async (id: string, tag: string | null): Promise<{ tag: string | null }> => {
    pv.previewMessages = pv.previewMessages.map((m) => (m.id === id ? { ...m, tag } : m));
    return Promise.resolve({ tag });
  },

  publishToChannel: async (_id: string, _replyText?: string) =>
    Promise.resolve({ ok: true, channel: pv.previewSettings.channelUsername ?? 'sayeh_updates' }),

  getReferral: async (): Promise<{ referral: ReferralSummary; botUsername: string }> =>
    Promise.resolve({
      botUsername: 'SayehHubBot',
      referral: {
        referralCode: 'ref_123456789',
        invitedCount: 5,
        bonusLinkSlots: 1,
        nextBonusAt: 1,
        creditBalance: 50,
      },
    }),

  listMessages: async (params: {
    filter: HistoryFilter;
    cursor?: string;
    q?: string;
    tag?: string;
  }): Promise<HistoryPageResponse> => {
    const counts = computeCounts();
    const q = params.q?.trim().toLowerCase();
    const filtered = pv.previewMessages
      .filter((m) => {
        const approved = m.isApproved !== false;
        if (params.filter === 'requests') return !approved;
        if (!approved) return false;
        if (params.filter === 'unread' && m.isRead) return false;
        if (params.filter === 'starred' && !m.isStarred) return false;
        if (params.filter === 'pinned' && !m.isPinned) return false;
        if (params.filter === 'media' && m.mediaType === 'TEXT') return false;
        if (params.filter === 'unanswered' && m.isRead) return false;
        if (params.tag && m.tag !== params.tag) return false;
        if (q && !(m.text ?? '').toLowerCase().includes(q)) return false;
        return true;
      })
      .sort(
        (a, b) =>
          Number(b.isPinned) - Number(a.isPinned) ||
          Number(Boolean(b.isHighlighted)) - Number(Boolean(a.isHighlighted)),
      );
    return Promise.resolve({
      items: filtered,
      totalReceived: counts.receivedCount,
      unreadCount: counts.unreadCount,
    });
  },

  exportMessages: async () =>
    Promise.resolve({
      exportedAt: new Date().toISOString(),
      count: pv.previewMessages.length,
      items: pv.previewMessages.map((m) => ({
        id: m.id,
        sender:
          m.identityMode === 'REVEALED'
            ? (m.revealedName ?? 'ناشناس')
            : `ناشناس #${String(m.aliasNumber)}`,
        mediaType: m.mediaType,
        text: m.text,
        isStarred: m.isStarred,
        createdAt: m.createdAt,
      })),
    }),

  openMessage: async (id: string): Promise<{ message: MessageItem }> => {
    pv.previewMessages = pv.previewMessages.map((m) => (m.id === id ? { ...m, isRead: true } : m));
    const found = pv.previewMessages.find((m) => m.id === id) ?? pv.previewMessages[0];
    if (!found) throw new Error('NOT_FOUND');
    return Promise.resolve({ message: found });
  },

  getMessageThread: async (id: string): Promise<{ thread: ThreadMessageItem[] }> => {
    const msg = pv.previewMessages.find((m) => m.id === id);
    if (!msg) return Promise.resolve({ thread: [] });
    return Promise.resolve({
      thread: [
        {
          id: `${id}-t1`,
          direction: 'incoming',
          mediaType: msg.mediaType,
          text: msg.text,
          createdAt: msg.createdAt,
        },
        {
          id: `${id}-t2`,
          direction: 'outgoing',
          mediaType: 'TEXT',
          text: 'ممنونم از پیامت! خیلی انرژی گرفتم 🙌',
          createdAt: hoursAgo(0.1),
        },
      ],
    });
  },

  toggleStar: async (id: string): Promise<{ isStarred: boolean }> => {
    let next = false;
    pv.previewMessages = pv.previewMessages.map((m) => {
      if (m.id !== id) return m;
      next = !m.isStarred;
      return { ...m, isStarred: next };
    });
    return Promise.resolve({ isStarred: next });
  },

  reactMessage: async (
    id: string,
    reaction: string | null,
  ): Promise<{ reaction: string | null }> => {
    let next: string | null = null;
    pv.previewMessages = pv.previewMessages.map((m) => {
      if (m.id !== id) return m;
      next = m.reaction === reaction ? null : reaction;
      return { ...m, reaction: next };
    });
    return Promise.resolve({ reaction: next });
  },

  deleteMessage: async (id: string): Promise<{ ok: boolean }> => {
    pv.previewMessages = pv.previewMessages.filter((m) => m.id !== id);
    return Promise.resolve({ ok: true });
  },

  deleteAllRead: async (): Promise<{ deletedCount: number }> => {
    const before = pv.previewMessages.length;
    pv.previewMessages = pv.previewMessages.filter((m) => !m.isRead);
    return Promise.resolve({ deletedCount: before - pv.previewMessages.length });
  },

  replyMessage: async (_id: string, _text: string): Promise<{ ok: boolean; delivered: boolean }> =>
    Promise.resolve({ ok: true, delivered: true }),

  requestReveal: async (id: string): Promise<{ ok: boolean }> => {
    pv.previewMessages = pv.previewMessages.map((m) =>
      m.id === id ? { ...m, identityMode: 'REVEAL_REQUESTED' } : m,
    );
    return Promise.resolve({ ok: true });
  },

  reportMessage: async (_id: string): Promise<{ status: 'created' | 'duplicate' }> =>
    Promise.resolve({ status: 'created' }),

  toggleBlockAlias: async (aliasId: string): Promise<{ aliasNumber: number; blocked: boolean }> => {
    const existing = pv.previewBlocked.find((b) => b.aliasId === aliasId);
    if (existing) {
      pv.previewBlocked = pv.previewBlocked.filter((b) => b.aliasId !== aliasId);
      pv.previewMessages = pv.previewMessages.map((m) =>
        m.aliasId === aliasId ? { ...m, isBlocked: false } : m,
      );
      return Promise.resolve({ aliasNumber: existing.aliasNumber, blocked: false });
    }
    const msg = pv.previewMessages.find((m) => m.aliasId === aliasId);
    const aliasNumber = msg?.aliasNumber ?? 9;
    pv.previewBlocked = [
      { aliasId, aliasNumber, createdAt: new Date().toISOString() },
      ...pv.previewBlocked,
    ];
    pv.previewMessages = pv.previewMessages.map((m) =>
      m.aliasId === aliasId ? { ...m, isBlocked: true } : m,
    );
    return Promise.resolve({ aliasNumber, blocked: true });
  },

  listLinks: async () =>
    Promise.resolve({ links: pv.previewLinks, botUsername: 'SayehHubBot', maxLinks: 6 }),

  createLink: async (label: string): Promise<{ link: ShareLinkItem }> => {
    const link: ShareLinkItem = {
      id: `prev-link-${String(Date.now())}`,
      code: `link_${String(pv.previewLinks.length + 1)}`,
      label,
      prompt: 'هرچی تو دلته بی‌نام برام بنویس...',
      isDefault: false,
      isActive: true,
      clickCount: 0,
      messageCount: 0,
      expiresAt: null,
      maxMessages: null,
    };
    pv.previewLinks = [...pv.previewLinks, link];
    return Promise.resolve({ link });
  },

  patchLink: async (
    id: string,
    body: {
      toggleActive?: boolean;
      prompt?: string;
      alias?: string;
      expiresInHours?: number | null;
      maxMessages?: number | null;
    },
  ): Promise<{ ok?: boolean; isActive?: boolean; code?: string }> => {
    let isActive: boolean | undefined;
    pv.previewLinks = pv.previewLinks.map((l) => {
      if (l.id !== id) return l;
      isActive = body.toggleActive ? !l.isActive : l.isActive;
      const expiresAt =
        body.expiresInHours !== undefined
          ? body.expiresInHours === null
            ? null
            : new Date(Date.now() + body.expiresInHours * 3_600_000).toISOString()
          : l.expiresAt;
      const maxMessages = body.maxMessages !== undefined ? body.maxMessages : l.maxMessages;
      return {
        ...l,
        isActive,
        prompt: body.prompt ?? l.prompt,
        code: body.alias ?? l.code,
        expiresAt,
        maxMessages,
      };
    });
    return Promise.resolve({ ok: true, isActive, code: body.alias });
  },

  getLinkReport: async (id: string) => {
    const link = pv.previewLinks.find((l) => l.id === id);
    return Promise.resolve({
      report: {
        linkId: id,
        clickCount: link?.clickCount ?? 0,
        messageCount: link?.messageCount ?? 0,
        uniqueSenders: Math.min(link?.messageCount ?? 0, 3),
        unreadCount: 0,
        unansweredCount: 0,
        peakHour: 20,
        topTag: 'اعتراف',
        topReaction: '❤️',
        dailySeries: [
          { date: '2026-12-19', count: 0 },
          { date: '2026-12-20', count: 1 },
          { date: '2026-12-21', count: 0 },
          { date: '2026-12-22', count: 2 },
          { date: '2026-12-23', count: 1 },
          { date: '2026-12-24', count: 0 },
          { date: '2026-12-25', count: 1 },
        ],
        mediaBreakdown: { text: 3, voice: 1, photo: 0, music: 1, other: 0 },
      },
    });
  },

  deleteLink: async (id: string): Promise<{ ok: boolean }> => {
    pv.previewLinks = pv.previewLinks.filter((l) => l.id !== id || l.isDefault);
    return Promise.resolve({ ok: true });
  },

  toggleAcceptMessages: async (): Promise<{ acceptsMessages: boolean }> => {
    pv.previewAcceptsMessages = !pv.previewAcceptsMessages;
    return Promise.resolve({ acceptsMessages: pv.previewAcceptsMessages });
  },

  updateMediaSettings: async (
    patch: Partial<UserSettings>,
  ): Promise<{ settings: UserSettings }> => {
    pv.previewSettings = { ...pv.previewSettings, ...patch };
    return Promise.resolve({ settings: pv.previewSettings });
  },

  listBlockedAliases: async (): Promise<{ blocked: BlockedAliasItem[] }> =>
    Promise.resolve({ blocked: pv.previewBlocked }),

  listBlockedWords: async (): Promise<{ words: BlockedWordItem[]; maxWords: number }> =>
    Promise.resolve({ words: pv.previewWords, maxWords: 50 }),

  addBlockedWord: async (word: string): Promise<{ word: BlockedWordItem }> => {
    const item = { id: `prev-w-${String(Date.now())}`, word: word.trim() };
    pv.previewWords = [item, ...pv.previewWords];
    return Promise.resolve({ word: item });
  },

  deleteBlockedWord: async (id: string): Promise<{ ok: boolean }> => {
    pv.previewWords = pv.previewWords.filter((w) => w.id !== id);
    return Promise.resolve({ ok: true });
  },
};
