interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const MAX_ENTRIES = 500;
const memoryCache = new Map<string, CacheEntry<unknown>>();

function hashInput64(input: string): string {
  // Two independent 32-bit FNV-1a passes to form a deterministic 64-bit hex digest.
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x01000193);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

function cacheKey(prefix: string, input: string): string {
  if (input.length > 128) {
    return `${prefix}:#h:${hashInput64(input)}:${input.length}`;
  }
  return `${prefix}:${input}`;
}

export function setCached<T>(prefix: string, input: string, value: T, ttlMs = 5 * 60 * 1000) {
  const key = cacheKey(prefix, input);
  if (memoryCache.has(key)) {
    memoryCache.delete(key);
  } else if (memoryCache.size >= MAX_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) {
      memoryCache.delete(oldestKey);
    }
  }
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function getCached<T>(prefix: string, input: string): T | null {
  const key = cacheKey(prefix, input);
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  memoryCache.delete(key);
  memoryCache.set(key, entry);
  return entry.value as T;
}

export function clearCache(prefix?: string) {
  if (!prefix) {
    memoryCache.clear();
    return;
  }
  for (const currentKey of memoryCache.keys()) {
    if (currentKey.startsWith(`${prefix}:`)) {
      memoryCache.delete(currentKey);
    }
  }
}
