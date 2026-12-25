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
  ShareLinkReport,
  SponsorCheckStatus,
  StarsStatus,
  SupportTicketItem,
  TenantBotItem,
  ThreadMessageItem,
  UserSettings,
  WeeklyDigest,
  WeeklyPoint,
} from '../types';
import { ApiError, getRawInitData, request } from './http-client';

const currentInitData = () => getRawInitData();

export const realUserApi = {
  getMe: () => request<MeResponse>('/api/me'),
  deleteAccount: () => request<{ ok: boolean }>('/api/me', { method: 'DELETE' }),
  getWeeklyStats: () => request<{ points: WeeklyPoint[] }>('/api/stats/weekly'),
  getAdvancedStats: () => request<AdvancedUserStats>('/api/stats/advanced'),
  getWeeklyDigest: () => request<WeeklyDigest>('/api/stats/digest'),
  getStarsStatus: () => request<StarsStatus>('/api/stars'),
  getSponsorStatus: () => request<SponsorCheckStatus>('/api/sponsor/status'),
  redeemPromoCode: (code: string) =>
    request<{ ok: boolean; rewardType: string; rewardValue: number }>('/api/promo/redeem', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  saveAliasNote: (aliasId: string, note: string | null) =>
    request<{ ok: boolean }>(`/api/aliases/${aliasId}/note`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),
  listMyTickets: () => request<{ tickets: SupportTicketItem[] }>('/api/tickets'),
  createTicket: (subject: string, message: string) =>
    request<{ ticket: SupportTicketItem }>('/api/tickets', {
      method: 'POST',
      body: JSON.stringify({ subject, message }),
    }),
  listMyTenants: () => request<{ bots: TenantBotItem[] }>('/api/tenants'),
  submitTenantBot: (body: {
    displayName: string;
    token: string;
    plan: 'FREE' | 'PRO' | 'ENTERPRISE';
  }) =>
    request<{ bot: TenantBotItem }>('/api/tenants', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  renewTenantBot: (id: string, plan: 'FREE' | 'PRO' | 'ENTERPRISE') =>
    request<{ bot: TenantBotItem }>(`/api/tenants/${id}/renew`, {
      method: 'POST',
      body: JSON.stringify({ plan }),
    }),
  deleteTenantBot: (id: string) =>
    request<{ ok: boolean }>(`/api/tenants/${id}`, { method: 'DELETE' }),
  redeemStarsItem: (itemId: 'extra_link' | 'pro_month' | 'sponsor_bypass') =>
    request<{ ok: boolean; balance: number; isPro: boolean }>('/api/stars/redeem', {
      method: 'POST',
      body: JSON.stringify({ itemId }),
    }),
  listScheduledPosts: () => request<{ posts: ScheduledPostItem[] }>('/api/scheduled-posts'),
  enqueueScheduledPost: (body: { messageId?: string; text: string; delayMinutes?: number }) =>
    request<{ post: ScheduledPostItem }>('/api/scheduled-posts', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  cancelScheduledPost: (id: string) =>
    request<{ ok: boolean }>(`/api/scheduled-posts/${id}`, { method: 'DELETE' }),
  approveMessage: (id: string) =>
    request<{ ok: boolean }>(`/api/messages/${id}/approve`, { method: 'POST' }),
  getReferral: () => request<{ referral: ReferralSummary; botUsername: string }>('/api/referral'),

  listQuickReplies: () => request<{ items: QuickReplyItem[] }>('/api/quick-replies'),
  addQuickReply: (text: string) =>
    request<{ item: QuickReplyItem }>('/api/quick-replies', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  deleteQuickReply: (id: string) =>
    request<{ ok: boolean }>(`/api/quick-replies/${id}`, { method: 'DELETE' }),

  listPolls: () => request<{ polls: PollItem[]; botUsername: string }>('/api/polls'),
  createPoll: (question: string, options: string[]) =>
    request<{ poll: PollItem }>('/api/polls', {
      method: 'POST',
      body: JSON.stringify({ question, options }),
    }),
  deletePoll: (id: string) => request<{ ok: boolean }>(`/api/polls/${id}`, { method: 'DELETE' }),

  listMessages: (params: { filter: HistoryFilter; cursor?: string; q?: string; tag?: string }) => {
    const qs = new URLSearchParams({ filter: params.filter });
    if (params.cursor) qs.set('cursor', params.cursor);
    if (params.q) qs.set('q', params.q);
    if (params.tag) qs.set('tag', params.tag);
    return request<HistoryPageResponse>(`/api/messages?${qs.toString()}`);
  },
  exportMessagesHtml: async (): Promise<string> => {
    const res = await fetch('/api/messages/export/html', {
      headers: { 'X-Telegram-Init-Data': currentInitData() },
    });
    if (!res.ok) throw new ApiError(res.status, 'EXPORT_FAILED');
    return res.text();
  },
  togglePin: (id: string) =>
    request<{ isPinned: boolean }>(`/api/messages/${id}/pin`, { method: 'POST' }),
  setTag: (id: string, tag: string | null) =>
    request<{ tag: string | null }>(`/api/messages/${id}/tag`, {
      method: 'POST',
      body: JSON.stringify({ tag }),
    }),
  publishToChannel: (id: string, replyText?: string) =>
    request<{ ok: boolean; channel: string }>(`/api/messages/${id}/publish`, {
      method: 'POST',
      body: JSON.stringify(replyText ? { replyText } : {}),
    }),
  exportMessages: () =>
    request<{ exportedAt: string; count: number; items: unknown[] }>('/api/messages/export'),
  openMessage: (id: string) => request<{ message: MessageItem }>(`/api/messages/${id}`),
  getMessageThread: (id: string) =>
    request<{ thread: ThreadMessageItem[] }>(`/api/messages/${id}/thread`),
  toggleStar: (id: string) =>
    request<{ isStarred: boolean }>(`/api/messages/${id}/star`, { method: 'POST' }),
  reactMessage: (id: string, reaction: string | null) =>
    request<{ reaction: string | null }>(`/api/messages/${id}/reaction`, {
      method: 'POST',
      body: JSON.stringify({ reaction }),
    }),
  deleteMessage: (id: string) =>
    request<{ ok: boolean }>(`/api/messages/${id}`, { method: 'DELETE' }),
  deleteAllRead: () =>
    request<{ deletedCount: number }>('/api/messages/delete-read', { method: 'POST' }),
  replyMessage: (id: string, text: string) =>
    request<{ ok: boolean; delivered: boolean }>(`/api/messages/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  requestReveal: (id: string) =>
    request<{ ok: boolean }>(`/api/messages/${id}/reveal`, { method: 'POST' }),
  reportMessage: (id: string) =>
    request<{ status: 'created' | 'duplicate' }>(`/api/messages/${id}/report`, { method: 'POST' }),
  toggleBlockAlias: (aliasId: string) =>
    request<{ aliasNumber: number; blocked: boolean }>(`/api/aliases/${aliasId}/block`, {
      method: 'POST',
    }),

  listLinks: () =>
    request<{ links: ShareLinkItem[]; botUsername: string; maxLinks: number }>('/api/links'),
  createLink: (label: string) =>
    request<{ link: ShareLinkItem }>('/api/links', {
      method: 'POST',
      body: JSON.stringify({ label }),
    }),
  patchLink: (
    id: string,
    body: {
      toggleActive?: boolean;
      prompt?: string;
      alias?: string;
      expiresInHours?: number | null;
      maxMessages?: number | null;
    },
  ) =>
    request<{ ok?: boolean; isActive?: boolean; code?: string }>(`/api/links/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  getLinkReport: (id: string) => request<{ report: ShareLinkReport }>(`/api/links/${id}/report`),
  deleteLink: (id: string) => request<{ ok: boolean }>(`/api/links/${id}`, { method: 'DELETE' }),

  toggleAcceptMessages: () =>
    request<{ acceptsMessages: boolean }>('/api/settings/toggle-accept', { method: 'POST' }),
  updateMediaSettings: (patch: Partial<UserSettings>) =>
    request<{ settings: UserSettings }>('/api/settings/media', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  listBlockedAliases: () => request<{ blocked: BlockedAliasItem[] }>('/api/moderation/blocked'),
  listBlockedWords: () =>
    request<{ words: BlockedWordItem[]; maxWords: number }>('/api/moderation/words'),
  addBlockedWord: (word: string) =>
    request<{ word: BlockedWordItem }>('/api/moderation/words', {
      method: 'POST',
      body: JSON.stringify({ word }),
    }),
  deleteBlockedWord: (id: string) =>
    request<{ ok: boolean }>(`/api/moderation/words/${id}`, { method: 'DELETE' }),
};
