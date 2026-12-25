import { prisma } from '@sayeh/db';
import { LIMITS, STARS_CATALOG } from '@sayeh/shared';

export interface StarsStatusDTO {
  balance: number;
  isPro: boolean;
  proUntil: string | null;
  bonusLinkSlots: number;
  catalog: typeof STARS_CATALOG;
}

export async function getUserCreditBalance(userId: string): Promise<number> {
  const agg = await prisma.creditTransaction.aggregate({
    where: { userId },
    _sum: { delta: true },
  });
  return agg._sum.delta ?? 0;
}

export async function getStarsStatus(userId: string): Promise<StarsStatusDTO> {
  const [balance, user] = await Promise.all([
    getUserCreditBalance(userId),
    prisma.user.findUnique({
      where: { id: userId },
      select: { isPro: true, proUntil: true, bonusLinkSlots: true },
    }),
  ]);
  const activePro = Boolean(
    user?.isPro && (!user.proUntil || user.proUntil.getTime() > Date.now()),
  );
  return {
    balance,
    isPro: activePro,
    proUntil: user?.proUntil ? user.proUntil.toISOString() : null,
    bonusLinkSlots: user?.bonusLinkSlots ?? 0,
    catalog: STARS_CATALOG,
  };
}

/**
 * Redeems in-app Stars credits for privacy-preserving perks (extra links or Sayeh Pro).
 * Strictly transactional and append-only ledger backed.
 */
export async function redeemCatalogItem(
  userId: string,
  itemId: 'extra_link' | 'pro_month' | 'sponsor_bypass',
): Promise<{ ok: true; balance: number; isPro: boolean } | { ok: false; reason: 'insufficient' }> {
  const item = STARS_CATALOG.find((c) => c.id === itemId);
  if (!item || item.creditCost <= 0) {
    return { ok: false, reason: 'insufficient' };
  }

  return prisma.$transaction(async (tx) => {
    // Row-level lock prevents concurrent double-spending of credit balance.
    await tx.$executeRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const agg = await tx.creditTransaction.aggregate({
      where: { userId },
      _sum: { delta: true },
    });
    const balance = agg._sum.delta ?? 0;
    if (balance < item.creditCost) {
      return { ok: false, reason: 'insufficient' as const };
    }

    await tx.creditTransaction.create({
      data: {
        userId,
        delta: -item.creditCost,
        reason: `REDEEM_${itemId.toUpperCase()}`,
      },
    });

    let nextIsPro = true;
    if (itemId === 'extra_link') {
      const currentUser = await tx.user.update({
        where: { id: userId },
        data: { bonusLinkSlots: { increment: 1 } },
        select: { isPro: true, proUntil: true },
      });
      nextIsPro =
        currentUser.isPro && (!currentUser.proUntil || currentUser.proUntil.getTime() > Date.now());
    } else {
      const days = itemId === 'pro_month' ? 30 : 7;
      const existing = await tx.user.findUnique({
        where: { id: userId },
        select: { proUntil: true },
      });
      const base =
        existing?.proUntil && existing.proUntil.getTime() > Date.now()
          ? existing.proUntil.getTime()
          : Date.now();
      await tx.user.update({
        where: { id: userId },
        data: {
          isPro: true,
          proUntil: new Date(base + days * 86_400_000),
          ...(itemId === 'pro_month'
            ? { bonusLinkSlots: { increment: LIMITS.MAX_LINKS_PRO_BONUS } }
            : {}),
        },
      });
    }

    return {
      ok: true as const,
      balance: balance - item.creditCost,
      isPro: nextIsPro,
    };
  });
}

/**
 * Records an anonymous Stars tip or priority highlight paid by a sender using credits.
 * Recipient only sees the tipStars count / golden highlight — never sender identity.
 */
export async function sendAnonymousTipOrHighlight(input: {
  senderUserId: string;
  messageId: string;
  tipStars: number;
  highlight: boolean;
}): Promise<{ ok: true; balance: number } | { ok: false; reason: 'insufficient' | 'not_found' }> {
  const highlightCost = input.highlight ? LIMITS.PRICING.HIGHLIGHT_COST_CREDITS : 0;
  const totalCost = Math.max(0, input.tipStars) + highlightCost;
  if (totalCost <= 0) {
    return { ok: false, reason: 'not_found' };
  }

  return prisma.$transaction(async (tx) => {
    const msg = await tx.message.findFirst({
      where: { id: input.messageId, senderId: input.senderUserId, deletedAt: null },
      select: { id: true, recipientId: true },
    });
    if (!msg) return { ok: false, reason: 'not_found' as const };

    await tx.$executeRaw`SELECT id FROM "User" WHERE id = ${input.senderUserId} FOR UPDATE`;
    const agg = await tx.creditTransaction.aggregate({
      where: { userId: input.senderUserId },
      _sum: { delta: true },
    });
    const balance = agg._sum.delta ?? 0;
    if (balance < totalCost) {
      return { ok: false, reason: 'insufficient' as const };
    }

    await tx.creditTransaction.create({
      data: {
        userId: input.senderUserId,
        delta: -totalCost,
        reason: input.highlight ? 'HIGHLIGHT_AND_TIP' : 'ANONYMOUS_TIP',
        referenceId: msg.id,
      },
    });

    if (input.tipStars > 0) {
      // Platform retains 10% fee; recipient gets 90% anonymously.
      const recipientShare = Math.max(
        1,
        Math.floor(input.tipStars * LIMITS.PRICING.TIP_RECIPIENT_SHARE),
      );
      await tx.creditTransaction.create({
        data: {
          userId: msg.recipientId,
          delta: recipientShare,
          reason: 'ANONYMOUS_TIP_RECEIVED',
          referenceId: msg.id,
        },
      });
    }

    await tx.message.update({
      where: { id: msg.id },
      data: {
        ...(input.tipStars > 0 ? { tipStars: { increment: input.tipStars } } : {}),
        ...(input.highlight ? { isHighlighted: true } : {}),
      },
    });

    return { ok: true as const, balance: balance - totalCost };
  });
}
