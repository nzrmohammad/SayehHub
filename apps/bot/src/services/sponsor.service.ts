import { prisma } from '@sayeh/db';
import type { Bot } from 'grammy';
import { getFeatureFlags } from './config.service.js';
import { TtlCache } from '../lib/ttl-cache.js';

const ACTIVE_SPONSORS_KEY = 'active_sponsors';
const sponsorListCache = new TtlCache<SponsorChannelDTO[]>(30_000, 4);

export interface SponsorChannelDTO {
  id: string;
  username: string;
  title: string;
  inviteUrl: string | null;
  isActive: boolean;
  orderIndex: number;
  maxJoins: number | null;
  joinedCount: number;
  expiresAt: string | null;
}

export interface SponsorCheckResult {
  required: boolean;
  bypassedByPro: boolean;
  missingChannels: SponsorChannelDTO[];
}

function mapSponsor(r: {
  id: string;
  username: string;
  title: string;
  inviteUrl: string | null;
  isActive: boolean;
  orderIndex: number;
  maxJoins: number | null;
  joinedCount: number;
  expiresAt: Date | null;
}): SponsorChannelDTO {
  return {
    id: r.id,
    username: r.username,
    title: r.title,
    inviteUrl: r.inviteUrl,
    isActive: r.isActive,
    orderIndex: r.orderIndex,
    maxJoins: r.maxJoins,
    joinedCount: r.joinedCount,
    expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
  };
}

export async function listSponsorChannels(onlyActive = false): Promise<SponsorChannelDTO[]> {
  if (onlyActive) {
    const cached = sponsorListCache.get(ACTIVE_SPONSORS_KEY);
    if (cached) return cached;
  }
  const rows = await prisma.sponsorChannel.findMany({
    where: onlyActive
      ? {
          isActive: true,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        }
      : {},
    orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
  });
  const mapped = rows
    .filter((r) => !onlyActive || r.maxJoins === null || r.joinedCount < r.maxJoins)
    .map(mapSponsor);
  if (onlyActive) {
    sponsorListCache.set(ACTIVE_SPONSORS_KEY, mapped);
  }
  return mapped;
}

export async function createSponsorChannel(input: {
  username: string;
  title: string;
  inviteUrl?: string | null;
  maxJoins?: number | null;
  expiresInDays?: number | null;
}): Promise<SponsorChannelDTO> {
  const cleanUsername = input.username.trim().replace(/^@/, '');
  const count = await prisma.sponsorChannel.count();
  const expiresAt = input.expiresInDays
    ? new Date(Date.now() + input.expiresInDays * 86_400_000)
    : null;
  const created = await prisma.sponsorChannel.create({
    data: {
      username: cleanUsername,
      title: input.title.trim(),
      inviteUrl: input.inviteUrl?.trim() ? input.inviteUrl.trim() : `https://t.me/${cleanUsername}`,
      orderIndex: count,
      maxJoins: input.maxJoins ?? null,
      expiresAt,
    },
  });
  sponsorListCache.delete(ACTIVE_SPONSORS_KEY);
  return mapSponsor(created);
}

export async function toggleSponsorChannel(id: string): Promise<boolean | null> {
  const existing = await prisma.sponsorChannel.findUnique({
    where: { id },
    select: { isActive: true },
  });
  if (!existing) return null;
  const updated = await prisma.sponsorChannel.update({
    where: { id },
    data: { isActive: !existing.isActive },
    select: { isActive: true },
  });
  sponsorListCache.delete(ACTIVE_SPONSORS_KEY);
  return updated.isActive;
}

export async function deleteSponsorChannel(id: string): Promise<boolean> {
  const res = await prisma.sponsorChannel.deleteMany({ where: { id } });
  if (res.count > 0) {
    sponsorListCache.delete(ACTIVE_SPONSORS_KEY);
  }
  return res.count > 0;
}

/**
 * Checks whether a user must join active sponsor channels.
 * Active Sayeh Pro / Sponsor-Bypass users automatically skip this gate.
 */
export async function checkSponsorMembership(
  bot: Bot,
  telegramId: bigint,
  userId: string,
): Promise<SponsorCheckResult> {
  const [flags, channels, user] = await Promise.all([
    getFeatureFlags(),
    listSponsorChannels(true),
    prisma.user.findUnique({
      where: { id: userId },
      select: { isPro: true, proUntil: true },
    }),
  ]);

  if (!flags.requireSponsorJoin || channels.length === 0) {
    return { required: false, bypassedByPro: false, missingChannels: [] };
  }

  const hasBypass = Boolean(
    user?.isPro && (!user.proUntil || user.proUntil.getTime() > Date.now()),
  );
  if (hasBypass) {
    return { required: false, bypassedByPro: true, missingChannels: [] };
  }

  const missingChannels: SponsorChannelDTO[] = [];
  for (const ch of channels) {
    try {
      const member = await bot.api.getChatMember(`@${ch.username}`, Number(telegramId));
      const joined =
        member.status === 'member' ||
        member.status === 'administrator' ||
        member.status === 'creator';
      if (!joined) {
        missingChannels.push(ch);
      }
    } catch {
      // Keep UX unblocked if bot isn't admin of the channel yet.
    }
  }

  return {
    required: missingChannels.length > 0,
    bypassedByPro: false,
    missingChannels,
  };
}
