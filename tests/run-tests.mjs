import assert from 'node:assert/strict';
import { createCacheStore } from '../assets/js/cache.js';
import { detectGitHubSourceFromLocation, readUrlSourceParams } from '../assets/js/config.js';
import {
  decodeBase64Utf8,
  fetchReadme,
  fetchUserRepositories,
  GitHubApiError,
  sortRepositoriesWithPinnedFirst,
} from '../assets/js/github-api.js';
import {
  createHeadingSlug,
  renderMarkdown,
  replaceEmojiShortcodes,
  stripPromotionalSignature,
} from '../assets/js/markdown-engine.js';
import { buildNavigationTree } from '../assets/js/navigation.js';
import { searchIndex } from '../assets/js/search.js';
import {
  isSafeUrl,
  resolveImageUrl,
  resolveLinkUrl,
  validateGitHubConfig,
} from '../assets/js/url-utils.js';

const offlineOnly = process.argv.includes('--offline');

const results = [];

async function test(name, fn) {
  try {
    await fn();
    results.push({ name, passed: true });
    console.log(`  PASS  ${name}`);
  } catch (err) {
    results.push({ name, passed: false, error: err });
    console.error(`  FAIL  ${name}\n        ${err instanceof Error ? err.message : String(err)}`);
  }
}

function createMemoryStorage() {
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    key(index) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

console.log('\nTufaful Documentation — Automated Test Suite\n');

// 1. Validation & Security
await test('Config validation accepts valid public GitHub repository coordinates', () => {
  const res = validateGitHubConfig({
    owner: 'tufaful',
    repository: 'Shop-Management-Pro',
    branch: 'main',
    readmePath: 'README.md',
  });
  assert.equal(res.valid, true);
  assert.equal(res.errors.length, 0);
});

await test('Config validation blocks path traversal and invalid owner/repo inputs', () => {
  const badPath = validateGitHubConfig({
    owner: 'tufaful',
    repository: 'Shop-Management-Pro',
    branch: 'main',
    readmePath: '../../etc/passwd',
  });
  assert.equal(badPath.valid, false);

  const badOwner = validateGitHubConfig({
    owner: '-bad--owner-',
    repository: 'repo',
    branch: 'main',
    readmePath: 'README.md',
  });
  assert.equal(badOwner.valid, false);

  const badBranch = validateGitHubConfig({
    owner: 'tufaful',
    repository: 'repo',
    branch: 'main..evil',
    readmePath: 'README.md',
  });
  assert.equal(badBranch.valid, false);
});

await test('URL source parser reads query parameters accurately and returns null on empty search', () => {
  assert.equal(readUrlSourceParams(''), null);
  assert.equal(readUrlSourceParams('?'), null);

  const parsedRepo = readUrlSourceParams('?repo=Shop-Management-Pro');
  assert.deepEqual(parsedRepo, {
    owner: undefined,
    repository: 'Shop-Management-Pro',
    branch: undefined,
    readmePath: undefined,
  });

  const parsedFull = readUrlSourceParams('?owner=tufaful&repo=MyProject&branch=dev&path=docs/readme.md');
  assert.deepEqual(parsedFull, {
    owner: 'tufaful',
    repository: 'MyProject',
    branch: 'dev',
    readmePath: 'docs/readme.md',
  });
});

await test('GitHub Pages auto-detection resolves forked owner and optional project subpath', () => {
  assert.deepEqual(detectGitHubSourceFromLocation('alice.github.io', '/'), {
    owner: 'alice',
    repository: 'alice',
  });
  assert.deepEqual(detectGitHubSourceFromLocation('alice.github.io', '/alice.github.io/'), {
    owner: 'alice',
    repository: 'alice',
  });
  assert.deepEqual(detectGitHubSourceFromLocation('alice.github.io', '/my-docs/'), {
    owner: 'alice',
    repository: 'my-docs',
  });
  assert.equal(detectGitHubSourceFromLocation('localhost', '/'), null);
});

await test('Safe URL validation blocks executable schemes and allows safe protocols', () => {
  assert.equal(isSafeUrl('https://github.com/tufaful'), true);
  assert.equal(isSafeUrl('#installation'), true);
  assert.equal(isSafeUrl('./docs/guide.md'), true);
  assert.equal(isSafeUrl('mailto:hello@example.com'), true);

  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('  JaVa\tScRiPt:alert(1)'), false);
  assert.equal(isSafeUrl('vbscript:msgbox(1)'), false);
  assert.equal(isSafeUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeUrl('//evil.example/payload'), false);
});

