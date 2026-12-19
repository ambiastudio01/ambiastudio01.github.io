import test from 'node:test';
import assert from 'node:assert/strict';
import type { GitHubEvent, GitHubProfile, GitHubRepo } from '../types/github';
import {
  filterEligibleRepos,
  sortRepos,
  getAvailableLanguages,
  filterReposByQueryAndLanguage,
  computePortfolioStats,
  aggregateLanguagesByBytes,
  computePrimaryLanguageBreakdown,
  formatLanguagePercent,
  formatActivityFeed,
  computeLanguageBreakdown,
  safeExternalUrl,
  formatBytes,
} from './githubLogic';

function makeRepo(overrides: Partial<GitHubRepo> & { name: string }): GitHubRepo {
  return {
    id: Math.floor(Math.random() * 10000),
    full_name: `tufaful/${overrides.name}`,
    html_url: `https://github.com/tufaful/${overrides.name}`,
    description: 'Production software repository description.',
    homepage: null,
    language: 'TypeScript',
    stargazers_count: 1,
    forks_count: 0,
    open_issues_count: 0,
    fork: false,
    archived: false,
    default_branch: 'main',
    pushed_at: '2026-12-18T10:00:00Z',
    created_at: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

test('filterEligibleRepos excludes forks, profile repo, archived, and scratch repos while allowing short or missing descriptions', () => {
  const repos = [
    makeRepo({ name: 'RentLedger', language: 'Kotlin' }),
    makeRepo({ name: 'OpenHost', description: 'OH', language: 'TypeScript' }),
    makeRepo({ name: 'NoDescApp', description: null, language: 'JavaScript' }),
    makeRepo({ name: 'VaultExplorer', fork: true }),
    makeRepo({ name: 'tufaful' }),
    makeRepo({ name: 'Test-', description: 'Oph ' }),
    makeRepo({ name: 'LegacyApp', archived: true }),
  ];

  const eligible = filterEligibleRepos(repos, 'tufaful');
  assert.deepEqual(
    eligible.map((r) => r.name),
    ['RentLedger', 'OpenHost', 'NoDescApp']
  );
});

test('sortRepos handles stars, updated, and name modes', () => {
  const repos = [
    makeRepo({ name: 'RentLedger', stargazers_count: 0, pushed_at: '2026-12-18T18:00:00Z' }),
    makeRepo({ name: 'AttendGate', stargazers_count: 1, pushed_at: '2026-12-15T12:00:00Z' }),
    makeRepo({ name: 'Shop-Management-Pro', stargazers_count: 2, pushed_at: '2026-12-17T12:00:00Z' }),
  ];

  assert.deepEqual(
    sortRepos(repos, 'stars').map((r) => r.name),
    ['Shop-Management-Pro', 'AttendGate', 'RentLedger']
  );
  assert.deepEqual(
    sortRepos(repos, 'updated').map((r) => r.name),
    ['RentLedger', 'Shop-Management-Pro', 'AttendGate']
  );
  assert.deepEqual(
    sortRepos(repos, 'name').map((r) => r.name),
    ['AttendGate', 'RentLedger', 'Shop-Management-Pro']
  );
});

test('filterReposByQueryAndLanguage filters cleanly across name, description, and language', () => {
  const repos = [
    makeRepo({ name: 'RentLedger', language: 'Kotlin', description: 'Rental accounting app' }),
    makeRepo({ name: 'PayrollMS', language: 'TypeScript', description: 'Corporate HR suite' }),
  ];

  assert.equal(filterReposByQueryAndLanguage(repos, 'rent', 'All').length, 1);
  assert.equal(filterReposByQueryAndLanguage(repos, '', 'Kotlin').length, 1);
  assert.equal(filterReposByQueryAndLanguage(repos, 'payroll', 'Kotlin').length, 0);
  assert.deepEqual(getAvailableLanguages(repos), [
    { name: 'Kotlin', count: 1 },
    { name: 'TypeScript', count: 1 },
  ]);
});

test('computePortfolioStats totals stars, forks, and selects top language', () => {
  const profile: GitHubProfile = {
    login: 'tufaful',
    name: 'MD Tufaful Ambia',
    avatar_url: 'https://avatars.githubusercontent.com/u/1',
    html_url: 'https://github.com/tufaful',
    bio: null,
    location: 'Bangladesh',
    blog: null,
    email: null,
    public_repos: 9,
    followers: 12,
    following: 4,
  };
  const repos = [
    makeRepo({ name: 'A', language: 'Kotlin', stargazers_count: 2, forks_count: 1 }),
    makeRepo({ name: 'B', language: 'Kotlin', stargazers_count: 1, forks_count: 0 }),
    makeRepo({ name: 'C', language: 'TypeScript', stargazers_count: 3, forks_count: 1 }),
  ];

  assert.deepEqual(computePortfolioStats(profile, repos), {
    shippedCount: 3,
    totalStars: 6,
    totalForks: 2,
    primaryLanguage: 'Kotlin',
    languageCount: 2,
    followers: 12,
  });
});

test('aggregateLanguagesByBytes merges bytes across repos, formats tiny percents, and supports secondary filtering', () => {
  const repos = [
    makeRepo({ name: 'Shop-Management-Pro', language: 'HTML' }),
    makeRepo({ name: 'AttendGate', language: 'Kotlin' }),
    makeRepo({ name: 'PayrollMS', language: 'TypeScript' }),
  ];
  const maps = {
    'Shop-Management-Pro': { HTML: 98400, TypeScript: 1400, JavaScript: 200, Shell: 10 },
    AttendGate: { Kotlin: 50000 },
    PayrollMS: { TypeScript: 49990 },
  };

  const aggregated = aggregateLanguagesByBytes(repos, maps);
  assert.equal(aggregated.length, 5);
  assert.equal(aggregated[0].name, 'HTML');
  assert.equal(aggregated[1].name, 'TypeScript');
  assert.equal(aggregated[1].repoCount, 2);
  assert.equal(aggregated[2].name, 'Kotlin');
  assert.equal(formatLanguagePercent(aggregated[4].percent), '<0.1%');
  assert.equal(formatLanguagePercent(12.34), '12.3%');

  // Filtering by secondary language matches Shop-Management-Pro too
  assert.deepEqual(
    filterReposByQueryAndLanguage(repos, '', 'TypeScript', maps).map((r) => r.name),
    ['Shop-Management-Pro', 'PayrollMS']
  );
  assert.deepEqual(
    filterReposByQueryAndLanguage(repos, '', 'JavaScript', maps).map((r) => r.name),
    ['Shop-Management-Pro']
  );

  // Fallback uses primary repo languages cleanly when byte maps are unavailable
  const fallback = computePrimaryLanguageBreakdown(repos);
  assert.equal(fallback.length, 3);
  assert.equal(fallback[0].repoCount, 1);
  assert.equal(
    getAvailableLanguages(repos, maps).find((l) => l.name === 'TypeScript')?.count,
    2
  );
});

test('formatActivityFeed sorts chronologically newest-first, filters disallowed repos, and deduplicates', () => {
  const events: GitHubEvent[] = [
    {
      id: '1',
      type: 'PushEvent',
      repo: { name: 'tufaful/RentLedger' },
      created_at: '2026-12-17T08:00:00Z',
    },
    {
      id: '2',
      type: 'ReleaseEvent',
      repo: { name: 'tufaful/Test-' },
      created_at: '2026-12-19T01:00:00Z',
      payload: { action: 'published', release: { tag_name: 'v1.0.0' } },
    },
    {
      id: '3',
      type: 'ReleaseEvent',
      repo: { name: 'tufaful/RentLedger' },
      created_at: '2026-12-18T18:00:00Z',
      payload: { action: 'published', release: { tag_name: 'V1.5.0' } },
    },
    {
      id: '4',
      type: 'PushEvent',
      repo: { name: 'tufaful/RentLedger' },
      created_at: '2026-12-17T10:00:00Z',
    },
  ];

  const feed = formatActivityFeed(events, new Set(['RentLedger']), 'tufaful', 5);
  assert.equal(feed.length, 2);
  assert.equal(feed[0].kind, 'release');
  assert.equal(feed[1].kind, 'push');
});

test('computeLanguageBreakdown, safeExternalUrl, and formatBytes behave safely', () => {
  const breakdown = computeLanguageBreakdown({ Kotlin: 750, Java: 250 });
  assert.equal(breakdown[0].name, 'Kotlin');
  assert.equal(breakdown[0].percent, 75);
  assert.equal(safeExternalUrl('javascript:alert(1)'), null);
  assert.equal(safeExternalUrl('https://tufaful.github.io'), 'https://tufaful.github.io/');
  assert.equal(formatBytes(1024 * 1024 * 2.5), '2.5 MB');
});
