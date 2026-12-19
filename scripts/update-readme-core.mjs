export const MARKERS = {
  PROJECTS: 'AUTO-PROJECTS',
  ACTIVITY: 'AUTO-ACTIVITY',
  UPDATED: 'AUTO-UPDATED',
};

const LANGUAGE_COLORS = {
  Kotlin: '7F52FF',
  TypeScript: '3178C6',
  JavaScript: 'CA8A04',
  HTML: 'E34F26',
  CSS: '264DE4',
  Python: '3776AB',
  Dart: '0175C2',
  Java: 'ED8B00',
  PHP: '777BB4',
  C: 'A8B9CC',
  'C++': '00599C',
};

// Curated presentation overrides for flagship projects.
// New eligible GitHub repositories automatically render using live API data.
export const CURATED_PROJECTS = {
  'Shop-Management-Pro': {
    emoji: '🏪',
    displayName: 'Shop Management Pro',
    subtitle: 'Flagship ERP, POS & Android APK',
    summary:
      'Enterprise offline-first POS, inventory, invoicing, and retail ERP suite with **35+ business modules**, a **12-sub-tab Enterprise Reports Hub**, and a **pre-built Android APK**.',
    highlights:
      'Courier/COD tracking, Fixed Assets, Warranty Center, camera & USB/Bluetooth barcode/QR billing, split payments (Cash, Bank, MFS), thermal receipt printing (58mm/80mm), bilingual EN/BN UI, and hybrid IndexedDB + PostgreSQL/Supabase sync.',
    extraBadges: [
      {
        href: 'https://shopmanagementpro.netlify.app/',
        src: 'https://img.shields.io/badge/NETLIFY_DEMO-00C7B7?style=flat-square&logo=netlify&logoColor=white',
        alt: 'Netlify Demo',
      },
      {
        href: 'https://tufaful.github.io/Shop-Management-Pro/',
        src: 'https://img.shields.io/badge/GITHUB_PAGES-6366F1?style=flat-square&logo=googlechrome&logoColor=white',
        alt: 'GitHub Pages Demo',
      },
      {
        href: 'https://github.com/tufaful/Shop-Management-Pro/blob/main/Shop_Management_Pro_v1.0.0.APK',
        src: 'https://img.shields.io/badge/ANDROID_APK-v1.0.0-10B981?style=flat-square&logo=android&logoColor=white',
        alt: 'Download Android APK',
      },
    ],
  },
  AttendGate: {
    emoji: '🪪',
    displayName: 'AttendGate',
    subtitle: 'Offline Biometric Attendance Terminal',
    summary:
      '100% offline biometric face recognition and multi-modal attendance kiosk for **Android 7.0+ (API 24+)** built with Kotlin 2.4, FaceNet 512 (TFLite), CameraX, Room DB, and Material 3.',
    highlights:
      'Rich terminal result overlays & animations, anti-spoofing liveness checks, USB OTG fingerprint & rotating HMAC-SHA256 QR fallbacks, bilingual EN/BN voice feedback, 4-role RBAC, ERP/ZKTeco exports, and automated CI lint & APK verification.',
  },
  PayrollMS: {
    emoji: '🏢',
    displayName: 'PayrollMS',
    subtitle: 'Corporate HR & Payroll Suite (ZKTeco Ready)',
    summary:
      'Full-stack corporate HR, attendance, and payroll platform built with React 19, TypeScript 7.0, Vite 8.3, Tailwind CSS 4.3, Express, Node.js 22.5+ (`node:sqlite`), and Docker.',
    highlights:
      'Built-in **ZKTeco `attlog` biometric parser**, shift rosters, overtime & bonus calculators, 14-view HR analytics, multi-sheet Excel exports (ExcelJS & SheetJS), and granular RBAC.',
  },
  'Tally-Khata-Pro': {
    emoji: '📒',
    displayName: 'Tally Khata Pro',
    subtitle: 'Native Android Due Manager',
    summary:
      'Offline-first digital ledger and customer credit manager for **Android 7.0+** crafted in Kotlin 2.0+, Jetpack Compose, Room DB, DataStore, and Material Design 3.',
    highlights:
      'Built for daily shopkeepers with PIN lock protection, lifecycle-aware state handling, ProGuard/R8 release shrinking, MIT license, and automated GitHub Actions APK releases.',
  },
  'tufaful.github.io': {
    emoji: '🌐',
    displayName: 'tufaful.github.io',
    subtitle: 'Dynamic GitHub Developer Portfolio',
    summary:
      'Auto-detecting, zero-backend **Dynamic GitHub Developer Portfolio** built with React 19, TypeScript, Vite, and Tailwind CSS v4 — synced live with GitHub Pages deployment.',
    highlights:
      'Automatically resolves `<username>.github.io` for forks, Bento project grid with multi-language filtering, live README viewer, repo inspector modal (releases, APKs & commits), and offline fallback.',
    showForksBadge: true,
    extraBadges: [
      {
        href: 'https://tufaful.github.io/',
        src: 'https://img.shields.io/badge/LIVE_PORTAL-tufaful.github.io-10B981?style=flat-square&logo=googlechrome&logoColor=white',
        alt: 'Live Portal',
      },
      {
        href: 'https://github.com/tufaful/tufaful.github.io/actions/workflows/deploy.yml',
        src: 'https://img.shields.io/github/actions/workflow/status/tufaful/tufaful.github.io/deploy.yml?style=flat-square&label=DEPLOY',
        alt: 'Deployment Status',
      },
    ],
  },
};

