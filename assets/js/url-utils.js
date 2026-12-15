/**
 * URL validation, path normalization, and GitHub relative asset resolution.
 * Designed to run identically in browsers and Node.js test environments.
 */

const GITHUB_OWNER_PATTERN = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
const GITHUB_REPO_PATTERN = /^[a-zA-Z0-9._-]{1,100}$/;
const GITHUB_BRANCH_PATTERN = /^[a-zA-Z0-9._/-]{1,120}$/;
const README_PATH_PATTERN = /^[a-zA-Z0-9._/ -]{1,250}$/;

const SAFE_URL_SCHEMES = new Set(['https:', 'http:', 'mailto:']);
const DANGEROUS_SCHEME_PREFIX = /^(?:javascript|vbscript|data|file|blob):/i;

/**
 * Strip ASCII control characters and surrounding whitespace before URL inspection.
 * @param {string} raw
 * @returns {string}
 */
function cleanRawUrl(raw) {
  if (typeof raw !== 'string') {
    return '';
  }
  return raw.replace(/[\u0000-\u001F\u007F]+/g, '').trim();
}

/**
 * Validate GitHub source configuration values strictly before making API requests.
 * @param {object} input
 * @returns {{ valid: boolean, errors: string[], normalized: { owner: string, repository: string, branch: string, readmePath: string } }}
 */
export function validateGitHubConfig(input) {
  const errors = [];
  const owner = typeof input?.owner === 'string' ? input.owner.trim() : '';
  const repository = typeof input?.repository === 'string' ? input.repository.trim() : '';
  const branch = typeof input?.branch === 'string' ? input.branch.trim() : 'main';
  const rawPath = typeof input?.readmePath === 'string' ? input.readmePath.trim() : 'README.md';
  const readmePath = rawPath.replace(/^\/+/, '');

  if (!owner || !GITHUB_OWNER_PATTERN.test(owner)) {
    errors.push('GitHub username/owner must be 1–39 alphanumeric characters or hyphens.');
  }

  if (!repository || repository === '.' || repository === '..' || !GITHUB_REPO_PATTERN.test(repository)) {
    errors.push('Repository name contains invalid characters.');
  }

  if (
    !branch ||
    !GITHUB_BRANCH_PATTERN.test(branch) ||
    branch.startsWith('/') ||
    branch.endsWith('/') ||
    branch.includes('..') ||
    branch.includes('//')
  ) {
    errors.push('Branch name is invalid.');
  }

  const pathSegments = readmePath.split('/');
  const hasInvalidSegment = pathSegments.some((segment) => segment === '' || segment === '.' || segment === '..');
  if (
    !readmePath ||
    !README_PATH_PATTERN.test(readmePath) ||
    readmePath.includes('\\') ||
    hasInvalidSegment
  ) {
    errors.push('README file path must be a valid relative path inside the repository.');
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      owner,
      repository,
      branch,
      readmePath,
    },
  };
}

/**
 * Verify that a URL does not use an executable or unsafe scheme.
 * @param {string} url
 * @returns {boolean}
 */
export function isSafeUrl(url) {
  const cleaned = cleanRawUrl(url);
  if (!cleaned) {
    return false;
  }

  if (cleaned.startsWith('#')) {
    return true;
  }

  // Normalize whitespace inside scheme checks (e.g. "java\tscript:")
  const compact = cleaned.replace(/\s+/g, '');
  if (DANGEROUS_SCHEME_PREFIX.test(compact)) {
    return false;
  }

  // Reject protocol-relative URLs (//evil.example) to prevent ambiguous scheme upgrades
  if (cleaned.startsWith('//')) {
    return false;
  }

  // If it contains a scheme, require an explicit safe protocol
  const schemeMatch = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.exec(compact);
  if (schemeMatch) {
    return SAFE_URL_SCHEMES.has(schemeMatch[0].toLowerCase());
  }

  // Relative path is safe
  return true;
}

/**
 * Extract directory portion of a repository file path.
 * @param {string} filePath
 * @returns {string}
 */
export function getRepoDirectory(filePath) {
  const normalized = String(filePath || '').replace(/^\/+/, '');
  const lastSlash = normalized.lastIndexOf('/');
  return lastSlash === -1 ? '' : normalized.slice(0, lastSlash);
}

/**
 * Resolve a relative path against a repository base directory without allowing traversal outside root.
 * @param {string} baseDir
 * @param {string} relativePath
 * @returns {string}
 */
export function normalizeRepoPath(baseDir, relativePath) {
  const isRootRelative = relativePath.startsWith('/');
  const combined = isRootRelative
    ? relativePath.slice(1)
    : baseDir
      ? `${baseDir}/${relativePath}`
      : relativePath;

  const segments = [];
  for (const part of combined.split('/')) {
    if (!part || part === '.') {
      continue;
    }
    if (part === '..') {
      if (segments.length > 0) {
        segments.pop();
      }
      continue;
    }
    segments.push(part);
  }
  return segments.join('/');
}

/**
 * Encode each slash-delimited segment safely for URLs.
 * @param {string} repoPath
 * @returns {string}
 */
