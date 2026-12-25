import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

const telegramUserSchema = z.object({
  id: z.number().int().positive(),
  first_name: z.string().min(1),
  username: z.string().optional(),
  language_code: z.string().optional(),
});

export type VerifiedTelegramUser = z.infer<typeof telegramUserSchema>;

const MAX_AUTH_AGE_SECONDS = 24 * 60 * 60;

/**
 * Verifies Telegram Mini App `initData` using HMAC-SHA256 per official spec.
 * Never trust a client-supplied user ID directly.
 */
export function verifyTelegramInitData(
  initData: string,
  botToken: string,
  nowUnixSeconds = Math.floor(Date.now() / 1000),
): VerifiedTelegramUser | null {
  if (!initData.trim()) return null;

  const params = new URLSearchParams(initData);
  const receivedHash = params.get('hash');
  if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash)) {
    return null;
  }

  const authDateRaw = params.get('auth_date');
  const authDate = authDateRaw ? Number(authDateRaw) : NaN;
  if (!Number.isFinite(authDate) || nowUnixSeconds - authDate > MAX_AUTH_AGE_SECONDS) {
    return null;
  }

  params.delete('hash');
  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');

  const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const computedHashHex = createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  const a = Buffer.from(receivedHash, 'hex');
  const b = Buffer.from(computedHashHex, 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return null;
  }

  const userJson = params.get('user');
  if (!userJson) return null;

  try {
    const parsed = telegramUserSchema.safeParse(JSON.parse(userJson));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
