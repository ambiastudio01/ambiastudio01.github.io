import type {
  ActivityItem,
  AggregatedLanguageSlice,
  GitHubEvent,
  GitHubProfile,
  GitHubRepo,
  LanguageSlice,
  RepoLanguageMaps,
  SortMode,
} from '../types/github';

const SCRATCH_NAME_PATTERNS = [
  /^test[-_\d]*$/i,
  /^tmp[-_]/i,
  /^temp[-_]/i,
  /^sandbox/i,
  /^playground/i,
  /^demo[-_]test/i,
];

const LANGUAGE_COLORS: Record<string, string> = {
  Kotlin: '#7F52FF',
  TypeScript: '#3178C6',
  JavaScript: '#EAB308',
  HTML: '#EA580C',
  CSS: '#2563EB',
  Python: '#3B82F6',
  Dart: '#0284C7',
  Java: '#D97706',
  PHP: '#6366F1',
  Shell: '#10B981',
  Dockerfile: '#0EA5E9',
  C: '#71717A',
  'C++': '#2563EB',
};

export function getLanguageColor(language: string | null | undefined): string {
  if (!language) return '#71717A';
  return LANGUAGE_COLORS[language] || '#3B82F6';
}

export function safeExternalUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function filterEligibleRepos(repos: GitHubRepo[], owner: string): GitHubRepo[] {
  const lowerOwner = owner.toLowerCase();
  return repos.filter((repo) => {
    if (!repo || !repo.name) return false;
    if (repo.fork || repo.archived || repo.disabled) return false;
    if (repo.name.toLowerCase() === lowerOwner) return false;
    if (SCRATCH_NAME_PATTERNS.some((pattern) => pattern.test(repo.name))) return false;
    const desc = (repo.description || '').trim();
    if (desc.length < 10) return false;
    return true;
  });
}

export function sortRepos(repos: GitHubRepo[], mode: SortMode): GitHubRepo[] {
  return [...repos].sort((a, b) => {
    if (mode === 'name') {
      return a.name.localeCompare(b.name);
    }
    if (mode === 'updated') {
      return (b.pushed_at || '').localeCompare(a.pushed_at || '');
    }
    const starDiff = (b.stargazers_count || 0) - (a.stargazers_count || 0);
    if (starDiff !== 0) return starDiff;
    return (b.pushed_at || '').localeCompare(a.pushed_at || '');
  });
}

