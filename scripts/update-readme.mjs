import fs from 'node:fs/promises';
import path from 'node:path';
import {
  MARKERS,
  isEligibleRepo,
  formatProjectsSection,
  formatActivitySection,
  formatLastUpdatedLine,
  replaceMarkerBlock,
  stripUpdatedTimestamp,
} from './update-readme-core.mjs';

const owner = process.env.GITHUB_OWNER || process.env.GITHUB_REPOSITORY_OWNER || 'tufaful';
const readmePath = path.resolve(process.env.README_PATH || 'README.md');
const token = process.env.GITHUB_TOKEN || '';
const forceTimestamp = process.argv.includes('--force-timestamp');

function buildHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': `${owner}-dynamic-readme-updater`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchJson(url, { allowNotFound = false } = {}) {
  const response = await fetch(url, {
    headers: buildHeaders(),
    signal: AbortSignal.timeout(15000),
  });
  if (allowNotFound && response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`GitHub API request failed (${response.status}): ${url}`);
  }
  return response.json();
}

async function main() {
  const currentReadme = await fs.readFile(readmePath, 'utf8');

  const [repos, events] = await Promise.all([
    fetchJson(`https://api.github.com/users/${encodeURIComponent(owner)}/repos?per_page=100&sort=pushed`),
    fetchJson(`https://api.github.com/users/${encodeURIComponent(owner)}/events/public?per_page=30`),
  ]);

  if (!Array.isArray(repos)) {
    throw new Error('Unexpected repos payload from GitHub API');
  }

  const eligibleRepos = repos.filter((repo) => isEligibleRepo(repo, owner));
  if (eligibleRepos.length === 0) {
    throw new Error('No eligible repositories found; aborting README update to prevent wiping content.');
  }

  const releasesByRepo = {};
  await Promise.all(
    eligibleRepos.map(async (repo) => {
      try {
        const release = await fetchJson(
          `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo.name)}/releases/latest`,
          { allowNotFound: true }
        );
        if (release?.tag_name) {
          releasesByRepo[repo.name] = release.tag_name;
        }
      } catch (err) {
        console.warn(`Skipping release lookup for ${repo.name}: ${err.message}`);
      }
    })
  );

  const projectsBody = formatProjectsSection(eligibleRepos, releasesByRepo, owner);
  if (!projectsBody) {
    throw new Error('Generated projects section is empty; aborting README update.');
  }

  const allowedNames = new Set(eligibleRepos.map((repo) => repo.name));
  const activityBody = formatActivitySection(events, allowedNames, owner, 5);

  let nextReadme = replaceMarkerBlock(currentReadme, MARKERS.PROJECTS, projectsBody);
  if (activityBody) {
    nextReadme = replaceMarkerBlock(nextReadme, MARKERS.ACTIVITY, activityBody);
  }

  const hasContentChange =
    stripUpdatedTimestamp(nextReadme) !== stripUpdatedTimestamp(currentReadme);

  if (!hasContentChange && !forceTimestamp) {
    console.log('No project or activity changes detected; README.md left unchanged.');
    return;
  }

  nextReadme = replaceMarkerBlock(
    nextReadme,
    MARKERS.UPDATED,
    formatLastUpdatedLine(new Date().toISOString())
  );

  await fs.writeFile(readmePath, nextReadme, 'utf8');
  console.log(
    `Updated ${path.basename(readmePath)} with ${eligibleRepos.length} repositories and ${activityBody ? activityBody.split('\n').length : 0} activity items.`
  );
}

main().catch((error) => {
  console.error(`Dynamic README update failed: ${error.message}`);
  process.exitCode = 1;
});
