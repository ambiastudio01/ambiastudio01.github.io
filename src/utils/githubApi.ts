import type {
  GitHubCommit,
  GitHubEvent,
  GitHubProfile,
  GitHubRelease,
  GitHubRepo,
  LanguageAggregationResult,
  PortfolioSnapshot,
  RepoDetailData,
  RepoLanguageMaps,
  SnapshotResult,
} from '../types/github';
import { FALLBACK_SNAPSHOT } from '../data/fallbackSnapshot';
import { computeLanguageBreakdown } from './githubLogic';
import { GITHUB_OWNER, IS_DEFAULT_OWNER } from './githubOwner';

export { GITHUB_OWNER };
const CACHE_KEY = `gh_dynamic_portfolio_${GITHUB_OWNER}_v2`;
const ALL_LANGS_CACHE_KEY = `gh_all_repo_languages_${GITHUB_OWNER}_v1`;
const DETAIL_CACHE_PREFIX = `gh_repo_detail_${GITHUB_OWNER}_v1_`;
const CACHE_TTL_MS = 30 * 60 * 1000;
const DETAIL_CACHE_TTL_MS = 30 * 60 * 1000;

const API_HEADERS: HeadersInit = {
  Accept: 'application/vnd.github+json',
};

const memoryDetailCache = new Map<string, { data: RepoDetailData; cachedAt: number }>();
let memoryAllLangsCache: { repoLanguageMaps: RepoLanguageMaps; fetchedAt: number } | null = null;

