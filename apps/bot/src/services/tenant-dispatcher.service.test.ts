import { describe, expect, it } from 'vitest';
import {
  dispatchTenantUpdate,
  evictTenantBot,
  getTenantCacheSize,
  isValidTelegramUpdate,
} from './tenant-dispatcher.service.js';

describe('tenant-dispatcher.service', () => {
  it('validates Telegram update payloads cleanly', () => {
    expect(isValidTelegramUpdate({ update_id: 12345, message: {} })).toBe(true);
    expect(isValidTelegramUpdate({ update_id: '123' })).toBe(false);
    expect(isValidTelegramUpdate(null)).toBe(false);
    expect(isValidTelegramUpdate({})).toBe(false);
  });

  it('rejects malformed update payloads immediately', async () => {
    const res = await dispatchTenantUpdate('tenant_test', 'secret', { bad: true });
    expect(res).toEqual({ ok: false, reason: 'invalid_update' });
  });

  it('safely handles evicting missing tenant entries', () => {
    const before = getTenantCacheSize();
    evictTenantBot('non-existent-tenant-id');
    expect(getTenantCacheSize()).toBe(before);
  });
});
