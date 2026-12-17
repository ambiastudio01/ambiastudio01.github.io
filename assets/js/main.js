/**
 * Tufaful Documentation — Application entry point and dynamic update orchestrator.
 * Pure Vanilla ES Modules (zero frontend frameworks, zero backend dependencies).
 */

import { createCacheStore } from './cache.js';
import {
  clearSourceOverride,
  loadSiteConfig,
  readUrlSourceParams,
} from './config.js';
import {
  fetchReadme,
  fetchRepositoryInfo,
  GitHubApiError,
} from './github-api.js';
import {
  renderMarkdown,
  renderMermaidDiagrams,
} from './markdown-engine.js';
import { createNavigationController } from './navigation.js';
import { buildSearchIndex, createSearchController } from './search.js';
import { createThemeController } from './theme.js';
import {
  createNoticeController,
  createSourceDialogController,
  enhanceRenderedArticle,
  formatRelativeTime,
  formatTimestamp,
  renderErrorState,
} from './ui.js';
import {
  buildGitHubEditUrl,
  buildGitHubFileUrl,
  buildGitHubRepoUrl,
} from './url-utils.js';

async function bootstrap() {
  const dom = {
    brandTitle: document.getElementById('brand-title'),
    brandLink: document.querySelector('.brand-link'),
    headerHomeBtn: document.getElementById('header-home-btn'),
    headerRepoLink: document.getElementById('header-repo-link'),
    headerRepoLabel: document.getElementById('header-repo-label'),
    mobileMenuBtn: document.getElementById('mobile-menu-btn'),
    searchOpenBtn: document.getElementById('search-open-btn'),
    searchMobileBtn: document.getElementById('search-mobile-btn'),
    refreshBtn: document.getElementById('refresh-btn'),
    mobileRefreshBtn: document.getElementById('mobile-refresh-btn'),
    mobileGithubLink: document.getElementById('mobile-github-link'),
    sourceBtn: document.getElementById('source-config-btn'),
    sidebarSourceBtn: document.getElementById('sidebar-source-btn'),
    mobileThemeBtn: document.getElementById('mobile-theme-btn'),
    themeButtons: Array.from(document.querySelectorAll('[data-theme-value]')),
    readingProgressBar: document.getElementById('reading-progress-bar'),
    backToTopBtn: document.getElementById('back-to-top-btn'),

    sidebarEl: document.getElementById('sidebar'),
    sidebarBackdropEl: document.getElementById('sidebar-backdrop'),
    sidebarCloseBtn: document.getElementById('sidebar-close-btn'),
    sidebarRepoName: document.getElementById('sidebar-repo-name'),
    sidebarRepoMeta: document.getElementById('sidebar-repo-meta'),
    sidebarNavEl: document.getElementById('sidebar-nav'),

    noticeEl: document.getElementById('doc-notice'),
    skeletonEl: document.getElementById('doc-skeleton'),
    errorEl: document.getElementById('doc-error'),
    docHeaderEl: document.getElementById('doc-meta-header'),
    docBreadcrumbRepo: document.getElementById('doc-breadcrumb-repo'),
    docBreadcrumbFile: document.getElementById('doc-breadcrumb-file'),
    docReadMeta: document.getElementById('doc-read-meta'),
    mobileTocEl: document.getElementById('mobile-toc'),
    mobileTocNavEl: document.getElementById('mobile-toc-nav'),
    mobileTocCurrentEl: document.getElementById('mobile-toc-current'),
    articleEl: document.getElementById('doc-article'),
    paginationEl: document.getElementById('doc-pagination'),

    tocNavEl: document.getElementById('toc-nav'),
    tocEmptyEl: document.getElementById('toc-empty'),
    tocUpdatedEl: document.getElementById('toc-updated'),
    tocReadTimeEl: document.getElementById('toc-read-time'),
    tocEditLink: document.getElementById('toc-edit-link'),

    footerAuthorLink: document.getElementById('footer-author-link'),
    footerRepoLink: document.getElementById('footer-repo-link'),
    footerSourceLink: document.getElementById('footer-source-link'),
    footerUpdatedEl: document.getElementById('footer-updated'),

    searchDialogEl: document.getElementById('search-dialog'),
    searchBackdropEl: document.getElementById('search-backdrop'),
    searchInputEl: document.getElementById('search-input'),
    searchResultsEl: document.getElementById('search-results'),
    searchStatusEl: document.getElementById('search-status'),
    searchCloseBtn: document.getElementById('search-close-btn'),

    sourceDialogEl: document.getElementById('source-dialog'),
    sourceBackdropEl: document.getElementById('source-backdrop'),
    sourceErrorEl: document.getElementById('source-error'),
    sourceRepoListEl: document.getElementById('source-repo-list'),
    sourceCloseBtn: document.getElementById('source-close-btn'),
  };

  const cache = createCacheStore();
  const notice = createNoticeController(dom.noticeEl);
  const { config, baseConfig, validation } = await loadSiteConfig();

  const state = {
    config,
    baseConfig,
    github: { ...config.github },
    markdown: '',
    sha: null,
    etag: null,
    lastUpdatedAt: null,
    hasRenderedContent: false,
    hasMermaid: false,
    wordCount: 0,
    rateLimit: null,
    repoInfo: null,
    isFetching: false,
    refreshTimerId: null,
    relativeClockId: null,
  };

  // Apply site branding
  if (dom.brandTitle) {
    dom.brandTitle.textContent = config.siteTitle;
  }

  // Platform-aware search shortcut badge (⌘K on macOS, Ctrl K elsewhere)
  const shortcutEl = dom.searchOpenBtn?.querySelector('.search-shortcut');
  if (shortcutEl && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)) {
    shortcutEl.textContent = '⌘K';
  }

  // Initialize theme system
  const theme = createThemeController({
    defaultTheme: config.defaultTheme,
    buttons: dom.themeButtons,
    cycleButton: dom.mobileThemeBtn,
    onResolvedThemeChange: (resolvedTheme) => {
      if (state.hasMermaid && state.hasRenderedContent) {
        const rendered = renderMarkdown(state.markdown, state.github);
        applyRenderedDocument(rendered, { preserveScroll: true });
        renderMermaidDiagrams(dom.articleEl, resolvedTheme);
      }
    },
  });

  // Initialize navigation controller
  const navigation = createNavigationController({
    sidebarNavEl: dom.sidebarNavEl,
    tocNavEl: dom.tocNavEl,
    tocEmptyEl: dom.tocEmptyEl,
    mobileTocEl: dom.mobileTocEl,
    mobileTocNavEl: dom.mobileTocNavEl,
    mobileTocCurrentEl: dom.mobileTocCurrentEl,
    paginationEl: dom.paginationEl,
    mobileMenuBtn: dom.mobileMenuBtn,
    sidebarEl: dom.sidebarEl,
    sidebarBackdropEl: dom.sidebarBackdropEl,
    sidebarCloseBtn: dom.sidebarCloseBtn,
  });

  // Initialize search controller
  const search = createSearchController({
    dialogEl: dom.searchDialogEl,
    backdropEl: dom.searchBackdropEl,
    inputEl: dom.searchInputEl,
    resultsEl: dom.searchResultsEl,
    statusEl: dom.searchStatusEl,
    openButtons: [dom.searchOpenBtn, dom.searchMobileBtn],
    closeButton: dom.searchCloseBtn,
    onNavigate: (headingId) => {
      navigation.scrollToHeading(headingId, { updateHash: true, highlight: true });
    },
  });

  // Initialize streamlined GitHub README Source repository picker
  const sourceDialog = createSourceDialogController({
    dialogEl: dom.sourceDialogEl,
    backdropEl: dom.sourceBackdropEl,
    errorEl: dom.sourceErrorEl,
    repoListEl: dom.sourceRepoListEl,
    openButtons: [dom.sourceBtn, dom.sidebarSourceBtn],
    closeButton: dom.sourceCloseBtn,
    getCurrentState: () => ({
      owner: state.baseConfig.github.owner,
      repository: state.github.repository,
    }),
    getCachedRepos: (owner) => cache.getRepoList(owner),
    setCachedRepos: (owner, repos) => cache.setRepoList(owner, repos),
    onSelectRepository: (repo) => {
      switchSource(
        {
          owner: state.baseConfig.github.owner,
          repository: repo.name,
          branch: repo.defaultBranch || 'main',
          readmePath: 'README.md',
        },
        { updateUrl: true },
      );
    },
  });

  function navigateToHome() {
    clearSourceOverride();
    try {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.search = '';
      cleanUrl.hash = '';
      window.history.pushState({ github: state.baseConfig.github }, '', cleanUrl.toString());
    } catch {
      // Ignore history API restrictions
    }
    switchSource(state.baseConfig.github, { updateUrl: false });
  }

  function updateSourceLinksAndMeta() {
    const repoUrl = buildGitHubRepoUrl(state.github);
    const fileUrl = buildGitHubFileUrl(state.github);
    const editUrl = buildGitHubEditUrl(state.github);

    const isProfileHome =
      state.github.owner.toLowerCase() === state.baseConfig.github.owner.toLowerCase() &&
      state.github.repository.toLowerCase() === state.baseConfig.github.repository.toLowerCase() &&
      (state.github.readmePath || 'README.md').toLowerCase() ===
        (state.baseConfig.github.readmePath || 'README.md').toLowerCase();

    if (dom.headerHomeBtn) {
      dom.headerHomeBtn.hidden = isProfileHome;
    }

    if (dom.headerRepoLink) {
      dom.headerRepoLink.href = repoUrl;
      dom.headerRepoLink.setAttribute('aria-label', `Open ${state.github.owner}/${state.github.repository} on GitHub`);
    }
    if (dom.headerRepoLabel) {
      dom.headerRepoLabel.textContent = state.github.repository;
    }
    if (dom.mobileGithubLink) {
      dom.mobileGithubLink.href = repoUrl;
    }
    if (dom.sidebarRepoName) {
      dom.sidebarRepoName.textContent = state.github.repository;
    }
    if (dom.sidebarRepoMeta) {
      dom.sidebarRepoMeta.textContent = `${state.github.owner} · ${state.github.branch}`;
    }
    if (dom.docBreadcrumbRepo) {
      dom.docBreadcrumbRepo.textContent = `${state.github.owner} / ${state.github.repository}`;
      dom.docBreadcrumbRepo.href = repoUrl;
    }
    if (dom.docBreadcrumbFile) {
      dom.docBreadcrumbFile.textContent = `${state.github.branch} / ${state.github.readmePath}`;
      dom.docBreadcrumbFile.href = fileUrl;
    }
    if (dom.tocEditLink) {
      dom.tocEditLink.href = editUrl;
    }
    if (dom.footerRepoLink) {
      dom.footerRepoLink.href = repoUrl;
      dom.footerRepoLink.textContent = `${state.github.owner}/${state.github.repository}`;
    }
    if (dom.footerSourceLink) {
      dom.footerSourceLink.href = fileUrl;
      dom.footerSourceLink.textContent = `${state.github.readmePath} (${state.github.branch})`;
    }

    document.title = `${state.github.repository} — ${state.config.siteTitle}`;
  }

  function updateTimestamps() {
    const fullText = formatTimestamp(state.lastUpdatedAt);
    const relativeText = formatRelativeTime(state.lastUpdatedAt);

    if (dom.footerUpdatedEl) {
      dom.footerUpdatedEl.textContent = state.lastUpdatedAt
        ? `Last updated ${fullText}`
        : 'Waiting for first sync';
    }
    if (dom.tocUpdatedEl) {
      dom.tocUpdatedEl.textContent = state.lastUpdatedAt ? relativeText : 'Not synced';
      if (state.lastUpdatedAt) {
        dom.tocUpdatedEl.title = fullText;
      }
    }
  }

  function setFetchingState(active) {
    state.isFetching = active;
    [dom.refreshBtn, dom.mobileRefreshBtn].forEach((btn) => {
      if (!btn) {
        return;
      }
      btn.classList.toggle('is-loading', active);
      btn.disabled = active;
      btn.setAttribute('aria-busy', active ? 'true' : 'false');
    });
  }

  function applyRenderedDocument(rendered, { preserveScroll = false } = {}) {
    const previousScrollY = preserveScroll ? window.scrollY : 0;

    dom.skeletonEl.hidden = true;
    dom.errorEl.hidden = true;
    if (dom.docHeaderEl) {
      dom.docHeaderEl.hidden = false;
    }
    dom.articleEl.hidden = false;

    // Sanitized HTML produced by renderMarkdown (DOMPurify strict profile)
    dom.articleEl.innerHTML = rendered.html;
    state.hasRenderedContent = true;
    state.hasMermaid = rendered.hasMermaid;
    state.wordCount = rendered.wordCount;

    const readMinutes = Math.max(1, Math.round(rendered.wordCount / 220));
    const sectionCount = rendered.headings.length;

    if (dom.docReadMeta) {
      dom.docReadMeta.textContent = `${readMinutes} min read · ${sectionCount} ${sectionCount === 1 ? 'section' : 'sections'}`;
    }
    if (dom.tocReadTimeEl) {
      dom.tocReadTimeEl.textContent = `${readMinutes} min read`;
    }

    enhanceRenderedArticle(dom.articleEl, (headingId) => {
      navigation.scrollToHeading(headingId, { updateHash: true, highlight: true });
    });

    navigation.update(rendered.headings, dom.articleEl);
    search.setIndex(buildSearchIndex(dom.articleEl));

    if (rendered.hasMermaid && state.config.features.enableMermaid) {
      renderMermaidDiagrams(dom.articleEl, theme.getResolved());
    }

    if (preserveScroll) {
      window.scrollTo({ top: previousScrollY, behavior: 'auto' });
    } else if (window.location.hash && window.location.hash.length > 1) {
      let targetId = window.location.hash.slice(1);
      try {
        targetId = decodeURIComponent(targetId);
      } catch {
        // Keep raw fragment if percent-encoding is malformed
      }
      window.requestAnimationFrame(() => {
        navigation.scrollToHeading(targetId, { updateHash: false, highlight: false });
      });
    }
  }

  async function loadDocumentation({ forceRefresh = false, background = false } = {}) {
    if (state.isFetching) {
      return;
    }

    updateSourceLinksAndMeta();

    // 1. Hydrate immediately from browser cache if available and not yet rendered
    const cached = cache.get(state.github);
    if (!state.hasRenderedContent && cached && cache.isUsableOffline(cached, state.config.cache.maxOfflineAgeMs)) {
      state.markdown = cached.content;
      state.sha = cached.sha || null;
      state.etag = cached.etag || null;
      state.lastUpdatedAt = cached.fetchedAt || null;
      state.repoInfo = cached.repoInfo || null;

      const rendered = renderMarkdown(cached.content, state.github);
      applyRenderedDocument(rendered);
      updateTimestamps();

      // If cache is still fresh and caller did not explicitly force refresh, skip network request
      if (!forceRefresh && cache.isFresh(cached, state.config.cache.ttlMs)) {
        notice.hide();
        return;
      }
    }

    // Show loading skeleton only if there is no working rendered content on screen
    if (!state.hasRenderedContent) {
      dom.skeletonEl.hidden = false;
      dom.errorEl.hidden = true;
      dom.articleEl.hidden = true;
      if (dom.docHeaderEl) {
        dom.docHeaderEl.hidden = true;
      }
    }

    // Offline guard: serve cached version with gentle notice
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (state.hasRenderedContent) {
        notice.show({
          tone: 'warning',
          title: 'Offline mode',
          message: `Showing cached documentation from ${formatTimestamp(state.lastUpdatedAt)}. Updates resume automatically when reconnected.`,
          dismissible: true,
        });
      } else {
        dom.skeletonEl.hidden = true;
        renderErrorState(dom.errorEl, {
          title: 'You appear to be offline',
          message: 'No cached copy of this README is stored locally yet. Reconnect to the internet and try again.',
          onRetry: () => loadDocumentation({ forceRefresh: true }),
          onOpenConfig: () => sourceDialog.open(),
        });
      }
      return;
    }

    setFetchingState(true);

    try {
      const result = await fetchReadme({
        owner: state.github.owner,
        repository: state.github.repository,
        branch: state.github.branch,
        readmePath: state.github.readmePath,
        etag: state.etag,
        previousSha: state.sha,
        forceRefresh,
      });

      state.rateLimit = result.rateLimit || state.rateLimit;

      if (result.status === 'not_modified' || result.status === 'unchanged') {
        state.etag = result.etag || state.etag;
        state.sha = result.sha || state.sha;
        state.lastUpdatedAt = result.fetchedAt;
        cache.touch(state.github, {
          etag: state.etag,
          sha: state.sha,
        });
        updateTimestamps();
        notice.hide();
        return;
      }

      if (result.status === 'updated') {
        const hadPrevious = state.hasRenderedContent;
        state.markdown = result.content;
        state.sha = result.sha;
        state.etag = result.etag;
        state.lastUpdatedAt = result.fetchedAt;

        const rendered = renderMarkdown(result.content, state.github);
        applyRenderedDocument(rendered, { preserveScroll: hadPrevious && background });

        cache.set(state.github, {
          content: result.content,
          sha: result.sha,
          etag: result.etag,
          fetchedAt: result.fetchedAt,
          path: result.path,
          repoInfo: state.repoInfo,
        });

        updateTimestamps();
        notice.hide();

        // Opportunistically fetch repo metadata if not yet loaded
        if (!state.repoInfo) {
          fetchRepositoryInfo(state.github.owner, state.github.repository)
            .then((info) => {
              state.repoInfo = info;
              state.rateLimit = info.rateLimit || state.rateLimit;
              cache.touch(state.github, { repoInfo: info });
            })
            .catch(() => {
              // Non-critical metadata failure
            });
        }
      }
    } catch (error) {
      const apiError = error instanceof GitHubApiError
        ? error
        : new GitHubApiError('API_ERROR', error instanceof Error ? error.message : 'Unable to load README.');

      if (apiError.rateLimit) {
        state.rateLimit = apiError.rateLimit;
      }

      // CRITICAL: Never replace working rendered content with an error screen on transient failure!
      if (state.hasRenderedContent) {
        const tone = apiError.code === 'RATE_LIMITED' ? 'warning' : 'info';
        const title = apiError.code === 'RATE_LIMITED'
          ? 'GitHub API rate limit reached'
          : 'Showing cached documentation';

        notice.show({
          tone,
          title,
          message: `${apiError.message} Working content remains available.`,
          actionLabel: apiError.code === 'RATE_LIMITED' ? undefined : 'Retry',
          onAction: () => loadDocumentation({ forceRefresh: true }),
          dismissible: true,
        });
      } else {
        dom.skeletonEl.hidden = true;
        dom.articleEl.hidden = true;
        if (dom.docHeaderEl) {
          dom.docHeaderEl.hidden = true;
        }

        const titleByCode = {
          INVALID_CONFIG: 'Invalid GitHub source configuration',
          REPO_NOT_FOUND: 'Repository not found',
          README_NOT_FOUND: 'README file not found',
          RATE_LIMITED: 'GitHub API rate limit reached',
          NETWORK_ERROR: 'Connection interrupted',
        };

        renderErrorState(dom.errorEl, {
          title: titleByCode[apiError.code] || 'Unable to load documentation',
          message: apiError.message,
          suggestedBranch: apiError.suggestedBranch,
          onRetry: () => loadDocumentation({ forceRefresh: true }),
          onUseSuggestedBranch: apiError.suggestedBranch
            ? (suggested) => {
                switchSource({ ...state.github, branch: suggested }, { updateUrl: true });
              }
            : undefined,
          onOpenConfig: () => sourceDialog.open(),
        });
      }
    } finally {
      setFetchingState(false);
    }
  }

  function switchSource(nextGithub, { updateUrl = false } = {}) {
    state.github = { ...nextGithub };

    if (updateUrl) {
      try {
        const isHome = nextGithub.owner.toLowerCase() === state.baseConfig.github.owner.toLowerCase() &&
          nextGithub.repository.toLowerCase() === state.baseConfig.github.repository.toLowerCase();
        const targetUrl = new URL(window.location.href);
        if (isHome) {
          targetUrl.search = '';
        } else {
          targetUrl.searchParams.set('repo', nextGithub.repository);
          if (nextGithub.owner.toLowerCase() !== state.baseConfig.github.owner.toLowerCase()) {
            targetUrl.searchParams.set('owner', nextGithub.owner);
          } else {
            targetUrl.searchParams.delete('owner');
          }
          if (nextGithub.branch && nextGithub.branch !== 'main') {
            targetUrl.searchParams.set('branch', nextGithub.branch);
          } else {
            targetUrl.searchParams.delete('branch');
          }
        }
        targetUrl.hash = '';
        window.history.pushState({ github: { ...nextGithub } }, '', targetUrl.toString());
      } catch {
        // Ignore history API restrictions
      }
    }

    state.markdown = '';
    state.sha = null;
    state.etag = null;
    state.lastUpdatedAt = null;
    state.hasRenderedContent = false;
    state.hasMermaid = false;
    state.repoInfo = null;
    notice.hide();
    window.scrollTo({ top: 0, behavior: 'auto' });
    loadDocumentation({ forceRefresh: false, background: false });
  }

  // Home button & Brand logo navigation
  dom.headerHomeBtn?.addEventListener('click', () => {
    navigateToHome();
  });
  dom.brandLink?.addEventListener('click', (event) => {
    event.preventDefault();
    navigateToHome();
  });

  // Browser Back & Forward history navigation (popstate)
  window.addEventListener('popstate', (event) => {
    const fromState = event.state?.github;
    const fromUrl = readUrlSourceParams(window.location.search);
    const targetGithub = fromState || fromUrl || state.baseConfig.github;
    switchSource(targetGithub, { updateUrl: false });
  });

  // Manual refresh buttons (desktop header & mobile drawer)
  const triggerManualRefresh = () => {
    navigation.closeMobileDrawer();
    loadDocumentation({ forceRefresh: true, background: true });
  };
  dom.refreshBtn?.addEventListener('click', triggerManualRefresh);
  dom.mobileRefreshBtn?.addEventListener('click', triggerManualRefresh);

  // Smooth reading progress bar & floating Back to Top control (compositor-only)
  let scrollFramePending = false;
  const updateScrollIndicators = () => {
    scrollFramePending = false;
    const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    if (dom.readingProgressBar) {
      const progress = maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 0;
      dom.readingProgressBar.style.transform = `scaleX(${progress})`;
    }
    if (dom.backToTopBtn) {
      dom.backToTopBtn.hidden = scrollTop < 480;
    }
  };

  window.addEventListener(
    'scroll',
    () => {
      if (!scrollFramePending) {
        scrollFramePending = true;
        window.requestAnimationFrame(updateScrollIndicators);
      }
    },
    { passive: true },
  );
  window.addEventListener('resize', updateScrollIndicators, { passive: true });

  dom.backToTopBtn?.addEventListener('click', () => {
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  });

  // Auto-refresh scheduler (default every 5 minutes)
  if (state.config.refresh.enabled) {
    state.refreshTimerId = window.setInterval(() => {
      if (!document.hidden && navigator.onLine !== false) {
        loadDocumentation({ forceRefresh: false, background: true });
      }
    }, state.config.refresh.intervalMs);
  }

  // Refresh relative timestamps every minute
  state.relativeClockId = window.setInterval(() => {
    if (state.lastUpdatedAt) {
      updateTimestamps();
    }
  }, 60000);

  // Automatic recovery when returning to tab or regaining network connectivity
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.lastUpdatedAt) {
      const elapsed = Date.now() - state.lastUpdatedAt;
      if (elapsed >= state.config.refresh.intervalMs) {
        loadDocumentation({ forceRefresh: false, background: true });
      }
    }
  });

  window.addEventListener('online', () => {
    loadDocumentation({ forceRefresh: false, background: true });
  });

  // Initial config validation check
  if (!validation.valid) {
    dom.skeletonEl.hidden = true;
    renderErrorState(dom.errorEl, {
      title: 'Invalid GitHub source configuration',
      message: validation.errors.join(' '),
      onOpenConfig: () => sourceDialog.open(),
    });
    return;
  }

  // Initial documentation load
  await loadDocumentation({ forceRefresh: false, background: false });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
