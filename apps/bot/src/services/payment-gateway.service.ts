import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { prisma, type PackageCategory } from '@sayeh/db';
import { LIMITS } from '@sayeh/shared';
import { parseDepositSms } from './bank-sms-parser.js';
import { TtlCache } from '../lib/ttl-cache.js';

const GATEWAYS_KEY = 'payment_gateways';
const gatewayConfigCache = new TtlCache<StoredGatewayConfig>(60_000, 4);

export interface PaymentGatewayConfigDTO {
  starsEnabled: boolean;
  cardEnabled: boolean;
  tonEnabled: boolean;
  cardNumber: string | null;
  cardHolder: string | null;
  bankName: string | null;
  tomanPerCredit: number;
  tonWalletAddress: string | null;
  tonRateToman: number;
  toncenterApiKeySet: boolean;
  smsWebhookSecretSet: boolean;
}

interface StoredGatewayConfig {
  starsEnabled: boolean;
  cardEnabled: boolean;
  tonEnabled: boolean;
  cardNumber: string | null;
  cardHolder: string | null;
  bankName: string | null;
  tomanPerCredit: number;
  tonWalletAddress: string | null;
  tonRateToman: number;
  toncenterApiKey: string | null;
  smsWebhookSecret: string;
}

const DEFAULT_STORED_GATEWAYS: StoredGatewayConfig = {
  starsEnabled: true,
  cardEnabled: false,
  tonEnabled: false,
  cardNumber: null,
  cardHolder: null,
  bankName: null,
  tomanPerCredit: LIMITS.PRICING.DEFAULT_TOMAN_PER_CREDIT,
  tonWalletAddress: null,
  tonRateToman: LIMITS.PRICING.DEFAULT_TON_RATE_TOMAN,
  toncenterApiKey: null,
  smsWebhookSecret: randomBytes(16).toString('hex'),
};

export async function getRawGatewayConfig(): Promise<StoredGatewayConfig> {
  const cached = gatewayConfigCache.get(GATEWAYS_KEY);
  if (cached) return { ...cached };

  const row = await prisma.appConfig.findUnique({ where: { key: GATEWAYS_KEY } });
  if (typeof row?.value !== 'object' || row.value === null) {
    const fallback = { ...DEFAULT_STORED_GATEWAYS };
    gatewayConfigCache.set(GATEWAYS_KEY, fallback);
    return { ...fallback };
  }
  const r = row.value as Partial<StoredGatewayConfig>;
  const result: StoredGatewayConfig = {
    starsEnabled: typeof r.starsEnabled === 'boolean' ? r.starsEnabled : true,
    cardEnabled: typeof r.cardEnabled === 'boolean' ? r.cardEnabled : false,
    tonEnabled: typeof r.tonEnabled === 'boolean' ? r.tonEnabled : false,
    cardNumber:
      typeof r.cardNumber === 'string' && r.cardNumber.trim() ? r.cardNumber.trim() : null,
    cardHolder:
      typeof r.cardHolder === 'string' && r.cardHolder.trim() ? r.cardHolder.trim() : null,
    bankName: typeof r.bankName === 'string' && r.bankName.trim() ? r.bankName.trim() : null,
    tomanPerCredit:
      typeof r.tomanPerCredit === 'number' && r.tomanPerCredit >= 100
        ? Math.floor(r.tomanPerCredit)
        : LIMITS.PRICING.DEFAULT_TOMAN_PER_CREDIT,
    tonWalletAddress:
      typeof r.tonWalletAddress === 'string' && r.tonWalletAddress.trim()
        ? r.tonWalletAddress.trim()
        : null,
    tonRateToman:
      typeof r.tonRateToman === 'number' && r.tonRateToman >= 1_000
        ? Math.floor(r.tonRateToman)
        : LIMITS.PRICING.DEFAULT_TON_RATE_TOMAN,
    toncenterApiKey:
      typeof r.toncenterApiKey === 'string' && r.toncenterApiKey.trim()
        ? r.toncenterApiKey.trim()
        : null,
    smsWebhookSecret:
      typeof r.smsWebhookSecret === 'string' && r.smsWebhookSecret.length >= 12
        ? r.smsWebhookSecret
        : DEFAULT_STORED_GATEWAYS.smsWebhookSecret,
  };
  gatewayConfigCache.set(GATEWAYS_KEY, result);
  return { ...result };
}

