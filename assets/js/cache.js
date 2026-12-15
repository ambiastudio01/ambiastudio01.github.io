/**
 * Browser localStorage cache manager with TTL, ETag/SHA tracking, quota eviction, and offline fallback.
 */

const CACHE_PREFIX = 'tufaful_docs_cache_v1:';

/**
 * Build a deterministic cache key for a GitHub README target.
 * @param {{ owner: string, repository: string, branch: string, readmePath: string }} github
 * @returns {string}
 */
export function buildCacheKey(github) {
  return `${CACHE_PREFIX}${github.owner.toLowerCase()}/${github.repository.toLowerCase()}@${github.branch}:${github.readmePath}`;
}

/**
 * Create a cache store backed by localStorage (or an injected mock Storage for testing).
 * @param {Storage | null} [storageImpl]
 */
export function createCacheStore(storageImpl = typeof window !== 'undefined' ? window.localStorage : null) {
  const storage = storageImpl;

  function listKeys() {
    if (!storage) {
      return [];
    }
    const keys = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && key.startsWith(CACHE_PREFIX)) {
        keys.push(key);
      }
    }
    return keys;
  }

  function evictOldest() {
    if (!storage) {
      return;
    }
    const entries = [];
    for (const key of listKeys()) {
      try {
        const parsed = JSON.parse(storage.getItem(key) || 'null');
        entries.push({ key, fetchedAt: parsed?.fetchedAt || 0 });
      } catch {
        storage.removeItem(key);
      }
    }
    entries.sort((a, b) => a.fetchedAt - b.fetchedAt);
    const removeCount = Math.max(1, Math.ceil(entries.length / 2));
    for (let i = 0; i < removeCount && i < entries.length; i += 1) {
      storage.removeItem(entries[i].key);
    }
  }

  return {
    /**
     * Read cached README payload.
     * @param {{ owner: string, repository: string, branch: string, readmePath: string }} github
     */
    get(github) {
      if (!storage) {
        return null;
      }
      const key = buildCacheKey(github);
      try {
        const raw = storage.getItem(key);
        if (!raw) {
          return null;
        }
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed.content !== 'string') {
          return null;
        }
        return parsed;
      } catch {
        try {
          storage.removeItem(key);
        } catch {
          // Ignore cleanup errors
        }
        return null;
      }
    },

    /**
     * Save README payload and metadata into cache.
     * @param {{ owner: string, repository: string, branch: string, readmePath: string }} github
     * @param {object} data
     */
    set(github, data) {
      if (!storage) {
        return false;
      }
      const key = buildCacheKey(github);
      const serialized = JSON.stringify({
        ...data,
        fetchedAt: data.fetchedAt ?? Date.now(),
      });
      try {
        storage.setItem(key, serialized);
        return true;
      } catch {
        // Handle QuotaExceededError by evicting oldest cached docs
        try {
          evictOldest();
          storage.setItem(key, serialized);
          return true;
        } catch {
          return false;
        }
      }
    },

    /**
     * Refresh the fetchedAt timestamp without rewriting content (e.g. after HTTP 304).
     */
    touch(github, extra = {}) {
      const existing = this.get(github);
      if (!existing) {
        return false;
      }
      return this.set(github, {
        ...existing,
        ...extra,
        fetchedAt: Date.now(),
      });
    },

    /**
     * Check whether cache entry is still within its fresh TTL window.
     */
    isFresh(entry, ttlMs) {
      if (!entry || !Number.isFinite(entry.fetchedAt)) {
        return false;
      }
      return Date.now() - entry.fetchedAt < ttlMs;
    },

    /**
     * Check whether cache entry is usable as an offline/error fallback.
     */
    isUsableOffline(entry, maxOfflineAgeMs) {
      if (!entry || typeof entry.content !== 'string') {
        return false;
      }
      if (!Number.isFinite(entry.fetchedAt)) {
        return true;
      }
      return Date.now() - entry.fetchedAt <= maxOfflineAgeMs;
    },

    /**
     * Clear all cached documentation entries.
     */
    clearAll() {
      if (!storage) {
        return;
      }
      for (const key of listKeys()) {
        storage.removeItem(key);
      }
    },

    /**
     * Read cached public repository list for an owner.
     * @param {string} owner
     */
    getRepoList(owner) {
      if (!storage || typeof owner !== 'string' || !owner.trim()) {
        return null;
      }
      const key = `tufaful_docs_repolist_v1:${owner.trim().toLowerCase()}`;
      try {
        const raw = storage.getItem(key);
        if (!raw) {
          return null;
        }
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.repos)) {
          return null;
        }
        return parsed.repos;
      } catch {
        return null;
      }
    },

    /**
     * Persist public repository list for instant paint and offline fallback.
     * @param {string} owner
     * @param {Array<{ name: string, defaultBranch: string, updatedAt?: string | null }>} repos
     */
    setRepoList(owner, repos) {
      if (!storage || typeof owner !== 'string' || !owner.trim() || !Array.isArray(repos)) {
        return false;
      }
      const key = `tufaful_docs_repolist_v1:${owner.trim().toLowerCase()}`;
      try {
        storage.setItem(key, JSON.stringify({ repos, fetchedAt: Date.now() }));
        return true;
      } catch {
        return false;
      }
    },
  };
}
