import { createHmac, timingSafeEqual } from 'node:crypto';

const MEDIA_TOKEN_TTL_SECONDS = 5 * 60;

/**
 * Signs a short-lived HMAC token scoped to a single (messageId, recipientId)
 * so <img> and <audio> tags can load Telegram media safely without exposing BOT_TOKEN.
 */
export function signMediaToken(
  messageId: string,
  recipientId: string,
  secret: string,
  nowUnix = Math.floor(Date.now() / 1000),
): string {
  const exp = nowUnix + MEDIA_TOKEN_TTL_SECONDS;
  const payload = `${messageId}.${recipientId}.${String(exp)}`;
  const sig = createHmac('sha256', secret).update(`media:${payload}`).digest('base64url');
  return `${String(exp)}.${sig}`;
}

export function verifyMediaToken(
  messageId: string,
  recipientId: string,
  token: string,
  secret: string,
  nowUnix = Math.floor(Date.now() / 1000),
): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [expRaw, receivedSig] = parts;
  if (!expRaw || !receivedSig) return false;

  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < nowUnix) return false;

  const payload = `${messageId}.${recipientId}.${expRaw}`;
  const expectedSig = createHmac('sha256', secret).update(`media:${payload}`).digest('base64url');
  const a = Buffer.from(receivedSig);
  const b = Buffer.from(expectedSig);
  return a.length === b.length && timingSafeEqual(a, b);
}