export async function getPublicGatewayConfig(): Promise<PaymentGatewayConfigDTO> {
  const c = await getRawGatewayConfig();
  return {
    starsEnabled: c.starsEnabled,
    cardEnabled: c.cardEnabled,
    tonEnabled: c.tonEnabled,
    cardNumber: c.cardNumber,
    cardHolder: c.cardHolder,
    bankName: c.bankName,
    tomanPerCredit: c.tomanPerCredit,
    tonWalletAddress: c.tonWalletAddress,
    tonRateToman: c.tonRateToman,
    toncenterApiKeySet: Boolean(c.toncenterApiKey),
    smsWebhookSecretSet: Boolean(c.smsWebhookSecret),
  };
}

export async function patchGatewayConfig(
  patch: Partial<StoredGatewayConfig>,
  actorTelegramId: bigint,
): Promise<PaymentGatewayConfigDTO> {
  const current = await getRawGatewayConfig();
  const next: StoredGatewayConfig = { ...current, ...patch };
  await prisma.$transaction([
    prisma.appConfig.upsert({
      where: { key: GATEWAYS_KEY },
      create: { key: GATEWAYS_KEY, value: { ...next } },
      update: { value: { ...next } },
    }),
    prisma.auditLog.create({
      data: {
        actorId: actorTelegramId.toString(),
        action: 'PAYMENT_GATEWAYS_UPDATED',
        targetType: 'AppConfig',
        targetId: GATEWAYS_KEY,
      },
    }),
  ]);
  gatewayConfigCache.set(GATEWAYS_KEY, { ...next });
  return getPublicGatewayConfig();
}

// ── Dynamic Packages & Pricing (StorePackage) ─────────────────────────────
export async function ensureDefaultPackages(): Promise<void> {
  const count = await prisma.storePackage.count();
  if (count > 0) return;

  await prisma.storePackage.createMany({
    skipDuplicates: true,
    data: [
      {
        code: 'extra_link',
        title: '+۱ لینک اختصاصی',
        description: 'ظرفیت ساخت لینک جدید دائمی',
        category: 'USER_PERK',
        priceStars: 25,
        priceToman: 50_000,
        bonusLinks: 1,
        durationDays: 0,
        badge: 'محبوب',
        sortOrder: 1,
      },
      {
        code: 'pro_month',
        title: 'اشتراک Sayeh Pro (۳۰ روزه)',
        description: 'دور زدن اسپانسر + تم‌های پرو + ۱۵ لینک اضافه',
        category: 'USER_PERK',
        priceStars: 100,
        priceToman: 199_000,
        bonusLinks: 15,
        durationDays: 30,
        badge: 'ویژه',
        sortOrder: 2,
      },
      {
        code: 'sponsor_bypass',
        title: 'گذرنامه بدون اسپانسر (۷ روزه)',
        description: 'معافیت موقت از عضویت اجباری کانال اسپانسر',
        category: 'USER_PERK',
        priceStars: 35,
        priceToman: 69_000,
        durationDays: 7,
        badge: 'سریع',
        sortOrder: 3,
      },
      {
        code: 'tenant_pro',
        title: 'ربات اختصاصی Pro',
        description: 'تا ۱۰٬۰۰۰ کاربر • بدون واترمارک • اسپانسر اختصاصی',
        category: 'TENANT_PLAN',
        priceStars: 250,
        priceToman: 490_000,
        maxUsers: 10_000,
        durationDays: 30,
        badge: 'پرفروش',
        sortOrder: 4,
      },
      {
        code: 'tenant_enterprise',
        title: 'ربات اختصاصی Enterprise',
        description: 'تا ۱۰۰٬۰۰۰ کاربر • اولویت سرور و پشتیبانی ویژه',
        category: 'TENANT_PLAN',
        priceStars: 600,
        priceToman: 1_190_000,
        maxUsers: 100_000,
        durationDays: 30,
        badge: 'سازمانی',
        sortOrder: 5,
      },
    ],
  });
}