// 2. Relative Image & Link Resolution
await test('Relative image URLs resolve to raw.githubusercontent.com against README directory', () => {
  const cfg = {
    owner: 'tufaful',
    repository: 'Shop-Management-Pro',
    branch: 'main',
    readmePath: 'docs/README.md',
  };
  assert.equal(
    resolveImageUrl('./images/screen shot.png', cfg),
    'https://raw.githubusercontent.com/tufaful/Shop-Management-Pro/main/docs/images/screen%20shot.png',
  );
  assert.equal(
    resolveImageUrl('../assets/banner.svg', cfg),
    'https://raw.githubusercontent.com/tufaful/Shop-Management-Pro/main/assets/banner.svg',
  );
  assert.equal(
    resolveImageUrl('https://github.com/tufaful/Shop-Management-Pro/blob/main/logo.png', cfg),
    'https://raw.githubusercontent.com/tufaful/Shop-Management-Pro/main/logo.png',
  );
  assert.equal(resolveImageUrl('javascript:alert(1)', cfg), '');
});

await test('Relative Markdown links resolve to GitHub blob/tree URLs and preserve anchors', () => {
  const cfg = {
    owner: 'tufaful',
    repository: 'Shop-Management-Pro',
    branch: 'main',
    readmePath: 'README.md',
  };
  const relFile = resolveLinkUrl('./CONTRIBUTING.md#guidelines', cfg);
  assert.equal(
    relFile.href,
    'https://github.com/tufaful/Shop-Management-Pro/blob/main/CONTRIBUTING.md#guidelines',
  );
  assert.equal(relFile.isExternal, true);

  const anchor = resolveLinkUrl('#getting-started', cfg);
  assert.equal(anchor.href, '#getting-started');
  assert.equal(anchor.isAnchor, true);
  assert.equal(anchor.isExternal, false);

  const dangerous = resolveLinkUrl('javascript:void(0)', cfg);
  assert.equal(dangerous.href, '');
});

// 3. UTF-8 Base64 Decoding
await test('UTF-8 Base64 decoder preserves emojis and multi-byte international text', () => {
  const original = '# Tufaful Docs 🚀 — বাংলা & 日本語 & café';
  const b64 = Buffer.from(original, 'utf8').toString('base64');
  // Insert GitHub-style line breaks into Base64 payload
  const wrapped = b64.match(/.{1,16}/g).join('\n');
  assert.equal(decodeBase64Utf8(wrapped), original);
});

// 4. Markdown Engine, Alerts, Emoji, Tables, Code, Mermaid
await test('Markdown engine renders headings, tables, alerts, code highlighting, emojis, and Mermaid', () => {
  const sample = [
    '# Project Guide :rocket:',
    '',
    '> [!WARNING]',
    '> Rotate credentials before deployment.',
    '',
    '## Quick Start',
    '',
    '- [x] Install dependencies',
    '- [ ] Configure `site.config.json`',
    '',
    '| Feature | Status |',
    '| --- | --- |',
    '| Search | Ready |',
    '',
    '```js',
    'const answer = 42;',
    '```',
    '',
    '```mermaid',
    'graph TD; A-->B;',
    '```',
    '',
    '![Diagram](./assets/arch.png)',
    '[License](./LICENSE)',
  ].join('\n');

  const cfg = { owner: 'tufaful', repository: 'demo', branch: 'main', readmePath: 'README.md' };
  const rendered = renderMarkdown(sample, cfg);

  assert.equal(rendered.headings.length, 2);
  assert.equal(rendered.headings[0].id, 'project-guide');
  assert.equal(rendered.headings[1].id, 'quick-start');
  assert.equal(rendered.hasMermaid, true);
  assert.match(rendered.html, /🚀/);
  assert.match(rendered.html, /class="md-alert md-alert--warning"/);
  assert.match(rendered.html, /class="md-table-wrap"/);
  assert.match(rendered.html, /data-code-copy="true"/);
  assert.match(rendered.html, /https:\/\/raw\.githubusercontent\.com\/tufaful\/demo\/main\/assets\/arch\.png/);
  assert.match(rendered.html, /https:\/\/github\.com\/tufaful\/demo\/blob\/main\/LICENSE/);
  assert.match(rendered.html, /rel="noopener noreferrer nofollow"/);
});

await test('Heading slugger deduplicates repeated headings deterministically', () => {
  const counts = new Map();
  assert.equal(createHeadingSlug('Setup', counts), 'setup');
  assert.equal(createHeadingSlug('Setup', counts), 'setup-1');
  assert.equal(createHeadingSlug('Setup', counts), 'setup-2');
  assert.equal(replaceEmojiShortcodes(':white_check_mark: Done'), '✅ Done');
});

await test('Markdown renderer neutralizes dangerous link and image schemes', () => {
  const malicious = [
    '[Click me](javascript:alert(1))',
    '![Bad](javascript:alert(2))',
  ].join('\n\n');
  const cfg = { owner: 'tufaful', repository: 'demo', branch: 'main', readmePath: 'README.md' };
  const rendered = renderMarkdown(malicious, cfg);
  assert.equal(rendered.html.includes('javascript:'), false);
});

