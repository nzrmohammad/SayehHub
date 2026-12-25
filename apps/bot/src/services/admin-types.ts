import type { MessageMediaType } from '@sayeh/db';

export interface AdminStatsDTO {
  totalUsers: number;
  activeUsers: number;
  bannedUsers: number;
  totalMessages: number;
  openReports: number;
  todayNewUsers: number;
  todayMessages: number;
  todayReports: number;
}

export interface DailyPointDTO {
  date: string;
  newUsers: number;
  messagesSent: number;
  reportsOpened: number;
}

export interface AdminUserDTO {
  id: string;
  telegramId: string;
  username: string | null;
  firstName: string | null;
  isActive: boolean;
  isBanned: boolean;
  isPro: boolean;
  proUntil: string | null;
  bonusLinkSlots: number;
  receivedCount: number;
  sentCount: number;
  sentLast24h: number;
  openReportsCount: number;
  creditBalance: number;
  linksCount: number;
  createdAt: Date;
}

export interface AdminUserFilterOptions {
  query?: string;
  filter?: 'all' | 'active' | 'banned' | 'pro' | 'high_activity';
  sort?: 'newest' | 'most_received' | 'most_sent';
}

export interface AdminReportSummaryDTO {
  id: string;
  messageId: string;
  mediaType: MessageMediaType;
  snippet: string;
  reason: string | null;
  status: string;
  senderSentLast24h: number;
  createdAt: Date;
}

export interface AdminReportDetailDTO {
  id: string;
  messageId: string;
  mediaType: MessageMediaType;
  text: string | null;
  senderBanned: boolean;
}

export interface AuditLogDTO {
  id: string;
  actorId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  createdAt: Date;
}

export interface BroadcastDTO {
  id: string;
  text: string;
  segment: string;
  status: string;
  totalCount: number;
  sentCount: number;
  failedCount: number;
  createdAt: Date;
}

export interface SystemHealthDTO {
  dbLatencyMs: number;
  uptimeSeconds: number;
  memoryRssMb: number;
  memoryHeapMb: number;
  serverRamTotalMb: number;
  serverRamUsedMb: number;
  serverRamPercent: number;
  cpuCores: number;
  cpuLoad1m: number;
  platform: string;
  activeTenantBots: number;
  pendingTenantBots: number;
  runningBroadcasts: number;
  pausedBroadcasts: number;
  pendingScheduledPosts: number;
  lastHourErrors403: number;
  lastHourErrors429: number;
}