const SCRATCH_NAME_PATTERNS = [
  /^test[-_\d]*$/i,
  /^tmp[-_]/i,
  /^temp[-_]/i,
  /^sandbox/i,
  /^playground/i,
  /^demo[-_]test/i,
];

export function sanitizeText(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .trim();
}

export function safeHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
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

export function getLanguageColor(language) {
  return LANGUAGE_COLORS[language] || '475569';
}

function getCuratedProject(repoName, owner = 'tufaful') {
  if (String(owner || '').toLowerCase() !== 'tufaful') return null;
  return CURATED_PROJECTS[repoName] || null;
}

export function pickEmoji(repo, owner = 'tufaful') {
  const curated = getCuratedProject(repo.name, owner);
  if (curated?.emoji) return curated.emoji;
  const haystack = `${repo.name} ${repo.description || ''}`.toLowerCase();
  if (/rent|lease|property|ledger|accounting/.test(haystack)) return '🏠';
  if (/shop|pos|erp|retail|store/.test(haystack)) return '🏪';
  if (/attend|biometric|face|kiosk/.test(haystack)) return '🪪';
  if (/payroll|hr|salary|employee/.test(haystack)) return '🏢';
  if (/khata|due|bookkeep|finance/.test(haystack)) return '📒';
  if (repo.language === 'Kotlin' || /android/.test(haystack)) return '📱';
  if (/doc|portfolio|github\.io/.test(haystack)) return '🌐';
  return '📦';
}

export function isEligibleRepo(repo, owner = 'tufaful') {
  if (!repo || typeof repo.name !== 'string') return false;
  if (repo.fork || repo.archived || repo.disabled) return false;
  if (repo.name.toLowerCase() === owner.toLowerCase()) return false;
  if (SCRATCH_NAME_PATTERNS.some((pattern) => pattern.test(repo.name))) return false;
  return true;
}

export function sortRepos(repos) {
  return [...repos].sort((a, b) => {
    const starDiff = (b.stargazers_count || 0) - (a.stargazers_count || 0);
    if (starDiff !== 0) return starDiff;
    const pushedA = a.pushed_at || '';
    const pushedB = b.pushed_at || '';
    if (pushedB !== pushedA) return pushedB.localeCompare(pushedA);
    return a.name.localeCompare(b.name);
  });
}

