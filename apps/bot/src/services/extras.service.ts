import { prisma } from '@sayeh/db';
import { escapeHtml, LIMITS, toPersianDigits } from '@sayeh/shared';
import { env } from '../config/env.js';
import { evictTenantBot } from './tenant-dispatcher.service.js';

function pickTopEntry(counts: Map<string, number>): string | null {
  let top: string | null = null;
  let best = 0;
  for (const [k, v] of counts.entries()) {
    if (v > best) {
      best = v;
      top = k;
    }
  }
  return top;
}

export interface AdvancedUserStatsDTO {
  peakHour: number | null;
  replyRatePercent: number;
  topLinkLabel: string | null;
  topLinkClicks: number;
}

export async function getAdvancedUserStats(userId: string): Promise<AdvancedUserStatsDTO> {
  const [messages, totalMessagesCount, repliedMessagesCount, topLink] = await Promise.all([
    prisma.message.findMany({
      where: { recipientId: userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
      take: 1000,
    }),
    prisma.message.count({
      where: { recipientId: userId, deletedAt: null },
    }),
    prisma.message.count({
      where: { recipientId: userId, deletedAt: null, replies: { some: {} } },
    }),
    prisma.shareLink.findFirst({
      where: { userId },
      orderBy: { clickCount: 'desc' },
      select: { label: true, code: true, clickCount: true },
    }),
  ]);

  let peakHour: number | null = null;
  if (messages.length > 0) {
    const hours = new Array<number>(24).fill(0);
    for (const m of messages) {
      const tehranHour = new Date(
        m.createdAt.getTime() + LIMITS.TEHRAN_UTC_OFFSET_MINUTES * 60_000,
      ).getUTCHours();
      hours[tehranHour] = (hours[tehranHour] ?? 0) + 1;
    }
    let bestCount = -1;
    for (let h = 0; h < 24; h += 1) {
      const c = hours[h] ?? 0;
      if (c > bestCount) {
        bestCount = c;
        peakHour = h;
      }
    }
  }

  const replyRatePercent =
    totalMessagesCount > 0
      ? Math.min(100, Math.round((repliedMessagesCount / totalMessagesCount) * 100))
      : 0;

  return {
    peakHour,
    replyRatePercent,
    topLinkLabel: topLink ? (topLink.label ?? topLink.code) : null,
    topLinkClicks: topLink?.clickCount ?? 0,
  };
}

export function buildKeepsakeHtml(
  items: {
    sender: string;
    text: string | null;
    mediaType: string;
    createdAt: string;
    isStarred: boolean;
  }[],
): string {
  const cards = items
    .map(
      (m) => `
      <article class="card">
        <div class="meta">
          <strong>${escapeHtml(m.sender)}${m.isStarred ? ' ⭐' : ''}</strong>
          <span>${escapeHtml(new Date(m.createdAt).toLocaleString('fa-IR'))}</span>
        </div>
        <p>${m.text ? escapeHtml(m.text) : `[${escapeHtml(m.mediaType)}]`}</p>
      </article>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>کتابچه یادگاری سایه</title>
<style>
  body{margin:0;padding:32px 16px;background:#0b0d12;color:#f3f5f9;font-family:Tahoma,sans-serif}
  .wrap{max-width:680px;margin:0 auto;display:flex;flex-direction:column;gap:14px}
  h1{margin:0;font-size:24px;color:#2dd4bf}
  .sub{margin:0 0 12px;color:#a3aec2;font-size:13px}
  .card{background:#141824;border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:16px}
  .meta{display:flex;justify-content:space-between;font-size:12px;color:#a3aec2;margin-bottom:8px}
  .meta strong{color:#f3f5f9}
  p{margin:0;line-height:1.8;white-space:pre-wrap}
  @media print{body{background:#fff;color:#111}.card{border-color:#ddd;background:#f9f9fb}}
</style>
</head>
<body>
  <main class="wrap">
    <h1>کتابچه یادگاری سایه</h1>
    <p class="sub">مجموع: ${toPersianDigits(items.length)} پیام • خروجی گرفته شده از @${escapeHtml(env.BOT_USERNAME)}</p>
    ${cards}
  </main>
</body>
</html>`;
}

export async function deleteUserAccount(userId: string): Promise<boolean> {
  const ownedTenants = await prisma.tenantBot.findMany({
    where: { ownerId: userId },
    select: { id: true },
  });
  const res = await prisma.user.deleteMany({ where: { id: userId } });
  if (res.count > 0) {
    for (const tenant of ownedTenants) {
      evictTenantBot(tenant.id);
    }
  }
  return res.count > 0;
}

export interface WeeklyDigestDTO {
  weekMessages: number;
  unansweredCount: number;
  topTag: string | null;
  topReaction: string | null;
  peakHour: number | null;
  totalTipStars: number;
}

export async function getUserWeeklyDigest(userId: string): Promise<WeeklyDigestDTO> {
  const since = new Date(Date.now() - 7 * 86_400_000);
  const [recent, weekMessages, unansweredCount] = await Promise.all([
    prisma.message.findMany({
      where: { recipientId: userId, deletedAt: null, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      select: { tag: true, reaction: true, tipStars: true, createdAt: true },
      take: 2000,
    }),
    prisma.message.count({
      where: { recipientId: userId, deletedAt: null, createdAt: { gte: since } },
    }),
    prisma.message.count({
      where: { recipientId: userId, deletedAt: null, isApproved: true, replies: { none: {} } },
    }),
  ]);

  const tagCounts = new Map<string, number>();
  const rxCounts = new Map<string, number>();
  const hourCounts = new Array<number>(24).fill(0);
  let totalTipStars = 0;

  for (const m of recent) {
    if (m.tag) tagCounts.set(m.tag, (tagCounts.get(m.tag) ?? 0) + 1);
    if (m.reaction) rxCounts.set(m.reaction, (rxCounts.get(m.reaction) ?? 0) + 1);
    totalTipStars += m.tipStars;
    const tehranHour = new Date(
      m.createdAt.getTime() + LIMITS.TEHRAN_UTC_OFFSET_MINUTES * 60_000,
    ).getUTCHours();
    hourCounts[tehranHour] = (hourCounts[tehranHour] ?? 0) + 1;
  }

  const topTag = pickTopEntry(tagCounts);
  const topReaction = pickTopEntry(rxCounts);

  let peakHour: number | null = null;
  let bestHour = 0;
  for (let h = 0; h < 24; h += 1) {
    const c = hourCounts[h] ?? 0;
    if (c > bestHour) {
      bestHour = c;
      peakHour = h;
    }
  }

  return {
    weekMessages,
    unansweredCount,
    topTag,
    topReaction,
    peakHour,
    totalTipStars,
  };
}
