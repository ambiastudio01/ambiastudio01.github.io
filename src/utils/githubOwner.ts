export const DEFAULT_GITHUB_OWNER = 'tufaful';

const GITHUB_USERNAME_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

export function isValidGitHubUsername(value: string | null | undefined): value is string {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  return GITHUB_USERNAME_RE.test(trimmed);
}

/**
 * Extracts GitHub owner from a *.github.io hostname (e.g., "alice.github.io" -> "alice").
 */
export function detectOwnerFromHostname(hostname: string | null | undefined): string | null {
  if (!hostname || typeof hostname !== 'string') return null;
  const clean = hostname.trim().toLowerCase().replace(/\.$/, '');
  const match = clean.match(/^([a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38})\.github\.io$/i);
  if (!match) return null;
  const candidate = match[1];
  if (!candidate || candidate === 'www' || candidate === 'pages') return null;
  return candidate;
}

export interface OwnerResolutionInput {
  search?: string | null;
  hostname?: string | null;
  envOwner?: string | null;
  fallback?: string;
}

/**
 * Resolves the active GitHub username with zero manual config:
 * 1. Explicit URL query param (?owner=<user> or ?user=<user>)
 * 2. Runtime *.github.io hostname detection (<user>.github.io)
 * 3. Build-time VITE_GITHUB_OWNER env (auto-set by GitHub Actions, covers custom domains)
 * 4. Default owner fallback ("tufaful") for local dev and previews
 */
export function resolveGitHubOwner(input: OwnerResolutionInput = {}): string {
  const fallback = isValidGitHubUsername(input.fallback)
    ? input.fallback.trim()
    : DEFAULT_GITHUB_OWNER;

  if (input.search) {
    try {
      const params = new URLSearchParams(input.search);
      const queryOwner = params.get('owner') || params.get('user');
      if (isValidGitHubUsername(queryOwner)) {
        return queryOwner.trim();
      }
    } catch {
      // Ignore malformed query string
    }
  }

  const hostOwner = detectOwnerFromHostname(input.hostname);
  if (hostOwner && isValidGitHubUsername(hostOwner)) {
    return hostOwner;
  }

  if (isValidGitHubUsername(input.envOwner)) {
    return input.envOwner.trim();
  }

  return fallback;
}

function getRuntimeEnvOwner(): string | null {
  try {
    const raw = import.meta.env?.VITE_GITHUB_OWNER;
    return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

export const GITHUB_OWNER = resolveGitHubOwner({
  search: typeof window !== 'undefined' ? window.location.search : null,
  hostname: typeof window !== 'undefined' ? window.location.hostname : null,
  envOwner: getRuntimeEnvOwner(),
  fallback: DEFAULT_GITHUB_OWNER,
});

export const IS_DEFAULT_OWNER =
  GITHUB_OWNER.toLowerCase() === DEFAULT_GITHUB_OWNER.toLowerCase();

export const DEFAULT_SITE_HOST = `${GITHUB_OWNER}.github.io`;
export const DEFAULT_SITE_URL = `https://${DEFAULT_SITE_HOST}/`;
