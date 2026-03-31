interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

export class CacheService {
  private readonly store = new Map<string, CacheEntry>();

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry.value as T;
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + Math.max(1, ttlSeconds) * 1000,
    });
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }

  async flush(pattern?: string): Promise<void> {
    if (!pattern || pattern === "*") {
      this.store.clear();
      return;
    }

    const normalized = pattern.replace(/\*/g, "");
    for (const key of this.store.keys()) {
      if (key.includes(normalized)) {
        this.store.delete(key);
      }
    }
  }
}

