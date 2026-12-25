import { ApiError, isPreviewMode, setInitData } from './http-client';
import { realAdminApi } from './real-admin-api';
import { realUserApi } from './real-user-api';

export { ApiError, isPreviewMode, setInitData };

const realApi = { ...realUserApi, ...realAdminApi };
type ApiClient = typeof realApi;

let previewApiInstance: ApiClient | null = null;

/**
 * Dynamically loads preview mock data ONLY in dev builds (`import.meta.env.DEV`).
 * In production builds Vite tree-shakes `preview-client` out completely.
 */
export async function initApiClient(): Promise<void> {
  if (import.meta.env.DEV && !previewApiInstance) {
    const mod = await import('./preview-client');
    previewApiInstance = mod.previewApi;
  }
}

function activeApi(): ApiClient {
  return isPreviewMode() && previewApiInstance ? previewApiInstance : realApi;
}

export const apiClient: ApiClient = {
  getMe: () => activeApi().getMe(),
  deleteAccount: () => activeApi().deleteAccount(),
  getWeeklyStats: () => activeApi().getWeeklyStats(),
  getAdvancedStats: () => activeApi().getAdvancedStats(),
  getWeeklyDigest: () => activeApi().getWeeklyDigest(),
  getStarsStatus: () => activeApi().getStarsStatus(),
  getSponsorStatus: () => activeApi().getSponsorStatus(),
  redeemPromoCode: (code) => activeApi().redeemPromoCode(code),
  saveAliasNote: (aliasId, note) => activeApi().saveAliasNote(aliasId, note),
  listMyTickets: () => activeApi().listMyTickets(),
  createTicket: (subject, message) => activeApi().createTicket(subject, message),
  listMyTenants: () => activeApi().listMyTenants(),
  submitTenantBot: (body) => activeApi().submitTenantBot(body),
  renewTenantBot: (id, plan) => activeApi().renewTenantBot(id, plan),
  deleteTenantBot: (id) => activeApi().deleteTenantBot(id),
  redeemStarsItem: (itemId) => activeApi().redeemStarsItem(itemId),
  listScheduledPosts: () => activeApi().listScheduledPosts(),
  enqueueScheduledPost: (body) => activeApi().enqueueScheduledPost(body),
  cancelScheduledPost: (id) => activeApi().cancelScheduledPost(id),
  approveMessage: (id) => activeApi().approveMessage(id),
  getReferral: () => activeApi().getReferral(),
  listQuickReplies: () => activeApi().listQuickReplies(),
  addQuickReply: (text) => activeApi().addQuickReply(text),
  deleteQuickReply: (id) => activeApi().deleteQuickReply(id),
  listPolls: () => activeApi().listPolls(),
  createPoll: (q, opts) => activeApi().createPoll(q, opts),
  deletePoll: (id) => activeApi().deletePoll(id),
  listMessages: (params) => activeApi().listMessages(params),
  exportMessagesHtml: () => activeApi().exportMessagesHtml(),
  togglePin: (id) => activeApi().togglePin(id),
  setTag: (id, tag) => activeApi().setTag(id, tag),
  publishToChannel: (id, replyText) => activeApi().publishToChannel(id, replyText),
  exportMessages: () => activeApi().exportMessages(),
  openMessage: (id) => activeApi().openMessage(id),
  getMessageThread: (id) => activeApi().getMessageThread(id),
  toggleStar: (id) => activeApi().toggleStar(id),
  reactMessage: (id, reaction) => activeApi().reactMessage(id, reaction),
  deleteMessage: (id) => activeApi().deleteMessage(id),
  deleteAllRead: () => activeApi().deleteAllRead(),
  replyMessage: (id, text) => activeApi().replyMessage(id, text),
  requestReveal: (id) => activeApi().requestReveal(id),
  reportMessage: (id) => activeApi().reportMessage(id),
  toggleBlockAlias: (aliasId) => activeApi().toggleBlockAlias(aliasId),
  listLinks: () => activeApi().listLinks(),
  createLink: (label) => activeApi().createLink(label),
  patchLink: (id, body) => activeApi().patchLink(id, body),
  getLinkReport: (id) => activeApi().getLinkReport(id),
  deleteLink: (id) => activeApi().deleteLink(id),
  toggleAcceptMessages: () => activeApi().toggleAcceptMessages(),
  updateMediaSettings: (patch) => activeApi().updateMediaSettings(patch),
  listBlockedAliases: () => activeApi().listBlockedAliases(),
  listBlockedWords: () => activeApi().listBlockedWords(),
  addBlockedWord: (word) => activeApi().addBlockedWord(word),
  deleteBlockedWord: (id) => activeApi().deleteBlockedWord(id),
  getAdminStats: () => activeApi().getAdminStats(),
  getAdminDailyStats: () => activeApi().getAdminDailyStats(),
  searchAdminUsers: (q, filter, sort) => activeApi().searchAdminUsers(q, filter, sort),
  getAdminUserAvatarUrl: (id) => activeApi().getAdminUserAvatarUrl(id),
  updateAdminUserPerks: (id, patch) => activeApi().updateAdminUserPerks(id, patch),
  listAdminSponsors: () => activeApi().listAdminSponsors(),
  createAdminSponsor: (body) => activeApi().createAdminSponsor(body),
  toggleAdminSponsor: (id) => activeApi().toggleAdminSponsor(id),
  deleteAdminSponsor: (id) => activeApi().deleteAdminSponsor(id),
  getAdminTopics: () => activeApi().getAdminTopics(),
  patchAdminTopics: (patch) => activeApi().patchAdminTopics(patch),
  testAdminTopics: () => activeApi().testAdminTopics(),
  getAdminFunnel: () => activeApi().getAdminFunnel(),
  getAdminRevenue: () => activeApi().getAdminRevenue(),
  listAdminPromos: () => activeApi().listAdminPromos(),
  createAdminPromo: (body) => activeApi().createAdminPromo(body),
  toggleAdminPromo: (id) => activeApi().toggleAdminPromo(id),
  deleteAdminPromo: (id) => activeApi().deleteAdminPromo(id),
  listAdminTickets: (status) => activeApi().listAdminTickets(status),
  replyAdminTicket: (id, reply, close) => activeApi().replyAdminTicket(id, reply, close),
  getAdminAutoMod: () => activeApi().getAdminAutoMod(),
  patchAdminAutoMod: (patch) => activeApi().patchAdminAutoMod(patch),
  getAdminCms: () => activeApi().getAdminCms(),
  patchAdminCms: (patch) => activeApi().patchAdminCms(patch),
  listAdminTenants: (status) => activeApi().listAdminTenants(status),
  reviewAdminTenant: (id, body) => activeApi().reviewAdminTenant(id, body),
  listPackages: () => activeApi().listPackages(),
  getWallet: () => activeApi().getWallet(),
  createCardOrder: (baseToman) => activeApi().createCardOrder(baseToman),
  createTonOrder: (baseToman) => activeApi().createTonOrder(baseToman),
  verifyTonOrder: (id) => activeApi().verifyTonOrder(id),
  listAdminPackages: () => activeApi().listAdminPackages(),
  upsertAdminPackage: (body) => activeApi().upsertAdminPackage(body),
  deleteAdminPackage: (id) => activeApi().deleteAdminPackage(id),
  getAdminGateways: () => activeApi().getAdminGateways(),
  patchAdminGateways: (patch) => activeApi().patchAdminGateways(patch),
  testAdminSms: (text) => activeApi().testAdminSms(text),
  getLiveTonRate: () => activeApi().getLiveTonRate(),
  listAdminRoles: () => activeApi().listAdminRoles(),
  upsertAdminRole: (body) => activeApi().upsertAdminRole(body),
  deleteAdminRole: (telegramId) => activeApi().deleteAdminRole(telegramId),
  getLegalCaseRecord: (id, j) => activeApi().getLegalCaseRecord(id, j),
  setAdminUserBanned: (id, banned) => activeApi().setAdminUserBanned(id, banned),
  listAdminAudit: (q) => activeApi().listAdminAudit(q),
  getAdminHealth: () => activeApi().getAdminHealth(),
  bulkBanUsers: (ids, banned) => activeApi().bulkBanUsers(ids, banned),
  bulkDismissReports: (ids) => activeApi().bulkDismissReports(ids),
  bulkBanReports: (ids) => activeApi().bulkBanReports(ids),
  getAdminConfig: () => activeApi().getAdminConfig(),
  setAdminConfig: (patch) => activeApi().setAdminConfig(patch),
  listAdminReports: (status, reason) => activeApi().listAdminReports(status, reason),
  getAdminReport: (id) => activeApi().getAdminReport(id),
  banFromReport: (id) => activeApi().banFromReport(id),
  dismissReport: (id) => activeApi().dismissReport(id),
  listAdminBroadcasts: () => activeApi().listAdminBroadcasts(),
  testBroadcast: (text) => activeApi().testBroadcast(text),
  setBroadcastStatus: (id, status) => activeApi().setBroadcastStatus(id, status),
  broadcast: (text, segment) => activeApi().broadcast(text, segment),
};
