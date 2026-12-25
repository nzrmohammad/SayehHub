import * as base from './preview-base-data';
import * as mock from './preview-mock-data';

export const pv = {
  previewAcceptsMessages: base._previewAcceptsMessages,
  previewMaintenance: base._previewMaintenance,
  previewFlags: base._previewFlags,
  previewTopicConfig: base._previewTopicConfig,
  previewAutoMod: base._previewAutoMod,
  previewCms: base._previewCms,
  previewPromos: base._previewPromos,
  previewPackages: base._previewPackages,
  previewRoles: base._previewRoles,
  previewGateways: base._previewGateways,
  previewOrders: base._previewOrders,
  previewTickets: base._previewTickets,
  previewTenants: base._previewTenants,
  previewCreditBalance: base._previewCreditBalance,
  previewIsPro: base._previewIsPro,
  previewProUntil: base._previewProUntil,
  previewSponsors: base._previewSponsors,
  previewScheduledPosts: base._previewScheduledPosts,
  previewSettings: base._previewSettings,
  previewQuickReplies: base._previewQuickReplies,
  previewPolls: base._previewPolls,
  previewMessages: mock._previewMessages,
  previewLinks: mock._previewLinks,
  previewBlocked: mock._previewBlocked,
  previewWords: mock._previewWords,
  previewReports: mock._previewReports,
  previewUsers: mock._previewUsers,
  previewBroadcasts: mock._previewBroadcasts,
  previewAudit: mock._previewAudit,
};

export function computeCounts() {
  const receivedCount = pv.previewMessages.length;
  const unreadCount = pv.previewMessages.filter((m) => !m.isRead).length;
  return { receivedCount, unreadCount };
}