export async function listStorePackages(onlyActive = false) {
  await ensureDefaultPackages();
  return prisma.storePackage.findMany({
    where: onlyActive ? { isActive: true } : {},
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
}

export async function upsertStorePackage(input: {
  id?: string;
  code: string;
  title: string;
  description: string;
  category: PackageCategory;
  priceStars: number;
  priceToman: number;
  creditReward?: number;
  durationDays?: number;
  maxUsers?: number;
  bonusLinks?: number;
  badge?: string | null;
  isActive?: boolean;
}) {
  if (input.id) {
    return prisma.storePackage.update({
      where: { id: input.id },
      data: {
        title: input.title,
        description: input.description,
        category: input.category,
        priceStars: input.priceStars,
        priceToman: input.priceToman,
        creditReward: input.creditReward ?? 0,
        durationDays: input.durationDays ?? 30,
        maxUsers: input.maxUsers ?? 0,
        bonusLinks: input.bonusLinks ?? 0,
        badge: input.badge ?? null,
        isActive: input.isActive ?? true,
      },
    });
  }
  const sortOrder = await prisma.storePackage.count();
  return prisma.storePackage.create({
    data: {
      code: input.code.trim().toLowerCase(),
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      priceStars: input.priceStars,
      priceToman: input.priceToman,
      creditReward: input.creditReward ?? 0,
      durationDays: input.durationDays ?? 30,
      maxUsers: input.maxUsers ?? 0,
      bonusLinks: input.bonusLinks ?? 0,
      badge: input.badge ?? null,
      isActive: input.isActive ?? true,
      sortOrder,
    },
  });
}

export async function deleteStorePackage(id: string): Promise<boolean> {
  const res = await prisma.storePackage.deleteMany({ where: { id } });
  return res.count > 0;
}

// ── Card-to-Card Unique Amount & TON Invoices ─────────────────────────────
export async function createCardTopupOrder(userId: string, baseToman: number) {
  const cfg = await getRawGatewayConfig();
  if (!cfg.cardEnabled || !cfg.cardNumber) {
    return { ok: false as const, reason: 'CARD_DISABLED' };
  }

  const activeOrders = await prisma.paymentOrder.findMany({
    where: { gateway: 'CARD_TO_CARD', status: 'PENDING', expiresAt: { gt: new Date() } },
    select: { uniqueToman: true },
  });
  const used = new Set(activeOrders.map((o) => o.uniqueToman));

  let uniqueToman: number | null = null;
  for (let i = 0; i < 30; i += 1) {
    const suffix = randomInt(101, 999);
    const candidate = baseToman + suffix;
    if (!used.has(candidate)) {
      uniqueToman = candidate;
      break;
    }
  }
  if (!uniqueToman) {
    return { ok: false as const, reason: 'COLLISION' };
  }

  const creditAmount = Math.max(1, Math.floor(baseToman / cfg.tomanPerCredit));
  const order = await prisma.paymentOrder.create({
    data: {
      code: `C2C-${randomBytes(3).toString('hex').toUpperCase()}`,
      userId,
      gateway: 'CARD_TO_CARD',
      baseToman,
      uniqueToman,
      creditAmount,
      expiresAt: new Date(Date.now() + 45 * 60_000),
    },
  });

  return {
    ok: true as const,
    order,
    cardNumber: cfg.cardNumber,
    cardHolder: cfg.cardHolder,
    bankName: cfg.bankName,
  };
}

export async function createTonTopupOrder(userId: string, baseToman: number) {
  const cfg = await getRawGatewayConfig();
  if (!cfg.tonEnabled || !cfg.tonWalletAddress) {
    return { ok: false as const, reason: 'TON_DISABLED' };
  }
  const tonAmount = Math.ceil((baseToman / cfg.tonRateToman) * 1000) / 1000;
  const expectedTon = tonAmount.toFixed(3);
  const code = `CR${randomBytes(4).toString('hex').toUpperCase()}`;
  const creditAmount = Math.max(1, Math.floor(baseToman / cfg.tomanPerCredit));

  const order = await prisma.paymentOrder.create({
    data: {
      code,
      userId,
      gateway: 'TON',
      baseToman,
      creditAmount,
      expectedTon,
      tonAddress: cfg.tonWalletAddress,
      memo: code,
      expiresAt: new Date(Date.now() + 60 * 60_000),
    },
  });
  return { ok: true as const, order };
}

export async function processBankSmsWebhook(smsText: string, providedSecret: string) {
  const cfg = await getRawGatewayConfig();
  const a = Buffer.from(cfg.smsWebhookSecret, 'utf8');
  const b = Buffer.from(providedSecret, 'utf8');
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false as const, reason: 'INVALID_SECRET' };
  }

  if (!cfg.cardEnabled) {
    return { ok: true as const, matched: false, reason: 'CARD_DISABLED' };
  }

  const parsed = parseDepositSms(smsText);
  if (!parsed) {
    return { ok: true as const, matched: false, reason: 'NOT_DEPOSIT_SMS' };
  }

  const order = await prisma.paymentOrder.findFirst({
    where: {
      gateway: 'CARD_TO_CARD',
      status: 'PENDING',
      uniqueToman: parsed.amountToman,
      expiresAt: { gt: new Date() },
    },
  });
  if (!order) {
    return { ok: true as const, matched: false, amountToman: parsed.amountToman };
  }

  const credited = await prisma.$transaction(async (tx) => {
    const upd = await tx.paymentOrder.updateMany({
      where: { id: order.id, status: 'PENDING' },
      data: { status: 'PAID', paidAt: new Date(), rawSmsSnippet: parsed.rawText },
    });
    if (upd.count === 1) {
      await tx.creditTransaction.create({
        data: {
          userId: order.userId,
          delta: order.creditAmount,
          reason: `CARD_TOPUP_${order.code}`,
          referenceId: order.id,
        },
      });
      return true;
    }
    return false;
  });

  if (!credited) {
    return { ok: true as const, matched: false, amountToman: parsed.amountToman };
  }

  return {
    ok: true as const,
    matched: true,
    orderCode: order.code,
    amountToman: parsed.amountToman,
    credited: order.creditAmount,
  };
}

