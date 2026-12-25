import { describe, expect, it, vi } from 'vitest';
import { TtlCache } from './ttl-cache.js';

describe('TtlCache', () => {
  it('returns cached values until TTL expires', () => {
    vi.useFakeTimers();
    const cache = new TtlCache<number>(1_000, 10);
    cache.set('k', 42);
    expect(cache.get('k')).toBe(42);

    vi.advanceTimersByTime(1_001);
    expect(cache.get('k')).toBeUndefined();
    vi.useRealTimers();
  });

  it('evicts the oldest entry when maxEntries is reached', () => {
    const cache = new TtlCache<string>(60_000, 2);
    cache.set('a', '1');
    cache.set('b', '2');
    cache.set('c', '3');
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe('2');
    expect(cache.get('c')).toBe('3');
  });

  it('supports explicit delete and clear', () => {
    const cache = new TtlCache<boolean>(60_000, 4);
    cache.set('x', true);
    cache.delete('x');
    expect(cache.get('x')).toBeUndefined();
  });
});