await test('Markdown renderer strips promotional sign-off line from rendered output without altering earlier sub tags', () => {
  const sampleWithSig = [
    '# Profile',
    '<sub>Kotlin 2.0</sub>',
    '## Tech Stack',
    '<sub>IndexedDB & Firebase</sub>',
    '## Connect',
    '<sub>Built with clean code, passion &amp; curiosity — feel free to explore my repositories or drop a ⭐ if you find something useful!</sub>',
  ].join('\n\n');
  const cfg = { owner: 'tufaful', repository: 'tufaful', branch: 'main', readmePath: 'README.md' };
  const rendered = renderMarkdown(sampleWithSig, cfg);
  assert.equal(rendered.html.includes('Built with clean code'), false);
  assert.equal(rendered.html.includes('explore my repositories'), false);
  assert.equal(rendered.html.includes('Kotlin 2.0'), true);
  assert.equal(rendered.html.includes('IndexedDB'), true);
  assert.equal(rendered.headings.length, 3);
});

// 5. Cache Store & Offline Fallback
await test('Cache store tracks TTL freshness, touch updates, and offline fallback retention', () => {
  const store = createCacheStore(createMemoryStorage());
  const target = { owner: 'tufaful', repository: 'demo', branch: 'main', readmePath: 'README.md' };

  store.set(target, {
    content: '# Cached Docs',
    sha: 'abc1234',
    etag: '"etag-1"',
    fetchedAt: Date.now() - 1000,
  });

  const entry = store.get(target);
  assert.equal(entry.content, '# Cached Docs');
  assert.equal(store.isFresh(entry, 300000), true);
  assert.equal(store.isFresh(entry, 500), false);
  assert.equal(store.isUsableOffline(entry, 604800000), true);

  store.touch(target, { etag: '"etag-2"' });
  assert.equal(store.get(target).etag, '"etag-2"');
});

// 6. Navigation Tree & Search Engine
await test('Navigation tree groups H2 sections with H3 subsections cleanly', () => {
  const tree = buildNavigationTree([
    { id: 'title', text: 'Title', level: 1 },
    { id: 'install', text: 'Installation', level: 2 },
    { id: 'npm', text: 'Using npm', level: 3 },
    { id: 'usage', text: 'Usage', level: 2 },
  ]);
  assert.equal(tree.length, 3);
  assert.equal(tree[1].id, 'install');
  assert.equal(tree[1].children.length, 1);
  assert.equal(tree[1].children[0].id, 'npm');
});

await test('Navigation tree adapts cleanly to H3/H4-only profile READMEs', () => {
  const tree = buildNavigationTree([
    { id: 'about-me', text: 'About Me', level: 3 },
    { id: 'tech-stack', text: 'Tech Stack', level: 3 },
    { id: 'languages', text: 'Languages', level: 4 },
    { id: 'frameworks', text: 'Frameworks', level: 4 },
    { id: 'connect', text: 'Connect', level: 3 },
  ]);
  assert.equal(tree.length, 3);
  assert.equal(tree[0].id, 'about-me');
  assert.equal(tree[1].id, 'tech-stack');
  assert.equal(tree[1].children.length, 2);
  assert.equal(tree[1].children[0].id, 'languages');
  assert.equal(tree[1].children[1].id, 'frameworks');
});

await test('Search engine ranks heading matches above body matches and handles empty results', () => {
  const idx = [
    { headingId: 'intro', headingText: 'Overview', headingLevel: 1, bodyText: 'Welcome to deployment docs.' },
    { headingId: 'deploy', headingText: 'GitHub Pages Deployment', headingLevel: 2, bodyText: 'Deploy static dist output.' },
  ];
  const hits = searchIndex(idx, 'deployment');
  assert.equal(hits.length, 2);
  assert.equal(hits[0].headingId, 'deploy');

  const none = searchIndex(idx, 'nonexistentxyztoken');
  assert.equal(none.length, 0);
});

// 7. GitHub API Mocked Edge Cases (304, Rate Limit, Network Failure)
await test('GitHub API handles HTTP 304 Not Modified without re-downloading content', async () => {
  const mockFetch = async () => ({
    status: 304,
    ok: false,
    headers: new Headers({ etag: '"abc-etag"', 'x-ratelimit-limit': '60', 'x-ratelimit-remaining': '59' }),
  });
  const res = await fetchReadme({
    owner: 'tufaful',
    repository: 'demo',
    branch: 'main',
    readmePath: 'README.md',
    etag: '"abc-etag"',
    previousSha: 'sha123',
    fetchImpl: mockFetch,
  });
  assert.equal(res.status, 'not_modified');
  assert.equal(res.sha, 'sha123');
});