export function getAvailableLanguages(
  repos: GitHubRepo[],
  repoLanguageMaps?: RepoLanguageMaps
): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const repo of repos) {
    const map = repoLanguageMaps?.[repo.name];
    const repoLangs = new Set<string>();
    if (map && Object.keys(map).length > 0) {
      for (const [lang, bytes] of Object.entries(map)) {
        if (bytes > 0) repoLangs.add(lang);
      }
    } else if (repo.language) {
      repoLangs.add(repo.language);
    }
    for (const lang of repoLangs) {
      counts.set(lang, (counts.get(lang) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function repoUsesLanguage(
  repo: GitHubRepo,
  language: string,
  repoLanguageMaps?: RepoLanguageMaps
): boolean {
  if (language === 'All') return true;
  if (repo.language === language) return true;
  const map = repoLanguageMaps?.[repo.name];
  return Boolean(map && (map[language] || 0) > 0);
}

export function filterReposByQueryAndLanguage(
  repos: GitHubRepo[],
  query: string,
  language: string,
  repoLanguageMaps?: RepoLanguageMaps
): GitHubRepo[] {
  const normalizedQuery = query.trim().toLowerCase();
  return repos.filter((repo) => {
    if (!repoUsesLanguage(repo, language, repoLanguageMaps)) {
      return false;
    }
    if (!normalizedQuery) return true;
    const extraLangs = repoLanguageMaps?.[repo.name]
      ? Object.keys(repoLanguageMaps[repo.name])
      : [];
    const haystack = [
      repo.name,
      repo.description || '',
      repo.language || '',
      ...extraLangs,
      ...(repo.topics || []),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

export function computePortfolioStats(
  profile: GitHubProfile | null,
  eligibleRepos: GitHubRepo[],
  aggregatedLanguages?: AggregatedLanguageSlice[]
): {
  shippedCount: number;
  totalStars: number;
  totalForks: number;
  primaryLanguage: string;
  languageCount: number;
  followers: number;
} {
  let totalStars = 0;
  let totalForks = 0;
  for (const repo of eligibleRepos) {
    totalStars += repo.stargazers_count || 0;
    totalForks += repo.forks_count || 0;
  }
  const langs = getAvailableLanguages(eligibleRepos);
  const languageCount =
    aggregatedLanguages && aggregatedLanguages.length > 0
      ? aggregatedLanguages.length
      : langs.length;
  return {
    shippedCount: eligibleRepos.length,
    totalStars,
    totalForks,
    primaryLanguage: aggregatedLanguages?.[0]?.name || langs[0]?.name || '—',
    languageCount,
    followers: profile?.followers ?? 0,
  };
}

export function formatLanguagePercent(percent: number): string {
  if (!Number.isFinite(percent) || percent <= 0) return '0%';
  if (percent < 0.1) return '<0.1%';
  return `${percent.toFixed(1)}%`;
}

export function aggregateLanguagesByBytes(
  repos: GitHubRepo[],
  repoLanguageMaps: RepoLanguageMaps
): AggregatedLanguageSlice[] {
  const byteTotals = new Map<string, number>();
  const repoSets = new Map<string, Set<string>>();

  for (const repo of repos) {
    const map = repoLanguageMaps[repo.name];
    if (!map) continue;
    for (const [lang, bytes] of Object.entries(map)) {
      if (!Number.isFinite(bytes) || bytes <= 0) continue;
      byteTotals.set(lang, (byteTotals.get(lang) || 0) + bytes);
      if (!repoSets.has(lang)) repoSets.set(lang, new Set());
      repoSets.get(lang)!.add(repo.name);
    }
  }

  const totalBytes = [...byteTotals.values()].reduce((sum, value) => sum + value, 0);
  if (totalBytes <= 0) return [];

  return [...byteTotals.entries()]
    .map(([name, bytes]) => ({
      name,
      bytes,
      percent: Math.round((bytes / totalBytes) * 10000) / 100,
      repoCount: repoSets.get(name)?.size || 0,
      color: getLanguageColor(name),
    }))
    .sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name));
}

export function computePrimaryLanguageBreakdown(repos: GitHubRepo[]): AggregatedLanguageSlice[] {
  const counts = new Map<string, number>();
  for (const repo of repos) {
    if (!repo.language) continue;
    counts.set(repo.language, (counts.get(repo.language) || 0) + 1);
  }
  const total = [...counts.values()].reduce((sum, value) => sum + value, 0);
  if (total <= 0) return [];

  return [...counts.entries()]
    .map(([name, count]) => ({
      name,
      bytes: count,
      percent: Math.round((count / total) * 10000) / 100,
      repoCount: count,
      color: getLanguageColor(name),
    }))
    .sort((a, b) => b.repoCount - a.repoCount || a.name.localeCompare(b.name));
}

export function formatActivityFeed(
  events: GitHubEvent[],
  allowedRepoNames: Set<string>,
  owner: string,
  limit = 6
): ActivityItem[] {
  if (!Array.isArray(events)) return [];
  const sorted = [...events].sort((a, b) =>
    String(b?.created_at || '').localeCompare(String(a?.created_at || ''))
  );
  const seen = new Set<string>();
  const items: ActivityItem[] = [];

  for (const event of sorted) {
    if (items.length >= limit) break;
    const fullName = event?.repo?.name || '';
    if (!fullName.startsWith(`${owner}/`)) continue;
    const repoName = fullName.slice(owner.length + 1);
    if (allowedRepoNames.size > 0 && !allowedRepoNames.has(repoName)) continue;

    const isoDate = event.created_at || '';
    const date = isoDate.slice(0, 10);
    if (!date) continue;

    const dedupeKey = `${event.type}:${repoName}:${date}`;
    if (seen.has(dedupeKey)) continue;

    const baseRepoUrl = `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`;

    if (event.type === 'ReleaseEvent' && event.payload?.action === 'published') {
      const tag = event.payload.release?.tag_name || 'new release';
      items.push({
        id: event.id,
        date,
        isoDate,
        kind: 'release',
        repoName,
        label: `Published release ${tag}`,
        url: safeExternalUrl(event.payload.release?.html_url) || `${baseRepoUrl}/releases`,
      });
      seen.add(dedupeKey);
    } else if (event.type === 'CreateEvent' && event.payload?.ref_type === 'repository') {
      items.push({
        id: event.id,
        date,
        isoDate,
        kind: 'create',
        repoName,
        label: 'Created repository',
        url: baseRepoUrl,
      });
      seen.add(dedupeKey);
    } else if (event.type === 'PushEvent') {
      items.push({
        id: event.id,
        date,
        isoDate,
        kind: 'push',
        repoName,
        label: 'Pushed updates',
        url: baseRepoUrl,
      });
      seen.add(dedupeKey);
    }
  }

  return items;
}

export function computeLanguageBreakdown(languages: Record<string, number>): LanguageSlice[] {
  const entries = Object.entries(languages).filter(([, bytes]) => bytes > 0);
  const total = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
  if (total === 0) return [];
  return entries
    .map(([name, bytes]) => ({
      name,
      bytes,
      percent: Math.round((bytes / total) * 1000) / 10,
      color: getLanguageColor(name),
    }))
    .sort((a, b) => b.bytes - a.bytes);
}

export function formatShortDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function prettifyRepoTitle(name: string): string {
  return name.replace(/[-_]+/g, ' ');
}
