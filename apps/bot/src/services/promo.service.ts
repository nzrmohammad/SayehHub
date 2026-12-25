import { Prisma, prisma, type PromoRewardType } from '@sayeh/db';

export interface PromoCodeDTO {
  id: string;
  code: string;
  rewardType: PromoRewardType;
  rewardValue: number;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export async function listPromoCodes(): Promise<PromoCodeDTO[]> {
  const rows = await prisma.promoCode.findMany({
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    rewardType: r.rewardType,
    rewardValue: r.rewardValue,
    maxUses: r.maxUses,
    usedCount: r.usedCount,
    isActive: r.isActive,
    expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function createPromoCode(input: {
  code: string;
  rewardType: PromoRewardType;
  rewardValue: number;
  maxUses?: number | null;
  expiresInDays?: number | null;
}): Promise<PromoCodeDTO> {
  const normalized = input.code.trim().toUpperCase();
  const expiresAt = input.expiresInDays
    ? new Date(Date.now() + input.expiresInDays * 86_400_000)
    : null;
  const r = await prisma.promoCode.create({
    data: {
      code: normalized,
      rewardType: input.rewardType,
      rewardValue: input.rewardValue,
      maxUses: input.maxUses ?? null,
      expiresAt,
    },
  });
  return {
    id: r.id,
    code: r.code,
    rewardType: r.rewardType,
    rewardValue: r.rewardValue,
    maxUses: r.maxUses,
    usedCount: r.usedCount,
    isActive: r.isActive,
    expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  };
}

export async function togglePromoCode(id: string): Promise<boolean | null> {
  const existing = await prisma.promoCode.findUnique({ where: { id }, select: { isActive: true } });
  if (!existing) return null;
  const updated = await prisma.promoCode.update({
    where: { id },
    data: { isActive: !existing.isActive },
    select: { isActive: true },
  });
  return updated.isActive;
}

export async function deletePromoCode(id: string): Promise<boolean> {
  const res = await prisma.promoCode.deleteMany({ where: { id } });
  return res.count > 0;
}

export async function redeemPromoCode(
  userId: string,
  rawCode: string,
): Promise<
  | { ok: true; rewardType: PromoRewardType; rewardValue: number }
  | { ok: false; reason: 'invalid' | 'expired' | 'exhausted' | 'already_used' }
> {
  const code = rawCode.trim().toUpperCase();
  const promo = await prisma.promoCode.findUnique({ where: { code } });
  if (!promo?.isActive) {
    return { ok: false, reason: 'invalid' };
  }
  if (promo.expiresAt && promo.expiresAt.getTime() <= Date.now()) {
    return { ok: false, reason: 'expired' };
  }
  if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) {
    return { ok: false, reason: 'exhausted' };
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const already = await tx.promoRedemption.findUnique({
        where: { promoCodeId_userId: { promoCodeId: promo.id, userId } },
        select: { id: true },
      });
      if (already) {
        return { ok: false, reason: 'already_used' as const };
      }

      // Atomic conditional increment prevents concurrent oversubscription of maxUses or expired codes.
      const claimed = await tx.promoCode.updateMany({
        where: {
          id: promo.id,
          isActive: true,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          ...(promo.maxUses !== null ? { usedCount: { lt: promo.maxUses } } : {}),
        },
        data: { usedCount: { increment: 1 } },
      });
      if (claimed.count === 0) {
        return { ok: false, reason: 'exhausted' as const };
      }

      await tx.promoRedemption.create({ data: { promoCodeId: promo.id, userId } });

      if (promo.rewardType === 'CREDITS') {
        await tx.creditTransaction.create({
          data: { userId, delta: promo.rewardValue, reason: `PROMO_${promo.code}` },
        });
      } else if (promo.rewardType === 'EXTRA_LINKS') {
        await tx.user.update({
          where: { id: userId },
          data: { bonusLinkSlots: { increment: promo.rewardValue } },
        });
      } else {
        const u = await tx.user.findUnique({ where: { id: userId }, select: { proUntil: true } });
        const base =
          u?.proUntil && u.proUntil.getTime() > Date.now() ? u.proUntil.getTime() : Date.now();
        await tx.user.update({
          where: { id: userId },
          data: { isPro: true, proUntil: new Date(base + promo.rewardValue * 86_400_000) },
        });
      }

      return {
        ok: true as const,
        rewardType: promo.rewardType,
        rewardValue: promo.rewardValue,
      };
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return { ok: false, reason: 'already_used' };
    }
    throw err;
  }
}
