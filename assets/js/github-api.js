/**
 * Public GitHub REST API integration for README retrieval, repository validation,
 * UTF-8 Base64 decoding, conditional ETag/SHA checks, request deduplication,
 * and rate-limit handling. Never requires or stores access tokens in frontend code.
 */

import { encodeRepoPath, validateGitHubConfig } from './url-utils.js';

const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_API_HEADERS = Object.freeze({
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
});

/** Deduplicate concurrent requests for the same URL/ETag combination. */
const inFlightRequests = new Map();

export class GitHubApiError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {object} [details]
   */
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'GitHubApiError';
    this.code = code;
    this.status = details.status ?? null;
    this.rateLimit = details.rateLimit ?? null;
    this.suggestedBranch = details.suggestedBranch ?? null;
    this.retryAfterSeconds = details.retryAfterSeconds ?? null;
  }
}

/**
 * Decode a Base64-encoded UTF-8 string cleanly across browsers and Node.js.
 * Properly preserves multi-byte UTF-8 characters (emojis, accented text, non-Latin scripts).
 * @param {string} base64Input
 * @returns {string}
 */
export function decodeBase64Utf8(base64Input) {
  if (typeof base64Input !== 'string') {
    throw new GitHubApiError('DECODE_ERROR', 'GitHub API returned an unreadable README payload.');
  }

  const normalized = base64Input.replace(/\s+/g, '');

  try {
    let bytes;
    if (typeof atob === 'function') {
      const binaryString = atob(normalized);
      bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i += 1) {
        bytes[i] = binaryString.charCodeAt(i);
      }
    } else if (typeof Buffer !== 'undefined') {
      bytes = Uint8Array.from(Buffer.from(normalized, 'base64'));
    } else {
      throw new Error('No Base64 decoder available');
    }

    const decoder = new TextDecoder('utf-8', { fatal: false });
    return decoder.decode(bytes);
  } catch (err) {
    throw new GitHubApiError(
      'DECODE_ERROR',
      `Unable to decode README UTF-8 content: ${err instanceof Error ? err.message : 'Unknown error'}`,
    );
  }
}

/**
 * Parse GitHub rate-limit response headers when exposed by CORS.
 * @param {Headers} headers
 */
export function extractRateLimit(headers) {
  if (!headers || typeof headers.get !== 'function') {
    return null;
  }
  const limit = Number(headers.get('x-ratelimit-limit'));
  const remaining = Number(headers.get('x-ratelimit-remaining'));
  const reset = Number(headers.get('x-ratelimit-reset'));

  if (!Number.isFinite(limit) && !Number.isFinite(remaining)) {
    return null;
  }

  return {
    limit: Number.isFinite(limit) ? limit : null,
    remaining: Number.isFinite(remaining) ? remaining : null,
    resetAt: Number.isFinite(reset) && reset > 0 ? reset * 1000 : null,
  };
}

/**
 * Format rate-limit reset wait time into a friendly string.
 */
function formatResetTime(resetAtMs) {
  if (!resetAtMs) {
    return 'shortly';
  }
  const diffMs = Math.max(0, resetAtMs - Date.now());
  const mins = Math.ceil(diffMs / 60000);
  if (mins <= 1) {
    return 'in about 1 minute';
  }
  return `in about ${mins} minutes`;
}

/**
 * Run a deduplicated fetch call.
 */
function deduplicatedFetch(dedupeKey, taskFn) {
  if (inFlightRequests.has(dedupeKey)) {
    return inFlightRequests.get(dedupeKey);
  }
  const promise = Promise.resolve()
    .then(taskFn)
    .finally(() => {
      inFlightRequests.delete(dedupeKey);
    });
  inFlightRequests.set(dedupeKey, promise);
  return promise;
}

/**
 * Validate repository existence and retrieve public repository metadata.
 */