await test('GitHub API surfaces typed RATE_LIMITED error on HTTP 403 with zero remaining quota', async () => {
  const mockFetch = async () => ({
    status: 403,
    ok: false,
    headers: new Headers({
      'x-ratelimit-limit': '60',
      'x-ratelimit-remaining': '0',
      'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 120),
    }),
  });
  await assert.rejects(
    () => fetchReadme({ owner: 'tufaful', repository: 'demo', fetchImpl: mockFetch }),
    (err) => err instanceof GitHubApiError && err.code === 'RATE_LIMITED',
  );
});

await test('GitHub API surfaces typed NETWORK_ERROR when fetch throws offline error', async () => {
  const mockFetch = async () => {
    throw new TypeError('Failed to fetch');
  };
  await assert.rejects(
    () => fetchReadme({ owner: 'tufaful', repository: 'demo', fetchImpl: mockFetch }),
    (err) => err instanceof GitHubApiError && err.code === 'NETWORK_ERROR',
  );
});

await test('Repository sorter always pins tufaful first and lists newly published public repos next', () => {
  const sorted = sortRepositoriesWithPinnedFirst(
    [
      { name: 'Older-Repo', private: false, default_branch: 'main', updated_at: '2025-01-01T00:00:00Z' },
      { name: 'Secret-Repo', private: true, default_branch: 'main', updated_at: '2026-12-14T00:00:00Z' },
      { name: 'Brand-New-Repo', private: false, default_branch: 'main', updated_at: '2026-12-14T18:00:00Z' },
      { name: 'tufaful', private: false, default_branch: 'main', updated_at: '2024-06-01T00:00:00Z' },
      { name: 'tufaful', private: false, default_branch: 'main', updated_at: '2024-06-01T00:00:00Z' },
    ],
    'tufaful',
  );
  assert.deepEqual(
    sorted.map((r) => r.name),
    ['tufaful', 'Brand-New-Repo', 'Older-Repo'],
  );
});

await test('Cache store persists and retrieves cached public repository list', () => {
  const store = createCacheStore(createMemoryStorage());
  const sample = [
    { name: 'tufaful', defaultBranch: 'main' },
    { name: 'AttendGate', defaultBranch: 'main' },
  ];
  assert.equal(store.setRepoList('tufaful', sample), true);
  assert.deepEqual(store.getRepoList('tufaful'), sample);
});

// 8. Live GitHub REST API Integration Tests (skipped when --offline is passed)
if (!offlineOnly) {
  await test('Live GitHub API lists all public tufaful repositories with tufaful pinned first', async () => {
    const repos = await fetchUserRepositories('tufaful');
    assert.ok(repos.length >= 2, 'Expected multiple public repositories for tufaful');
    assert.equal(repos[0].name.toLowerCase(), 'tufaful', 'Expected tufaful repository pinned first');
  });

  await test('Live GitHub API retrieves and renders tufaful/tufaful profile README.md', async () => {
    const res = await fetchReadme({
      owner: 'tufaful',
      repository: 'tufaful',
      branch: 'main',
      readmePath: 'README.md',
    });
    assert.equal(res.status, 'updated');
    assert.ok(res.content.length > 500, 'Expected real README content');
    assert.ok(res.sha && res.sha.length >= 7, 'Expected commit/blob SHA');

    const rendered = renderMarkdown(res.content, {
      owner: 'tufaful',
      repository: 'tufaful',
      branch: 'main',
      readmePath: 'README.md',
    });
    assert.ok(rendered.headings.length > 0, 'Expected parsed headings from live README');
    assert.ok(rendered.html.length > 500, 'Expected rendered HTML from live README');
  });

  await test('Live GitHub API detects non-existent repository as REPO_NOT_FOUND', async () => {
    await assert.rejects(
      () => fetchReadme({
        owner: 'tufaful',
        repository: 'non-existent-repo-verification-check-998877',
        branch: 'main',
        readmePath: 'README.md',
      }),
      (err) => err instanceof GitHubApiError && err.code === 'REPO_NOT_FOUND',
    );
  });

  await test('Live GitHub API detects missing README file as README_NOT_FOUND', async () => {
    await assert.rejects(
      () => fetchReadme({
        owner: 'tufaful',
        repository: 'tufaful',
        branch: 'main',
        readmePath: 'MISSING_DOCUMENTATION_FILE.md',
      }),
      (err) => err instanceof GitHubApiError && err.code === 'README_NOT_FOUND',
    );
  });
}

const failed = results.filter((r) => !r.passed);
console.log(`\nSummary: ${results.length - failed.length}/${results.length} tests passed.\n`);

if (failed.length > 0) {
  process.exit(1);
}
