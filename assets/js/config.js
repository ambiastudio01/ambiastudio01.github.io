/**
 * Configuration loader combining config/site.config.json, user overrides, and URL query parameters.
 */

import { validateGitHubConfig } from './url-utils.js';

const SOURCE_OVERRIDE_STORAGE_KEY = 'tufaful_docs_source_override_v1';

export const DEFAULT_CONFIG = Object.freeze({
  siteTitle: 'Tufaful Documentation',
  siteDescription: 'Dynamic GitHub README documentation portal for tufaful.github.io',
  siteUrl: 'https://tufaful.github.io/',
  defaultTheme: 'system',
  github: {
    owner: 'tufaful',
    repository: 'tufaful',
    branch: 'main',
    readmePath: 'README.md',
  },
  refresh: {
    enabled: true,
    intervalMs: 300000, // 5 minutes
  },
  cache: {
    ttlMs: 300000, // 5 minutes
    maxOfflineAgeMs: 604800000, // 7 days offline fallback retention
  },
  features: {
    allowRuntimeRepoSwitch: true,
    enableMermaid: true,
    showLastUpdated: true,
  },
});

function mergeConfig(base, incoming) {
  if (!incoming || typeof incoming !== 'object') {
    return structuredClone(base);
  }
  return {
    siteTitle: typeof incoming.siteTitle === 'string' && incoming.siteTitle.trim()
      ? incoming.siteTitle.trim()
      : base.siteTitle,
    siteDescription: typeof incoming.siteDescription === 'string' && incoming.siteDescription.trim()
      ? incoming.siteDescription.trim()
      : base.siteDescription,
    siteUrl: typeof incoming.siteUrl === 'string' && incoming.siteUrl.trim()
      ? incoming.siteUrl.trim()
      : base.siteUrl,
    defaultTheme: ['light', 'dark', 'system'].includes(incoming.defaultTheme)
      ? incoming.defaultTheme
      : base.defaultTheme,
    github: {
      owner: incoming.github?.owner ?? base.github.owner,
      repository: incoming.github?.repository ?? base.github.repository,
      branch: incoming.github?.branch ?? base.github.branch,
      readmePath: incoming.github?.readmePath ?? base.github.readmePath,
    },
    refresh: {
      enabled: typeof incoming.refresh?.enabled === 'boolean'
        ? incoming.refresh.enabled
        : base.refresh.enabled,
      intervalMs: Number.isFinite(incoming.refresh?.intervalMs) && incoming.refresh.intervalMs >= 30000
        ? incoming.refresh.intervalMs
        : base.refresh.intervalMs,
    },
    cache: {
      ttlMs: Number.isFinite(incoming.cache?.ttlMs) && incoming.cache.ttlMs >= 10000
        ? incoming.cache.ttlMs
        : base.cache.ttlMs,
      maxOfflineAgeMs: Number.isFinite(incoming.cache?.maxOfflineAgeMs) && incoming.cache.maxOfflineAgeMs >= 60000
        ? incoming.cache.maxOfflineAgeMs
        : base.cache.maxOfflineAgeMs,
    },
    features: {
      allowRuntimeRepoSwitch: typeof incoming.features?.allowRuntimeRepoSwitch === 'boolean'
        ? incoming.features.allowRuntimeRepoSwitch
        : base.features.allowRuntimeRepoSwitch,
      enableMermaid: typeof incoming.features?.enableMermaid === 'boolean'
        ? incoming.features.enableMermaid
        : base.features.enableMermaid,
      showLastUpdated: typeof incoming.features?.showLastUpdated === 'boolean'
        ? incoming.features.showLastUpdated
        : base.features.showLastUpdated,
    },
  };
}

/**
 * Load saved source override from localStorage.
 */