export async function fetchRepositoryInfo(owner, repository, { fetchImpl = globalThis.fetch } = {}) {
  const check = validateGitHubConfig({ owner, repository, branch: 'main', readmePath: 'README.md' });
  if (!check.valid) {
    throw new GitHubApiError('INVALID_CONFIG', check.errors.join(' '));
  }

  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(check.normalized.owner)}/${encodeURIComponent(check.normalized.repository)}`;

  return deduplicatedFetch(`repo:${url}`, async () => {
    let response;
    try {
      response = await fetchImpl(url, {
        headers: GITHUB_API_HEADERS,
      });
    } catch {
      throw new GitHubApiError(
        'NETWORK_ERROR',
        'Unable to reach GitHub right now. Check your internet connection and try again.',
      );
    }

    const rateLimit = extractRateLimit(response.headers);

    if (response.status === 404) {
      throw new GitHubApiError(
        'REPO_NOT_FOUND',
        `Repository "${check.normalized.owner}/${check.normalized.repository}" was not found or is private.`,
        { status: 404, rateLimit },
      );
    }

    if (response.status === 403 || response.status === 429) {
      const retryAfter = Number(response.headers.get('retry-after')) || null;
      if (rateLimit?.remaining === 0 || response.status === 429) {
        throw new GitHubApiError(
          'RATE_LIMITED',
          `GitHub API rate limit reached. Try again ${formatResetTime(rateLimit?.resetAt)}.`,
          { status: response.status, rateLimit, retryAfterSeconds: retryAfter },
        );
      }
      throw new GitHubApiError(
        'API_ERROR',
        'GitHub declined this request. Verify the repository is public.',
        { status: response.status, rateLimit },
      );
    }

    if (!response.ok) {
      throw new GitHubApiError(
        'API_ERROR',
        `GitHub API returned status ${response.status} while checking the repository.`,
        { status: response.status, rateLimit },
      );
    }

    const data = await response.json();
    return {
      fullName: data.full_name,
      name: data.name,
      owner: data.owner?.login || check.normalized.owner,
      description: data.description || '',
      defaultBranch: data.default_branch || 'main',
      htmlUrl: data.html_url,
      stars: Number.isFinite(data.stargazers_count) ? data.stargazers_count : 0,
      license: data.license?.spdx_id && data.license.spdx_id !== 'NOASSERTION' ? data.license.spdx_id : '',
      pushedAt: data.pushed_at || null,
      updatedAt: data.updated_at || null,
      rateLimit,
    };
  });
}

/**
 * Sort public repositories so the pinned profile repository (e.g. "tufaful") always appears first,
 * followed by all other public repositories ordered by most recent update so newly published repos
 * surface immediately beneath it.
 * @param {Array<{ name: string, defaultBranch?: string, updatedAt?: string | null, pushedAt?: string | null, private?: boolean }>} repos
 * @param {string} pinnedName
 */
export function sortRepositoriesWithPinnedFirst(repos, pinnedName = '') {
  if (!Array.isArray(repos)) {
    return [];
  }

  const targetLower = String(pinnedName || '').trim().toLowerCase();
  const seen = new Set();
  const normalized = [];

  for (const repo of repos) {
    if (!repo || repo.private === true || typeof repo.name !== 'string') {
      continue;
    }
    const name = repo.name.trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) {
      continue;
    }
    seen.add(key);
    normalized.push({
      name,
      defaultBranch: repo.defaultBranch || repo.default_branch || 'main',
      updatedAt: repo.updatedAt || repo.updated_at || repo.pushedAt || repo.pushed_at || repo.created_at || null,
    });
  }

  normalized.sort((a, b) => {
    const aPinned = targetLower !== '' && a.name.toLowerCase() === targetLower;
    const bPinned = targetLower !== '' && b.name.toLowerCase() === targetLower;
    if (aPinned && !bPinned) {
      return -1;
    }
    if (!aPinned && bPinned) {
      return 1;
    }

    const aTime = a.updatedAt ? Date.parse(a.updatedAt) : 0;
    const bTime = b.updatedAt ? Date.parse(b.updatedAt) : 0;
    const safeATime = Number.isFinite(aTime) ? aTime : 0;
    const safeBTime = Number.isFinite(bTime) ? bTime : 0;
    if (safeBTime !== safeATime) {
      return safeBTime - safeATime;
    }
    return a.name.localeCompare(b.name);
  });

  return normalized;
}

/**
 * Dynamically retrieve all public repositories for a GitHub user, always pinning
 * the profile repository (matching owner username) first.
 */
export async function fetchUserRepositories(owner, { fetchImpl = globalThis.fetch } = {}) {
  const check = validateGitHubConfig({ owner, repository: 'placeholder', branch: 'main', readmePath: 'README.md' });
  if (!check.valid) {
    throw new GitHubApiError('INVALID_CONFIG', 'Invalid GitHub username.');
  }

  const normalizedOwner = check.normalized.owner;
  const dedupeKey = `user-repos:${normalizedOwner.toLowerCase()}`;

  return deduplicatedFetch(dedupeKey, async () => {
    const collected = [];
    let success = false;

    try {
      const perPage = 100;
      const maxPages = 3;

      for (let page = 1; page <= maxPages; page += 1) {
        const url = `${GITHUB_API_BASE}/users/${encodeURIComponent(normalizedOwner)}/repos?sort=updated&direction=desc&per_page=${perPage}&page=${page}&type=public`;

        const response = await fetchImpl(url, {
          headers: GITHUB_API_HEADERS,
          cache: 'no-store',
        });

        if (response.status === 403 || response.status === 429 || !response.ok) {
          break;
        }

        const pageItems = await response.json();
        if (!Array.isArray(pageItems)) {
          break;
        }

        collected.push(...pageItems);
        success = true;

        if (pageItems.length < perPage) {
          break;
        }
      }
    } catch {
      // Ignore network errors on primary endpoint and try fallbacks
    }

    if (success && collected.length > 0) {
      return sortRepositoriesWithPinnedFirst(collected, normalizedOwner);
    }

    // Fallback tier 1: GitHub Search API (/search/repositories?q=user:...)
    try {
      const searchUrl = `${GITHUB_API_BASE}/search/repositories?q=user:${encodeURIComponent(normalizedOwner)}&per_page=100`;
      const searchRes = await fetchImpl(searchUrl, {
        headers: GITHUB_API_HEADERS,
        cache: 'no-store',
      });
      if (searchRes.ok) {
        const searchData = await searchRes.json();
        if (Array.isArray(searchData.items) && searchData.items.length > 0) {
          return sortRepositoriesWithPinnedFirst(searchData.items, normalizedOwner);
        }
      }
    } catch {
      // Fall through to cache/default fallback
    }

    // Fallback tier 2: localStorage cache
    try {
      const cacheRaw = typeof window !== 'undefined' ? window.localStorage.getItem(`tufaful_docs_repolist_v1:${normalizedOwner.toLowerCase()}`) : null;
      if (cacheRaw) {
        const parsed = JSON.parse(cacheRaw);
        if (Array.isArray(parsed?.repos) && parsed.repos.length > 0) {
          return sortRepositoriesWithPinnedFirst(parsed.repos, normalizedOwner);
        }
      }
    } catch {
      // Fall through to core default repos
    }

    // Fallback tier 3: Core default public repositories ensuring tufaful and tufaful.github.io are always available
    return sortRepositoriesWithPinnedFirst(
      [
        { name: normalizedOwner, default_branch: 'main', private: false },
        { name: `${normalizedOwner}.github.io`, default_branch: 'main', private: false },
      ],
      normalizedOwner,
    );
  });
}

/**
 * Retrieve README file content from GitHub REST API with conditional ETag/SHA validation,
 * repository/branch disambiguation, rate-limit handling, and large-file raw fallback.
 */
export async function fetchReadme({
  owner,
  repository,
  branch = 'main',
  readmePath = 'README.md',
  etag = null,
  previousSha = null,
  forceRefresh = false,
  fetchImpl = globalThis.fetch,
}) {
  const check = validateGitHubConfig({ owner, repository, branch, readmePath });
  if (!check.valid) {
    throw new GitHubApiError('INVALID_CONFIG', check.errors.join(' '));
  }

  const cfg = check.normalized;
  const encodedPath = encodeRepoPath(cfg.readmePath);
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repository)}/contents/${encodedPath}?ref=${encodeURIComponent(cfg.branch)}`;

  const dedupeKey = `readme:${url}:${forceRefresh ? 'force' : etag || 'none'}`;

  return deduplicatedFetch(dedupeKey, async () => {
    const headers = { ...GITHUB_API_HEADERS };
    if (etag && !forceRefresh) {
      headers['If-None-Match'] = etag;
    }

    let response;
    try {
      response = await fetchImpl(url, { headers });
    } catch {
      try {
        const rawFallbackUrl = `https://raw.githubusercontent.com/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repository)}/${encodeRepoPath(cfg.branch)}/${encodeRepoPath(cfg.readmePath)}`;
        const rawRes = await fetchImpl(rawFallbackUrl);
        if (rawRes.ok) {
          const content = await rawRes.text();
          return {
            status: 'updated',
            content,
            sha: null,
            etag: null,
            size: content.length,
            htmlUrl: null,
            path: cfg.readmePath,
            rateLimit: null,
            fetchedAt: Date.now(),
          };
        }
      } catch {
        // Fall through to NETWORK_ERROR
      }
      throw new GitHubApiError(
        'NETWORK_ERROR',
        'Network error while fetching documentation from GitHub.',
      );
    }

    const rateLimit = extractRateLimit(response.headers);
    const responseEtag = response.headers.get('etag') || etag || null;

    if (response.status === 304) {
      return {
        status: 'not_modified',
        sha: previousSha,
        etag: responseEtag,
        rateLimit,
        fetchedAt: Date.now(),
      };
    }

    if (response.status === 403 || response.status === 429 || response.status === 404) {
      try {
        const rawFallbackUrl = `https://raw.githubusercontent.com/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repository)}/${encodeRepoPath(cfg.branch)}/${encodeRepoPath(cfg.readmePath)}`;
        const rawRes = await fetchImpl(rawFallbackUrl);
        if (rawRes.ok) {
          const content = await rawRes.text();
          return {
            status: 'updated',
            content,
            sha: null,
            etag: responseEtag,
            size: content.length,
            htmlUrl: null,
            path: cfg.readmePath,
            rateLimit,
            fetchedAt: Date.now(),
          };
        }
      } catch {
        // Fall through to original status handling
      }

      if (response.status === 403 || response.status === 429) {
        const retryAfter = Number(response.headers.get('retry-after')) || null;
        if (rateLimit?.remaining === 0 || response.status === 429) {
          throw new GitHubApiError(
            'RATE_LIMITED',
            `GitHub API rate limit reached. Try again ${formatResetTime(rateLimit?.resetAt)}.`,
            { status: response.status, rateLimit, retryAfterSeconds: retryAfter },
          );
        }
        throw new GitHubApiError(
          'API_ERROR',
          'GitHub refused access to this README. Ensure the repository is public.',
          { status: response.status, rateLimit },
        );
      }

      if (response.status === 404) {
        // Disambiguate invalid repository vs missing README/branch
        let repoInfo = null;
        try {
          repoInfo = await fetchRepositoryInfo(cfg.owner, cfg.repository, { fetchImpl });
        } catch (repoErr) {
          if (repoErr instanceof GitHubApiError && repoErr.code === 'REPO_NOT_FOUND') {
            throw repoErr;
          }
        }

        if (repoInfo && repoInfo.defaultBranch && repoInfo.defaultBranch !== cfg.branch) {
          throw new GitHubApiError(
            'README_NOT_FOUND',
            `File "${cfg.readmePath}" was not found on branch "${cfg.branch}". This repository's default branch is "${repoInfo.defaultBranch}".`,
            { status: 404, rateLimit, suggestedBranch: repoInfo.defaultBranch },
          );
        }

        throw new GitHubApiError(
          'README_NOT_FOUND',
          `File "${cfg.readmePath}" was not found in ${cfg.owner}/${cfg.repository} (${cfg.branch}).`,
          { status: 404, rateLimit },
        );
      }
    }

    if (!response.ok) {
      throw new GitHubApiError(
        'API_ERROR',
        `GitHub API error (${response.status}) while loading ${cfg.readmePath}.`,
        { status: response.status, rateLimit },
      );
    }

    const payload = await response.json();

    if (Array.isArray(payload) || payload.type !== 'file') {
      throw new GitHubApiError(
        'README_NOT_FOUND',
        `"${cfg.readmePath}" points to a directory rather than a Markdown file.`,
        { status: 400, rateLimit },
      );
    }

    const sha = typeof payload.sha === 'string' ? payload.sha : null;

    // SHA comparison: skip unnecessary re-render if content hash is identical
    if (sha && previousSha && sha === previousSha && !forceRefresh) {
      return {
        status: 'unchanged',
        sha,
        etag: responseEtag,
        size: payload.size ?? null,
        htmlUrl: payload.html_url ?? null,
        path: payload.path || cfg.readmePath,
        rateLimit,
        fetchedAt: Date.now(),
      };
    }

    let content = '';
    if (typeof payload.content === 'string' && payload.encoding === 'base64') {
      content = decodeBase64Utf8(payload.content);
    } else if (typeof payload.download_url === 'string') {
      // Files > 1MB return empty content with a download_url on raw.githubusercontent.com
      const parsedDownload = new URL(payload.download_url);
      if (parsedDownload.protocol !== 'https:' || parsedDownload.hostname !== 'raw.githubusercontent.com') {
        throw new GitHubApiError('API_ERROR', 'Unexpected download host returned by GitHub.');
      }
      const rawRes = await fetchImpl(payload.download_url);
      if (!rawRes.ok) {
        throw new GitHubApiError('API_ERROR', `Failed to download large README (${rawRes.status}).`);
      }
      content = await rawRes.text();
    } else {
      throw new GitHubApiError('DECODE_ERROR', 'GitHub returned an unsupported file encoding.');
    }

    return {
      status: 'updated',
      content,
      sha,
      etag: responseEtag,
      size: payload.size ?? content.length,
      htmlUrl: payload.html_url ?? null,
      path: payload.path || cfg.readmePath,
      rateLimit,
      fetchedAt: Date.now(),
    };
  });
}
