import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifyTelegramInitData } from './telegram-auth.js';

function buildSignedInitData(
  botToken: string,
  user: { id: number; first_name: string; username?: string },
  authDate: number,
): string {
  const params = new URLSearchParams({
    auth_date: String(authDate),
    user: JSON.stringify(user),
  });
  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');
  const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const hash = createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
  params.set('hash', hash);
  return params.toString();
}

describe('verifyTelegramInitData', () => {
  const token = '123456:TEST_TOKEN_SECRET';
  const now = 1_700_000_000;

  it('accepts validly signed fresh initData', () => {
    const initData = buildSignedInitData(token, { id: 42, first_name: 'Ali' }, now - 30);
    expect(verifyTelegramInitData(initData, token, now)).toEqual({ id: 42, first_name: 'Ali' });
  });

  it('rejects tampered initData', () => {
    const initData = buildSignedInitData(token, { id: 42, first_name: 'Ali' }, now - 30).replace(
      'Ali',
      'Hacker',
    );
    expect(verifyTelegramInitData(initData, token, now)).toBeNull();
  });

  it('rejects expired initData', () => {
    const initData = buildSignedInitData(token, { id: 42, first_name: 'Ali' }, now - 90_000);
    expect(verifyTelegramInitData(initData, token, now)).toBeNull();
  });
});
