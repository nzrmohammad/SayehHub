import { Prisma, prisma } from '@sayeh/db';

const REFERRALS_PER_BONUS_LINK = 3;
const MAX_BONUS_LINKS = 15;

export interface ReferralSummaryDTO {
  referralCode: string;
  invitedCount: number;
  bonusLinkSlots: number;
  nextBonusAt: number;
  creditBalance: number;
}

export async function registerReferralIfEligible(
  referrerTelegramId: bigint,
  referredUserId: string,
): Promise<boolean> {
  const referrer = await prisma.user.findUnique({
    where: { telegramId: referrerTelegramId },
    select: { id: true },
  });
  if (!referrer || referrer.id === referredUserId) {
    return false;
  }

  const existing = await prisma.referral.findUnique({
    where: { referredId: referredUserId },
    select: { id: true },
  });
  if (existing) {
    return false;
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.referral.create({
        data: { referrerId: referrer.id, referredId: referredUserId },
      });

      await tx.creditTransaction.create({
        data: {
          userId: referrer.id,
          delta: 10,
          reason: 'REFERRAL_BONUS',
          referenceId: referredUserId,
        },
      });

      // Award +1 slot per milestone regardless of slots bought via Stars/Pro/Promo.
      const totalInvited = await tx.referral.count({ where: { referrerId: referrer.id } });
      if (
        totalInvited % REFERRALS_PER_BONUS_LINK === 0 &&
        totalInvited / REFERRALS_PER_BONUS_LINK <= MAX_BONUS_LINKS
      ) {
        await tx.user.update({
          where: { id: referrer.id },
          data: { bonusLinkSlots: { increment: 1 } },
        });
      }
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return false;
    }
    throw err;
  }

  return true;
}

export async function getReferralSummary(userId: string): Promise<ReferralSummaryDTO> {
  const [user, invitedCount, creditAgg] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { telegramId: true, bonusLinkSlots: true },
    }),
    prisma.referral.count({ where: { referrerId: userId } }),
    prisma.creditTransaction.aggregate({
      where: { userId },
      _sum: { delta: true },
    }),
  ]);

  const remainder = invitedCount % REFERRALS_PER_BONUS_LINK;
  return {
    referralCode: `ref_${user?.telegramId.toString() ?? ''}`,
    invitedCount,
    bonusLinkSlots: user?.bonusLinkSlots ?? 0,
    nextBonusAt: REFERRALS_PER_BONUS_LINK - remainder,
    creditBalance: creditAgg._sum.delta ?? 0,
  };
}