function readCache(): PortfolioSnapshot | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PortfolioSnapshot;
    if (!parsed?.profile || !Array.isArray(parsed?.repos) || parsed.repos.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(snapshot: PortfolioSnapshot): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

function readDetailCache(repoName: string): { data: RepoDetailData; cachedAt: number } | null {
  const key = repoName.toLowerCase();
  const mem = memoryDetailCache.get(key);
  if (mem) return mem;

  try {
    const raw = localStorage.getItem(`${DETAIL_CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: RepoDetailData; cachedAt: number };
    if (!parsed?.data || !parsed.cachedAt) return null;
    memoryDetailCache.set(key, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function writeDetailCache(repoName: string, data: RepoDetailData): void {
  const entry = { data, cachedAt: Date.now() };
  const key = repoName.toLowerCase();
  memoryDetailCache.set(key, entry);
  try {
    localStorage.setItem(`${DETAIL_CACHE_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}

function parseRateLimitInfo(response: Response | null): { limited: boolean; resetAt: number | null } {
  if (!response) return { limited: false, resetAt: null };
  const remaining = response.headers.get('x-ratelimit-remaining');
  const resetHeader = response.headers.get('x-ratelimit-reset');
  const resetAt = resetHeader ? Number(resetHeader) * 1000 : null;
  const limited =
    response.status === 429 ||
    (response.status === 403 && (remaining === '0' || resetHeader !== null));
  return {
    limited,
    resetAt: resetAt && Number.isFinite(resetAt) ? resetAt : null,
  };
}

export async function fetchPortfolioSnapshot(
  options: { force?: boolean } = {}
): Promise<SnapshotResult> {
  const cached = readCache();
  if (!options.force && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return {
      data: cached,
      fromCache: true,
      stale: false,
      source: 'cache',
      rateLimited: false,
      resetAt: null,
    };
  }

  let profileRes: Response | null = null;
  let reposRes: Response | null = null;
  let eventsRes: Response | null = null;

  try {
    [profileRes, reposRes, eventsRes] = await Promise.all([
      fetch(`https://api.github.com/users/${encodeURIComponent(GITHUB_OWNER)}`, {
        headers: API_HEADERS,
      }).catch(() => null),
      fetch(
        `https://api.github.com/users/${encodeURIComponent(GITHUB_OWNER)}/repos?per_page=100&sort=pushed`,
        { headers: API_HEADERS }
      ).catch(() => null),
      fetch(
        `https://api.github.com/users/${encodeURIComponent(GITHUB_OWNER)}/events/public?per_page=30`,
        { headers: API_HEADERS }
      ).catch(() => null),
    ]);
  } catch {
    // Handled by fallback below
  }

  const profileLimit = parseRateLimitInfo(profileRes);
  const reposLimit = parseRateLimitInfo(reposRes);
  const eventsLimit = parseRateLimitInfo(eventsRes);
  const rateLimited = profileLimit.limited || reposLimit.limited || eventsLimit.limited;
  const resetAt = reposLimit.resetAt || profileLimit.resetAt || eventsLimit.resetAt || null;

  const baseFallback: PortfolioSnapshot =
    cached ||
    (IS_DEFAULT_OWNER
      ? FALLBACK_SNAPSHOT
      : {
          profile: {
            login: GITHUB_OWNER,
            name: GITHUB_OWNER,
            avatar_url: '',
            html_url: `https://github.com/${encodeURIComponent(GITHUB_OWNER)}`,
            bio: null,
            location: null,
            blog: `https://${GITHUB_OWNER}.github.io/`,
            email: null,
            public_repos: 0,
            followers: 0,
            following: 0,
          },
          repos: [],
          events: [],
          fetchedAt: Date.now(),
        });

  let profile: GitHubProfile | null = null;
  if (profileRes && profileRes.ok) {
    profile = (await profileRes.json().catch(() => null)) as GitHubProfile | null;
  }

  let repos: GitHubRepo[] | null = null;
  if (reposRes && reposRes.ok) {
    const parsed = (await reposRes.json().catch(() => null)) as GitHubRepo[] | null;
    repos = Array.isArray(parsed) ? parsed : null;
  }

  let events: GitHubEvent[] | null = null;
  if (eventsRes && eventsRes.ok) {
    const parsed = (await eventsRes.json().catch(() => null)) as GitHubEvent[] | null;
    events = Array.isArray(parsed) ? parsed : null;
  }

  // Full live success
  if (profile && repos) {
    const snapshot: PortfolioSnapshot = {
      profile,
      repos,
      events: events ?? baseFallback.events,
      fetchedAt: Date.now(),
    };
    writeCache(snapshot);
    return {
      data: snapshot,
      fromCache: false,
      stale: false,
      source: 'live',
      rateLimited: eventsLimit.limited,
      resetAt: eventsLimit.resetAt,
    };
  }

  // Partial live success (e.g., profile returned 200 while repos hit 403)
  if (profile || repos) {
    const snapshot: PortfolioSnapshot = {
      profile: profile || baseFallback.profile,
      repos: repos || baseFallback.repos,
      events: events || baseFallback.events,
      fetchedAt: repos ? Date.now() : baseFallback.fetchedAt,
    };
    if (repos) writeCache(snapshot);
    return {
      data: snapshot,
      fromCache: !repos,
      stale: !repos,
      source: cached ? 'cache' : 'snapshot',
      rateLimited,
      resetAt,
    };
  }

  // Zero live responses (e.g., HTTP 403 rate limit or offline) — seamless cache or snapshot fallback
  return {
    data: baseFallback,
    fromCache: true,
    stale: true,
    source: cached ? 'cache' : 'snapshot',
    rateLimited,
    resetAt,
  };
}

const README_FILENAME_CANDIDATES = ['README.md', 'readme.md', 'Readme.md', 'README.MD'];

export async function fetchRepoReadmeWithMeta(
  repoName: string,
  branch = 'main'
): Promise<{ content: string | null; branch: string; filename: string }> {
  const encodedOwner = encodeURIComponent(GITHUB_OWNER);
  const encodedRepo = encodeURIComponent(repoName);
  const candidates = branch === 'master' ? ['master', 'main'] : [branch, 'master'];
  const uniqueCandidates = [...new Set(candidates)];

  for (const ref of uniqueCandidates) {
    const encodedRef = encodeURIComponent(ref);
    for (const filename of README_FILENAME_CANDIDATES) {
      const url = `https://raw.githubusercontent.com/${encodedOwner}/${encodedRepo}/${encodedRef}/${filename}`;
      try {
        const res = await fetch(url);
        if (res.ok) {
          return { content: await res.text(), branch: ref, filename };
        }
      } catch {
        // Try next candidate
      }
    }
  }

  // Final fallback: GitHub API resolves any README casing, extension, or default branch name
  try {
    const apiRes = await fetch(
      `https://api.github.com/repos/${encodedOwner}/${encodedRepo}/readme`,
      { headers: API_HEADERS }
    );
    if (apiRes.ok) {
      const meta = (await apiRes.json().catch(() => null)) as {
        name?: string;
        download_url?: string;
        content?: string;
        encoding?: string;
      } | null;
      const filename = meta?.name || 'README.md';
      if (meta?.download_url) {
        const rawRes = await fetch(meta.download_url).catch(() => null);
        if (rawRes && rawRes.ok) {
          const branchMatch = meta.download_url.match(
            /raw\.githubusercontent\.com\/[^/]+\/[^/]+\/([^/]+)\//
          );
          return {
            content: await rawRes.text(),
            branch: branchMatch ? decodeURIComponent(branchMatch[1]) : branch,
            filename,
          };
        }
      }
      if (meta?.content && meta.encoding === 'base64') {
        const binary = atob(meta.content.replace(/\s+/g, ''));
        const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
        const decoded = new TextDecoder('utf-8').decode(bytes);
        return { content: decoded, branch, filename };
      }
    }
  } catch {
    // Gracefully report missing README below
  }

  return { content: null, branch, filename: 'README.md' };
}

export async function fetchRepoReadme(
  repoName: string,
  branch = 'main'
): Promise<string | null> {
  const { content } = await fetchRepoReadmeWithMeta(repoName, branch);
  return content;
}

function readAllLanguagesCache(): { repoLanguageMaps: RepoLanguageMaps; fetchedAt: number } | null {
  if (memoryAllLangsCache) return memoryAllLangsCache;
  try {
    const raw = localStorage.getItem(ALL_LANGS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { repoLanguageMaps: RepoLanguageMaps; fetchedAt: number };
    if (!parsed?.repoLanguageMaps || !parsed.fetchedAt) return null;
    memoryAllLangsCache = parsed;
    return parsed;
  } catch {
    return null;
  }
}

function writeAllLanguagesCache(repoLanguageMaps: RepoLanguageMaps): void {
  const entry = { repoLanguageMaps, fetchedAt: Date.now() };
  memoryAllLangsCache = entry;
  try {
    localStorage.setItem(ALL_LANGS_CACHE_KEY, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}

function extractSeedMapsFromDetailCache(repos: GitHubRepo[]): RepoLanguageMaps {
  const seeded: RepoLanguageMaps = {};
  for (const repo of repos) {
    const detail = readDetailCache(repo.name);
    if (detail?.data.languages && detail.data.languages.length > 0) {
      const map: Record<string, number> = {};
      for (const slice of detail.data.languages) {
        if (slice.bytes > 0) map[slice.name] = slice.bytes;
      }
      if (Object.keys(map).length > 0) {
        seeded[repo.name] = map;
      }
    }
  }
  return seeded;
}

export async function fetchAllRepoLanguages(
  repos: GitHubRepo[],
  options: { force?: boolean; skipNetwork?: boolean } = {}
): Promise<LanguageAggregationResult> {
  if (repos.length === 0) {
    return {
      repoLanguageMaps: {},
      source: 'primary-fallback',
      rateLimited: false,
      resetAt: null,
      fetchedAt: Date.now(),
    };
  }

  const cached = readAllLanguagesCache();
  const hasEveryRepo = repos.every((repo) => Boolean(cached?.repoLanguageMaps[repo.name]));
  if (!options.force && cached && hasEveryRepo && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return {
      repoLanguageMaps: cached.repoLanguageMaps,
      source: 'cache',
      rateLimited: false,
      resetAt: null,
      fetchedAt: cached.fetchedAt,
    };
  }

  const merged: RepoLanguageMaps = {
    ...(cached?.repoLanguageMaps || {}),
    ...extractSeedMapsFromDetailCache(repos),
  };

  if (options.skipNetwork) {
    if (Object.keys(merged).length > 0) {
      return {
        repoLanguageMaps: merged,
        source: 'cache',
        rateLimited: true,
        resetAt: null,
        fetchedAt: cached?.fetchedAt || Date.now(),
      };
    }
    return {
      repoLanguageMaps: {},
      source: 'primary-fallback',
      rateLimited: true,
      resetAt: null,
      fetchedAt: Date.now(),
    };
  }

  const reposToFetch = options.force
    ? repos
    : repos.filter((repo) => !merged[repo.name] || Object.keys(merged[repo.name]).length === 0);

  let rateLimited = false;
  let resetAt: number | null = null;
  let fetchedAny = false;

  if (reposToFetch.length > 0) {
    const encodedOwner = encodeURIComponent(GITHUB_OWNER);
    const results = await Promise.all(
      reposToFetch.map(async (repo) => {
        const res = await fetch(
          `https://api.github.com/repos/${encodedOwner}/${encodeURIComponent(repo.name)}/languages`,
          { headers: API_HEADERS }
        ).catch(() => null);
        return { repoName: repo.name, res };
      })
    );

    for (const { repoName, res } of results) {
      const limit = parseRateLimitInfo(res);
      if (limit.limited) {
        rateLimited = true;
        if (!resetAt && limit.resetAt) resetAt = limit.resetAt;
        continue;
      }
      if (res && res.ok) {
        const rawMap = (await res.json().catch(() => ({}))) as Record<string, number>;
        if (rawMap && typeof rawMap === 'object' && Object.keys(rawMap).length > 0) {
          merged[repoName] = rawMap;
          fetchedAny = true;
        }
      }
    }
  }

  const hasAnyBytes = Object.keys(merged).length > 0;
  if (hasAnyBytes && (fetchedAny || !rateLimited)) {
    writeAllLanguagesCache(merged);
  }

  if (hasAnyBytes) {
    return {
      repoLanguageMaps: merged,
      source: fetchedAny ? 'live' : 'cache',
      rateLimited,
      resetAt,
      fetchedAt: fetchedAny ? Date.now() : cached?.fetchedAt || Date.now(),
    };
  }

  return {
    repoLanguageMaps: {},
    source: 'primary-fallback',
    rateLimited,
    resetAt,
    fetchedAt: Date.now(),
  };
}

export async function fetchRepoDetails(
  repo: GitHubRepo,
  prefetchedLanguageMap?: Record<string, number>
): Promise<RepoDetailData> {
  const cached = readDetailCache(repo.name);
  if (cached && Date.now() - cached.cachedAt < DETAIL_CACHE_TTL_MS && !cached.data.rateLimited) {
    return cached.data;
  }

  const encodedOwner = encodeURIComponent(GITHUB_OWNER);
  const encodedRepo = encodeURIComponent(repo.name);
  const hasPrefetchedLangs =
    prefetchedLanguageMap && Object.keys(prefetchedLanguageMap).length > 0;

  // raw.githubusercontent.com has NO 60/hr API rate limit — always try README live!
  const [readmeResult, releasesRes, commitsRes, languagesRes] = await Promise.all([
    fetchRepoReadmeWithMeta(repo.name, repo.default_branch || 'main'),
    fetch(`https://api.github.com/repos/${encodedOwner}/${encodedRepo}/releases?per_page=6`, {
      headers: API_HEADERS,
    }).catch(() => null),
    fetch(`https://api.github.com/repos/${encodedOwner}/${encodedRepo}/commits?per_page=8`, {
      headers: API_HEADERS,
    }).catch(() => null),
    hasPrefetchedLangs
      ? Promise.resolve(null)
      : fetch(`https://api.github.com/repos/${encodedOwner}/${encodedRepo}/languages`, {
          headers: API_HEADERS,
        }).catch(() => null),
  ]);

  const relLimit = parseRateLimitInfo(releasesRes);
  const comLimit = parseRateLimitInfo(commitsRes);
  const langLimit = parseRateLimitInfo(languagesRes);
  const rateLimited = relLimit.limited || comLimit.limited || langLimit.limited;
  const resetAt = relLimit.resetAt || comLimit.resetAt || langLimit.resetAt || null;

  const releases: GitHubRelease[] =
    releasesRes && releasesRes.ok
      ? ((await releasesRes.json().catch(() => [])) as GitHubRelease[])
      : cached?.data.releases || [];
  const commits: GitHubCommit[] =
    commitsRes && commitsRes.ok
      ? ((await commitsRes.json().catch(() => [])) as GitHubCommit[])
      : cached?.data.commits || [];
  const rawLanguages: Record<string, number> = hasPrefetchedLangs
    ? prefetchedLanguageMap
    : languagesRes && languagesRes.ok
      ? ((await languagesRes.json().catch(() => ({}))) as Record<string, number>)
      : {};

  const computedLanguages =
    Object.keys(rawLanguages).length > 0
      ? computeLanguageBreakdown(rawLanguages)
      : cached?.data.languages || [];

  const detailData: RepoDetailData = {
    readmeMarkdown: readmeResult.content ?? cached?.data.readmeMarkdown ?? null,
    readmeBranch: readmeResult.branch,
    releases: Array.isArray(releases) ? releases : [],
    commits: Array.isArray(commits) ? commits : [],
    languages: computedLanguages,
    rateLimited,
    resetAt,
  };

  if (!rateLimited) {
    writeDetailCache(repo.name, detailData);
  }

  return detailData;
}
