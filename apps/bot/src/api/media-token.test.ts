import { describe, expect, it } from 'vitest';
import { signMediaToken, verifyMediaToken } from './media-token.js';

describe('media token signing', () => {
  const secret = 'test-bot-secret-token';
  const now = 1_700_000_000;

  it('verifies valid non-expired token scoped to message and recipient', () => {
    const token = signMediaToken('msg-1', 'user-1', secret, now);
    expect(verifyMediaToken('msg-1', 'user-1', token, secret, now + 60)).toBe(true);
    expect(verifyMediaToken('msg-2', 'user-1', token, secret, now + 60)).toBe(false);
    expect(verifyMediaToken('msg-1', 'user-2', token, secret, now + 60)).toBe(false);
  });

  it('rejects expired or tampered tokens', () => {
    const token = signMediaToken('msg-1', 'user-1', secret, now);
    expect(verifyMediaToken('msg-1', 'user-1', token, secret, now + 600)).toBe(false);
    expect(verifyMediaToken('msg-1', 'user-1', `${token}x`, secret, now + 10)).toBe(false);
  });
});