export function encodeRepoPath(repoPath) {
  return repoPath
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

/**
 * Convert a GitHub blob image URL to its raw.githubusercontent.com equivalent.
 * @param {string} absoluteUrl
 * @returns {string}
 */
function normalizeGitHubBlobImage(absoluteUrl) {
  try {
    const parsed = new URL(absoluteUrl);
    if (parsed.hostname === 'github.com') {
      const parts = parsed.pathname.split('/').filter(Boolean);
      // /{owner}/{repo}/blob/{branch}/{...path}
      if (parts.length >= 5 && parts[2] === 'blob') {
        const [owner, repo, , branch, ...rest] = parts;
        return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${rest.join('/')}`;
      }
      // /{owner}/{repo}/raw/{branch}/{...path}
      if (parts.length >= 5 && parts[2] === 'raw') {
        const [owner, repo, , branch, ...rest] = parts;
        return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${rest.join('/')}`;
      }
    }
  } catch {
    return absoluteUrl;
  }
  return absoluteUrl;
}

/**
 * Resolve an image URL (relative or absolute) against the configured GitHub repository and branch.
 * @param {string} rawSrc
 * @param {{ owner: string, repository: string, branch: string, readmePath?: string }} githubConfig
 * @returns {string}
 */
export function resolveImageUrl(rawSrc, githubConfig) {
  const cleaned = cleanRawUrl(rawSrc);
  if (!cleaned || !isSafeUrl(cleaned)) {
    return '';
  }

  if (/^https?:\/\//i.test(cleaned)) {
    return normalizeGitHubBlobImage(cleaned);
  }

  if (cleaned.startsWith('#') || cleaned.startsWith('mailto:')) {
    return '';
  }

  // Strip query/hash from relative image paths cleanly
  const [pathOnly, queryPart] = cleaned.split('?');
  const [cleanPath] = pathOnly.split('#');

  const baseDir = getRepoDirectory(githubConfig.readmePath || 'README.md');
  const resolved = normalizeRepoPath(baseDir, cleanPath);
  if (!resolved) {
    return '';
  }

  const encodedOwner = encodeURIComponent(githubConfig.owner);
  const encodedRepo = encodeURIComponent(githubConfig.repository);
  const encodedBranch = encodeRepoPath(githubConfig.branch);
  const encodedFile = encodeRepoPath(resolved);

  // Strip "?raw=true" since raw.githubusercontent.com serves raw directly
  const suffix = queryPart && queryPart !== 'raw=true' ? `?${queryPart}` : '';
  return `https://raw.githubusercontent.com/${encodedOwner}/${encodedRepo}/${encodedBranch}/${encodedFile}${suffix}`;
}

/**
 * Resolve a Markdown link href against the configured repository and branch.
 * @param {string} rawHref
 * @param {{ owner: string, repository: string, branch: string, readmePath?: string }} githubConfig
 * @returns {{ href: string, isExternal: boolean, isAnchor: boolean }}
 */
export function resolveLinkUrl(rawHref, githubConfig) {
  const cleaned = cleanRawUrl(rawHref);
  if (!cleaned || !isSafeUrl(cleaned)) {
    return { href: '', isExternal: false, isAnchor: false };
  }

  if (cleaned.startsWith('#')) {
    return { href: cleaned, isExternal: false, isAnchor: true };
  }

  if (/^(?:https?:|mailto:)/i.test(cleaned)) {
    return { href: cleaned, isExternal: true, isAnchor: false };
  }

  // Separate hash and query
  const hashIndex = cleaned.indexOf('#');
  const hashPart = hashIndex >= 0 ? cleaned.slice(hashIndex) : '';
  const withoutHash = hashIndex >= 0 ? cleaned.slice(0, hashIndex) : cleaned;
  const queryIndex = withoutHash.indexOf('?');
  const queryPart = queryIndex >= 0 ? withoutHash.slice(queryIndex) : '';
  const pathPart = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;

  const baseDir = getRepoDirectory(githubConfig.readmePath || 'README.md');
  const resolved = normalizeRepoPath(baseDir, pathPart);

  const encodedOwner = encodeURIComponent(githubConfig.owner);
  const encodedRepo = encodeURIComponent(githubConfig.repository);
  const encodedBranch = encodeRepoPath(githubConfig.branch);

  if (!resolved) {
    return {
      href: `https://github.com/${encodedOwner}/${encodedRepo}/tree/${encodedBranch}${hashPart}`,
      isExternal: true,
      isAnchor: false,
    };
  }

  const isDirectoryLink = pathPart.endsWith('/');
  const mode = isDirectoryLink ? 'tree' : 'blob';
  const encodedFile = encodeRepoPath(resolved);

  return {
    href: `https://github.com/${encodedOwner}/${encodedRepo}/${mode}/${encodedBranch}/${encodedFile}${queryPart}${hashPart}`,
    isExternal: true,
    isAnchor: false,
  };
}

/**
 * Build standard GitHub repository web URL.
 */
export function buildGitHubRepoUrl(githubConfig) {
  return `https://github.com/${encodeURIComponent(githubConfig.owner)}/${encodeURIComponent(githubConfig.repository)}`;
}

/**
 * Build GitHub file viewer URL for the configured README.
 */
export function buildGitHubFileUrl(githubConfig) {
  const encodedOwner = encodeURIComponent(githubConfig.owner);
  const encodedRepo = encodeURIComponent(githubConfig.repository);
  const encodedBranch = encodeRepoPath(githubConfig.branch);
  const encodedPath = encodeRepoPath(githubConfig.readmePath || 'README.md');
  return `https://github.com/${encodedOwner}/${encodedRepo}/blob/${encodedBranch}/${encodedPath}`;
}

/**
 * Build GitHub edit URL for the configured README.
 */
export function buildGitHubEditUrl(githubConfig) {
  const encodedOwner = encodeURIComponent(githubConfig.owner);
  const encodedRepo = encodeURIComponent(githubConfig.repository);
  const encodedBranch = encodeRepoPath(githubConfig.branch);
  const encodedPath = encodeRepoPath(githubConfig.readmePath || 'README.md');
  return `https://github.com/${encodedOwner}/${encodedRepo}/edit/${encodedBranch}/${encodedPath}`;
}
