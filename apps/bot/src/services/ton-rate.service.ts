let cachedRate: { value: number; updatedAt: number; source: 'live' | 'fallback' } | null = null;
const CACHE_TTL_MS = 5 * 60_000;

/**
 * Fetches live TON/Toman market rate with a 5-minute in-memory TTL cache.
 * Falls back cleanly to the admin-configured manual rate if upstream APIs are unreachable.
 */
export async function getLiveTonRateToman(fallbackRate: number): Promise<{
  rateToman: number;
  source: 'live' | 'fallback';
  updatedAt: string;
}> {
  if (cachedRate && Date.now() - cachedRate.updatedAt < CACHE_TTL_MS) {
    return {
      rateToman: cachedRate.value,
      source: cachedRate.source,
      updatedAt: new Date(cachedRate.updatedAt).toISOString(),
    };
  }

  try {
    const res = await fetch('https://api.nobitex.ir/v3/orderbook/TONIRT', {
      signal: AbortSignal.timeout(4500),
    });
    if (res.ok) {
      const data = (await res.json()) as { lastTradePrice?: string };
      const rial = Number(data.lastTradePrice ?? '0');
      if (Number.isFinite(rial) && rial >= 100_000) {
        const toman = Math.round(rial / 10);
        cachedRate = { value: toman, updatedAt: Date.now(), source: 'live' };
        return {
          rateToman: toman,
          source: 'live',
          updatedAt: new Date(cachedRate.updatedAt).toISOString(),
        };
      }
    }
  } catch {
    // Graceful fallback when Nobitex is unreachable
  }

  return {
    rateToman: fallbackRate,
    source: 'fallback',
    updatedAt: new Date().toISOString(),
  };
}