function escapeAttr(value) {
  return sanitizeText(value).replace(/"/g, '&quot;');
}

export function formatProjectCard(repo, releaseTag, owner = 'tufaful') {
  const safeOwner = encodeURIComponent(owner);
  const safeRepo = encodeURIComponent(repo.name);
  const repoUrl = safeHttpUrl(repo.html_url) || `https://github.com/${safeOwner}/${safeRepo}`;
  const curated = getCuratedProject(repo.name, owner);
  const emoji = pickEmoji(repo, owner);
  const titleName = curated?.displayName || sanitizeText(repo.name.replace(/[-_]+/g, ' '));
  const headingText = curated?.subtitle
    ? `${titleName} — ${curated.subtitle}`
    : titleName;
  const safeHeading = headingText.replace(/\[/g, '\\[').replace(/\]/g, '\\]');

  const badges = [];
  badges.push(
    `  <a href="${repoUrl}/stargazers"><img src="https://img.shields.io/github/stars/${safeOwner}/${safeRepo}?style=flat-square&logo=github&color=6366F1" alt="${escapeAttr(titleName)} Stars" /></a>`
  );

  if (curated?.showForksBadge || (repo.forks_count || 0) > 0) {
    badges.push(
      `  <a href="${repoUrl}/network/members"><img src="https://img.shields.io/github/forks/${safeOwner}/${safeRepo}?style=flat-square&color=475569" alt="${escapeAttr(titleName)} Forks" /></a>`
    );
  }

  if (repo.language) {
    const langColor = getLanguageColor(repo.language);
    badges.push(
      `  <a href="${repoUrl}"><img src="https://img.shields.io/github/languages/top/${safeOwner}/${safeRepo}?style=flat-square&color=${langColor}" alt="${escapeAttr(titleName)} Top Language" /></a>`
    );
  }

  if (curated?.extraBadges?.length) {
    for (const badge of curated.extraBadges) {
      badges.push(
        `  <a href="${badge.href}"><img src="${badge.src}" alt="${escapeAttr(badge.alt)}" /></a>`
      );
    }
  } else {
    const homepage = safeHttpUrl(repo.homepage);
    if (homepage) {
      badges.push(
        `  <a href="${homepage}"><img src="https://img.shields.io/badge/LIVE_DEMO-10B981?style=flat-square&logo=googlechrome&logoColor=white" alt="${escapeAttr(titleName)} Live Demo" /></a>`
      );
    }
  }

  if (releaseTag) {
    badges.push(
      `  <a href="${repoUrl}/releases"><img src="https://img.shields.io/github/v/release/${safeOwner}/${safeRepo}?style=flat-square&color=10B981&label=RELEASE" alt="${escapeAttr(titleName)} Release" /></a>`
    );
  }

  badges.push(
    `  <a href="${repoUrl}"><img src="https://img.shields.io/badge/SOURCE_CODE-1E293B?style=flat-square&logo=github&logoColor=white" alt="Source Code" /></a>`
  );

  const lines = [
    `### ${emoji} [${safeHeading}](${repoUrl})`,
    '',
    '<p>',
    ...badges,
    '</p>',
    '',
    curated?.summary || sanitizeText(repo.description) || 'No description provided on GitHub yet.',
  ];

  if (curated?.highlights) {
    lines.push(`- **Highlights:** ${curated.highlights}`);
  } else if (repo.pushed_at) {
    const dateStr = repo.pushed_at.slice(0, 10);
    const metaParts = [];
    if (repo.language) metaParts.push(`Built with **${sanitizeText(repo.language)}**`);
    if (releaseTag) metaParts.push(`Latest release **${sanitizeText(releaseTag)}**`);
    metaParts.push(`Last updated **${dateStr}**`);
    lines.push(`- **Details:** ${metaParts.join(' · ')}`);
  }

  return lines.join('\n');
}

export function formatProjectsSection(repos, releasesByRepo = {}, owner = 'tufaful') {
  const sorted = sortRepos(repos.filter((repo) => isEligibleRepo(repo, owner)));
  if (sorted.length === 0) return '';
  return sorted
    .map((repo) => formatProjectCard(repo, releasesByRepo[repo.name] || null, owner))
    .join('\n\n');
}

export function formatActivitySection(events, allowedRepoNames, owner = 'tufaful', limit = 5) {
  if (!Array.isArray(events)) return '';
  const allowed =
    allowedRepoNames instanceof Set ? allowedRepoNames : new Set(allowedRepoNames || []);
  const seen = new Set();
  const entries = [];

  const sortedEvents = [...events].sort((a, b) =>
    String(b?.created_at || '').localeCompare(String(a?.created_at || ''))
  );

  const lowerOwnerPrefix = `${String(owner || '').toLowerCase()}/`;

  for (const event of sortedEvents) {
    if (entries.length >= limit) break;
    const fullName = event?.repo?.name;
    if (typeof fullName !== 'string' || !fullName.toLowerCase().startsWith(lowerOwnerPrefix)) continue;
    const repoName = fullName.slice(lowerOwnerPrefix.length);
    if (allowed.size > 0 && !allowed.has(repoName)) continue;

    const date = typeof event.created_at === 'string' ? event.created_at.slice(0, 10) : '';
    if (!date) continue;

    const repoUrl = `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`;
    const dedupeKey = `${event.type}:${repoName}:${date}`;
    if (seen.has(dedupeKey)) continue;

    let line = null;
    if (event.type === 'ReleaseEvent' && event.payload?.action === 'published') {
      const tag = sanitizeText(event.payload?.release?.tag_name || 'new release');
      line = `- \`${date}\` · 🚀 Published release **${tag}** in [${sanitizeText(repoName)}](${repoUrl}/releases)`;
    } else if (event.type === 'CreateEvent' && event.payload?.ref_type === 'repository') {
      line = `- \`${date}\` · ✨ Created repository [${sanitizeText(repoName)}](${repoUrl})`;
    } else if (event.type === 'PushEvent') {
      line = `- \`${date}\` · 🔄 Pushed updates to [${sanitizeText(repoName)}](${repoUrl})`;
    }

    if (line) {
      seen.add(dedupeKey);
      entries.push(line);
    }
  }

  return entries.join('\n');
}

export function formatLastUpdatedLine(isoDate) {
  const dateStr =
    typeof isoDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(isoDate)
      ? isoDate.slice(0, 10)
      : new Date().toISOString().slice(0, 10);
  return `<p align="center"><sub>Last auto-updated: <strong>${dateStr}</strong> via GitHub Actions</sub></p>`;
}

export function replaceMarkerBlock(content, markerName, newBody) {
  const startTag = `<!-- ${markerName}:START -->`;
  const endTag = `<!-- ${markerName}:END -->`;
  const startIdx = content.indexOf(startTag);
  const endIdx = content.indexOf(endTag);

  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new Error(`Missing or invalid markers for "${markerName}"`);
  }

  const before = content.slice(0, startIdx + startTag.length);
  const after = content.slice(endIdx);
  return `${before}\n\n${newBody.trim()}\n\n${after}`;
}

export function stripUpdatedTimestamp(content) {
  const startTag = `<!-- ${MARKERS.UPDATED}:START -->`;
  const endTag = `<!-- ${MARKERS.UPDATED}:END -->`;
  const startIdx = content.indexOf(startTag);
  const endIdx = content.indexOf(endTag);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) return content;
  return `${content.slice(0, startIdx + startTag.length)}${content.slice(endIdx)}`;
}
