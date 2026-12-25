/**
 * Tiny bounded in-memory TTL cache with oldest-entry eviction.
 * Designed for low-RAM single-VPS deployments to eliminate redundant
 * hot-path PostgreSQL reads (AppConfig, sponsor lists, file paths, etc.).
 */
export class TtlCache<V> {
  private readonly store = new Map<string, { value: V; expiresAt: number }>();

  constructor(
    private readonly defaultTtlMs: number,
    private readonly maxEntries = 256,
  ) {}

  get(key: string): V | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: V, ttlMs = this.defaultTtlMs): void {
    const now = Date.now();
    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      for (const [k, entry] of this.store) {
        if (entry.expiresAt <= now) {
          this.store.delete(k);
        }
      }
      if (this.store.size >= this.maxEntries) {
        const oldestKey = this.store.keys().next().value;
        if (oldestKey !== undefined) {
          this.store.delete(oldestKey);
        }
      }
    }
    this.store.set(key, { value, expiresAt: now + ttlMs });
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }
}