/**
 * Checks pending TON orders against Toncenter API (ported from Multi_Downloader crypto_gateway.py).
 */
export async function verifyTonOrderByPolling(orderId: string, userId: string) {
  const cfg = await getRawGatewayConfig();
  if (!cfg.tonEnabled || !cfg.tonWalletAddress) {
    return { ok: false as const, reason: 'TON_DISABLED' };
  }
  const order = await prisma.paymentOrder.findFirst({
    where: { id: orderId, userId, gateway: 'TON' },
  });
  if (!order) return { ok: false as const, reason: 'NOT_FOUND' };
  if (order.status === 'PAID') return { ok: true as const, status: 'PAID' as const };
  if (order.expiresAt.getTime() <= Date.now()) {
    return { ok: true as const, status: 'EXPIRED' as const };
  }

  const headers: Record<string, string> = cfg.toncenterApiKey
    ? { 'X-API-Key': cfg.toncenterApiKey }
    : {};
  const res = await fetch(
    `https://toncenter.com/api/v2/getTransactions?address=${encodeURIComponent(order.tonAddress ?? cfg.tonWalletAddress)}&limit=25`,
    { headers, signal: AbortSignal.timeout(8000) },
  );
  if (!res.ok) return { ok: true as const, status: 'PENDING' as const };

  const data = (await res.json()) as {
    result?: {
      transaction_id?: { hash?: string };
      in_msg?: { value?: string; message?: string };
    }[];
  };
  const expectedNano = Number(order.expectedTon ?? '0') * 1e9 * 0.99;

  for (const tx of data.result ?? []) {
    const hash = tx.transaction_id?.hash ?? '';
    const valueNano = Number(tx.in_msg?.value ?? '0');
    const memo = (tx.in_msg?.message ?? '').trim();
    if (hash && memo === order.memo && valueNano >= expectedNano) {
      const creditedNow = await prisma.$transaction(async (p) => {
        const replay = await p.paymentOrder.findFirst({
          where: { txHash: hash, status: 'PAID' },
          select: { id: true },
        });
        if (replay) return false;
        const upd = await p.paymentOrder.updateMany({
          where: { id: order.id, status: 'PENDING' },
          data: { status: 'PAID', txHash: hash, paidAt: new Date() },
        });
        if (upd.count === 1) {
          await p.creditTransaction.create({
            data: {
              userId: order.userId,
              delta: order.creditAmount,
              reason: `TON_TOPUP_${order.code}`,
              referenceId: hash.slice(0, 32),
            },
          });
          return true;
        }
        return false;
      });
      if (!creditedNow) {
        continue;
      }
      return {
        ok: true as const,
        status: 'PAID' as const,
        txHash: hash,
      };
    }
  }

  return { ok: true as const, status: 'PENDING' as const };
}

export async function getOwnerWalletSummary(userId: string) {
  const [balanceAgg, botsCount, transactions, orders, gateways] = await Promise.all([
    prisma.creditTransaction.aggregate({ where: { userId }, _sum: { delta: true } }),
    prisma.tenantBot.count({ where: { ownerId: userId } }),
    prisma.creditTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 25,
    }),
    prisma.paymentOrder.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 15,
    }),
    getPublicGatewayConfig(),
  ]);

  return {
    hasBot: botsCount > 0,
    botsCount,
    balanceCredits: balanceAgg._sum.delta ?? 0,
    balanceTomanEstimate: (balanceAgg._sum.delta ?? 0) * gateways.tomanPerCredit,
    gateways,
    transactions: transactions.map((t) => ({
      id: t.id,
      delta: t.delta,
      reason: t.reason,
      createdAt: t.createdAt.toISOString(),
    })),
    orders: orders.map((o) => ({
      id: o.id,
      code: o.code,
      gateway: o.gateway,
      baseToman: o.baseToman,
      uniqueToman: o.uniqueToman,
      creditAmount: o.creditAmount,
      expectedTon: o.expectedTon,
      tonAddress: o.tonAddress,
      memo: o.memo,
      status: o.status,
      expiresAt: o.expiresAt.toISOString(),
      createdAt: o.createdAt.toISOString(),
    })),
  };
}
