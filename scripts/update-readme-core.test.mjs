import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MARKERS,
  isEligibleRepo,
  sortRepos,
  formatProjectsSection,
  formatActivitySection,
  formatLastUpdatedLine,
  replaceMarkerBlock,
  stripUpdatedTimestamp,
} from './update-readme-core.mjs';

test('isEligibleRepo keeps real repos (even with short or empty descriptions) and filters forks, profile repo, and scratch repos', () => {
  assert.equal(
    isEligibleRepo({
      name: 'RentLedger',
      fork: false,
      archived: false,
      description: '100% offline Android rental management app.',
    }),
    true
  );
  assert.equal(
    isEligibleRepo({
      name: 'OpenHost',
      fork: false,
      archived: false,
      description: 'OH',
    }),
    true
  );
  assert.equal(
    isEligibleRepo({
      name: 'NoDescApp',
      fork: false,
      archived: false,
      description: null,
    }),
    true
  );
  assert.equal(
    isEligibleRepo({
      name: 'VaultExplorer',
      fork: true,
      description: 'Flutter encrypted container app.',
    }),
    false
  );
  assert.equal(
    isEligibleRepo({
      name: 'tufaful',
      fork: false,
      description: 'Official developer profile repository.',
    }),
    false
  );
  assert.equal(
    isEligibleRepo({
      name: 'Test-',
      fork: false,
      description: 'Oph ',
    }),
    false
  );
  assert.equal(
    isEligibleRepo({
      name: 'ArchivedApp',
      fork: false,
      archived: true,
      description: 'Old archived project with full description.',
    }),
    false
  );
});

test('sortRepos orders by stars descending then pushed_at descending', () => {
  const sorted = sortRepos([
    { name: 'RentLedger', stargazers_count: 0, pushed_at: '2026-12-18T17:39:09Z' },
    { name: 'AttendGate', stargazers_count: 1, pushed_at: '2026-12-15T13:58:57Z' },
    { name: 'Shop-Management-Pro', stargazers_count: 2, pushed_at: '2026-12-17T16:59:02Z' },
    { name: 'Tally-Khata-Pro', stargazers_count: 1, pushed_at: '2026-12-18T11:18:35Z' },
  ]);
  assert.deepEqual(
    sorted.map((r) => r.name),
    ['Shop-Management-Pro', 'Tally-Khata-Pro', 'AttendGate', 'RentLedger']
  );
});

test('formatProjectsSection preserves curated metadata, auto-formats new repos, and sanitizes HTML', () => {
  const output = formatProjectsSection(
    [
      {
        name: 'Shop-Management-Pro',
        html_url: 'https://github.com/tufaful/Shop-Management-Pro',
        description: 'Retail ERP',
        language: 'HTML',
        stargazers_count: 2,
        forks_count: 0,
        pushed_at: '2026-12-17T16:59:02Z',
      },
      {
        name: 'RentLedger',
        html_url: 'https://github.com/tufaful/RentLedger',
        description: 'Offline rental manager <script>alert(1)</script>',
        homepage: 'javascript:alert(1)',
        language: 'Kotlin',
        stargazers_count: 0,
        forks_count: 0,
        pushed_at: '2026-12-18T17:39:09Z',
      },
    ],
    { RentLedger: 'v1.0.0' },
    'tufaful'
  );

  assert.match(output, /NETLIFY_DEMO/);
  assert.match(output, /Shop Management Pro — Flagship ERP, POS & Android APK/);
  assert.match(output, /\[RentLedger\]\(https:\/\/github\.com\/tufaful\/RentLedger\)/);
  assert.match(output, /github\/v\/release\/tufaful\/RentLedger/);
  assert.doesNotMatch(output, /<script>/);
  assert.doesNotMatch(output, /javascript:alert/);
  assert.match(output, /&lt;script&gt;/);
});

test('formatActivitySection filters disallowed repos, deduplicates pushes, and respects limit', () => {
  const events = [
    {
      type: 'ReleaseEvent',
      repo: { name: 'tufaful/Test-' },
      created_at: '2026-12-18T21:10:00Z',
      payload: { action: 'published', release: { tag_name: 'V1.2.0' } },
    },
    {
      type: 'ForkEvent',
      repo: { name: 'R0b0To/VaultExplorer' },
      created_at: '2026-12-19T13:14:12Z',
      payload: {},
    },
    {
      type: 'PushEvent',
      repo: { name: 'tufaful/RentLedger' },
      created_at: '2026-12-18T17:29:17Z',
      payload: {},
    },
    {
      type: 'PushEvent',
      repo: { name: 'tufaful/RentLedger' },
      created_at: '2026-12-18T15:00:00Z',
      payload: {},
    },
    {
      type: 'ReleaseEvent',
      repo: { name: 'tufaful/Tally-Khata-Pro' },
      created_at: '2026-12-18T11:18:35Z',
      payload: { action: 'published', release: { tag_name: 'v1.1.0' } },
    },
    {
      type: 'CreateEvent',
      repo: { name: 'tufaful/RentLedger' },
      created_at: '2026-12-18T10:00:00Z',
      payload: { ref_type: 'repository' },
    },
  ];

  const allowed = new Set(['RentLedger', 'Tally-Khata-Pro']);
  const output = formatActivitySection(
    [...events].reverse(),
    allowed,
    'tufaful',
    5
  );
  const lines = output.split('\n');

  assert.equal(lines.length, 3);
  assert.doesNotMatch(output, /Test-/);
  assert.doesNotMatch(output, /VaultExplorer/);
  assert.match(lines[0], /Pushed updates to \[RentLedger\]/);
  assert.match(lines[1], /Published release \*\*v1\.1\.0\*\*/);
  assert.match(lines[2], /Created repository \[RentLedger\]/);
});

test('replaceMarkerBlock updates only target block and throws on invalid markers', () => {
  const sample = [
    '# Title',
    `<!-- ${MARKERS.PROJECTS}:START -->`,
    'old content',
    `<!-- ${MARKERS.PROJECTS}:END -->`,
    'footer',
  ].join('\n');

  const updated = replaceMarkerBlock(sample, MARKERS.PROJECTS, 'new content');
  assert.equal(
    updated,
    [
      '# Title',
      `<!-- ${MARKERS.PROJECTS}:START -->`,
      '',
      'new content',
      '',
      `<!-- ${MARKERS.PROJECTS}:END -->`,
      'footer',
    ].join('\n')
  );

  assert.throws(() => replaceMarkerBlock('# No markers', MARKERS.PROJECTS, 'x'));
});

test('stripUpdatedTimestamp ignores date-only changes', () => {
  const a = [
    'body',
    `<!-- ${MARKERS.UPDATED}:START -->`,
    formatLastUpdatedLine('2026-12-19T00:00:00Z'),
    `<!-- ${MARKERS.UPDATED}:END -->`,
  ].join('\n');
  const b = [
    'body',
    `<!-- ${MARKERS.UPDATED}:START -->`,
    formatLastUpdatedLine('2026-12-20T00:00:00Z'),
    `<!-- ${MARKERS.UPDATED}:END -->`,
  ].join('\n');

  assert.equal(stripUpdatedTimestamp(a), stripUpdatedTimestamp(b));
});
