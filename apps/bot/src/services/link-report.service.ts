import { prisma } from '@sayeh/db';
import { detectMusicLink, LIMITS } from '@sayeh/shared';

export interface ShareLinkReportDTO {
  linkId: string;
  clickCount: number;
  messageCount: number;
  uniqueSenders: number;
  unreadCount: number;
  unansweredCount: number;
  peakHour: number | null;
  topTag: string | null;
  topReaction: string | null;
  dailySeries: { date: string; count: number }[];
  mediaBreakdown: {
    text: number;
    voice: number;
    photo: number;
    music: number;
    other: number;
  };
}

function getTehranDateKey(date: Date): string {
  const tehranMs = date.getTime() + LIMITS.TEHRAN_UTC_OFFSET_MINUTES * 60_000;
  return new Date(tehranMs).toISOString().slice(0, 10);
}

function getTehranHour(date: Date): number {
  const tehranMs = date.getTime() + LIMITS.TEHRAN_UTC_OFFSET_MINUTES * 60_000;
  return new Date(tehranMs).getUTCHours();
}

function pickTopKey(counts: Map<string, number>): string | null {
  let topKey: string | null = null;
  let topCount = 0;
  for (const [key, count] of counts.entries()) {
    if (count > topCount) {
      topCount = count;
      topKey = key;
    }
  }
  return topKey;
}

export async function getShareLinkReport(
  userId: string,
  linkId: string,
): Promise<ShareLinkReportDTO | null> {
  const link = await prisma.shareLink.findFirst({
    where: { id: linkId, userId },
    select: { id: true, clickCount: true, _count: { select: { messages: true } } },
  });
  if (!link) return null;

  const messages = await prisma.message.findMany({
    where: {
      shareLinkId: link.id,
      recipientId: userId,
      deletedAt: null,
      replyToId: null,
    },
    orderBy: { createdAt: 'desc' },
    take: 2000,
    select: {
      senderId: true,
      mediaType: true,
      text: true,
      tag: true,
      reaction: true,
      isRead: true,
      createdAt: true,
      replies: { select: { id: true }, take: 1 },
    },
  });

  const now = new Date();
  const dailyBuckets = new Map<string, number>();
  for (let i = 6; i >= 0; i -= 1) {
    const day = new Date(now.getTime() - i * 86_400_000);
    dailyBuckets.set(getTehranDateKey(day), 0);
  }

  const senders = new Set<string>();
  const hourCounts = new Array<number>(24).fill(0);
  const tagCounts = new Map<string, number>();
  const reactionCounts = new Map<string, number>();
  const mediaBreakdown = { text: 0, voice: 0, photo: 0, music: 0, other: 0 };
  let unreadCount = 0;
  let unansweredCount = 0;

  for (const msg of messages) {
    senders.add(msg.senderId);
    if (!msg.isRead) unreadCount += 1;
    if (msg.replies.length === 0) unansweredCount += 1;

    const hour = getTehranHour(msg.createdAt);
    hourCounts[hour] = (hourCounts[hour] ?? 0) + 1;

    const dayKey = getTehranDateKey(msg.createdAt);
    if (dailyBuckets.has(dayKey)) {
      dailyBuckets.set(dayKey, (dailyBuckets.get(dayKey) ?? 0) + 1);
    }

    if (msg.tag) tagCounts.set(msg.tag, (tagCounts.get(msg.tag) ?? 0) + 1);
    if (msg.reaction) {
      reactionCounts.set(msg.reaction, (reactionCounts.get(msg.reaction) ?? 0) + 1);
    }

    if (msg.mediaType === 'AUDIO' || detectMusicLink(msg.text) !== null) {
      mediaBreakdown.music += 1;
    } else if (msg.mediaType === 'TEXT') {
      mediaBreakdown.text += 1;
    } else if (msg.mediaType === 'VOICE') {
      mediaBreakdown.voice += 1;
    } else if (msg.mediaType === 'PHOTO') {
      mediaBreakdown.photo += 1;
    } else {
      mediaBreakdown.other += 1;
    }
  }

  let peakHour: number | null = null;
  let peakCount = 0;
  hourCounts.forEach((count, hour) => {
    if (count > peakCount) {
      peakCount = count;
      peakHour = hour;
    }
  });

  return {
    linkId: link.id,
    clickCount: link.clickCount,
    messageCount: link._count.messages,
    uniqueSenders: senders.size,
    unreadCount,
    unansweredCount,
    peakHour,
    topTag: pickTopKey(tagCounts),
    topReaction: pickTopKey(reactionCounts),
    dailySeries: Array.from(dailyBuckets.entries()).map(([date, count]) => ({ date, count })),
    mediaBreakdown,
  };
}