export function getSavedSourceOverride() {
  try {
    const raw = window.localStorage.getItem(SOURCE_OVERRIDE_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    const check = validateGitHubConfig(parsed);
    return check.valid ? check.normalized : null;
  } catch {
    return null;
  }
}

/**
 * Persist a validated runtime source override.
 */
export function saveSourceOverride(githubConfig) {
  const check = validateGitHubConfig(githubConfig);
  if (!check.valid) {
    throw new Error(check.errors.join(' '));
  }
  try {
    window.localStorage.setItem(SOURCE_OVERRIDE_STORAGE_KEY, JSON.stringify(check.normalized));
  } catch {
    // Ignore storage quota errors gracefully
  }
  return check.normalized;
}

/**
 * Remove any saved runtime source override.
 */
export function clearSourceOverride() {
  try {
    window.localStorage.removeItem(SOURCE_OVERRIDE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Read optional GitHub source parameters from URL query string (?owner=&repo=&branch=&path=).
 */
export function readUrlSourceParams(search = (typeof window !== 'undefined' && window.location ? window.location.search : '')) {
  const params = new URLSearchParams(search);
  const owner = params.get('owner');
  const repository = params.get('repo') || params.get('repository');
  const branch = params.get('branch');
  const readmePath = params.get('path') || params.get('readme');

  if (!owner && !repository && !branch && !readmePath) {
    return null;
  }

  return {
    owner: owner || undefined,
    repository: repository || undefined,
    branch: branch || undefined,
    readmePath: readmePath || undefined,
  };
}

/**
 * Detect GitHub owner/username automatically from GitHub Pages hostname (e.g. username.github.io).
 */
function detectGithubOwnerFromHostname() {
  if (typeof window === 'undefined' || !window.location) {
    return null;
  }
  const hostname = window.location.hostname.toLowerCase();
  if (hostname.endsWith('.github.io')) {
    const parts = hostname.split('.');
    if (parts.length >= 3) {
      const sub = parts[0];
      if (sub && sub !== 'www' && sub !== 'pages') {
        return sub;
      }
    }
  }
  return null;
}

/**
 * Detect optional repository name from GitHub Pages subpath (e.g. username.github.io/my-project/).
 */
function detectGithubRepositoryFromPath() {
  if (typeof window === 'undefined' || !window.location) {
    return null;
  }
  const segments = window.location.pathname
    .split('/')
    .filter((s) => s && s !== 'index.html' && s !== '404.html');
  if (segments.length > 0) {
    const candidate = segments[0];
    if (/^[a-zA-Z0-9._-]+$/.test(candidate) && candidate.toLowerCase() !== 'tufaful.github.io') {
      return candidate;
    }
  }
  return null;
}

/**
 * Load site configuration from ./config/site.config.json and merge runtime overrides.
 */
export async function loadSiteConfig() {
  let fileConfig = null;
  try {
    const response = await fetch('./config/site.config.json', {
      cache: 'no-cache',
      headers: { Accept: 'application/json' },
    });
    if (response.ok) {
      fileConfig = await response.json();
    }
  } catch {
    // Fall back silently to DEFAULT_CONFIG when offline or file missing
  }

  const baseConfig = mergeConfig(DEFAULT_CONFIG, fileConfig);
  let activeGithub = { ...baseConfig.github };
  let hasOverride = false;

  // Auto-detect GitHub owner from GitHub Pages hostname if config is still default
  const detectedOwner = detectGithubOwnerFromHostname();
  const detectedRepo = detectGithubRepositoryFromPath();

  if (detectedOwner && activeGithub.owner === 'tufaful') {
    activeGithub.owner = detectedOwner;
    activeGithub.repository = detectedRepo || detectedOwner;
    if (baseConfig.siteTitle === DEFAULT_CONFIG.siteTitle) {
      baseConfig.siteTitle = `${detectedOwner} Documentation`;
    }
    if (baseConfig.siteUrl === DEFAULT_CONFIG.siteUrl) {
      baseConfig.siteUrl = `https://${detectedOwner}.github.io/`;
    }
  }

  if (baseConfig.features.allowRuntimeRepoSwitch) {
    const fromUrl = readUrlSourceParams();
    if (fromUrl) {
      activeGithub = {
        owner: fromUrl.owner ?? activeGithub.owner,
        repository: fromUrl.repository ?? activeGithub.repository,
        branch: fromUrl.branch ?? activeGithub.branch,
        readmePath: fromUrl.readmePath ?? activeGithub.readmePath,
      };
      hasOverride = true;
    } else {
      // Ensure clean URL visits always load the primary profile README
      clearSourceOverride();
    }
  }

  const validation = validateGitHubConfig(activeGithub);
  const config = {
    ...baseConfig,
    github: validation.normalized,
  };

  return {
    config,
    baseConfig,
    hasOverride,
    validation,
  };
}
