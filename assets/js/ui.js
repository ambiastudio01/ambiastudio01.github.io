/**
 * UI interaction utilities: code copy buttons, image fallbacks, timestamps,
 * non-blocking notices, error recovery states, and Source Configuration modal.
 */

import { fetchUserRepositories, sortRepositoriesWithPinnedFirst } from './github-api.js';

/**
 * Format a millisecond epoch timestamp in a compact, unambiguous local format.
 * @param {number | null | undefined} timestampMs
 * @returns {string}
 */
export function formatTimestamp(timestampMs) {
  if (!Number.isFinite(timestampMs)) {
    return 'Not synced yet';
  }
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestampMs));
  } catch {
    return new Date(timestampMs).toLocaleString();
  }
}

/**
 * Format a relative elapsed time label (e.g. "Just now", "3 min ago").
 * @param {number | null | undefined} timestampMs
 */
export function formatRelativeTime(timestampMs) {
  if (!Number.isFinite(timestampMs)) {
    return 'Not synced yet';
  }
  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSeconds < 45) {
    return 'Just now';
  }
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes} min ago`;
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} hr ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

/**
 * Copy text to the clipboard safely with fallback for restricted contexts.
 * @param {string} text
 */
export async function copyToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy selection copy
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Attach copy buttons, anchor links, and broken-image fallbacks inside rendered article DOM.
 * @param {HTMLElement} articleEl
 * @param {(headingId: string) => void} onAnchorClick
 */
export function enhanceRenderedArticle(articleEl, onAnchorClick) {
  // 1. Copy code buttons
  articleEl.querySelectorAll('button[data-code-copy="true"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const codeBlock = btn.closest('.md-code-block');
      const codeEl = codeBlock?.querySelector('pre code');
      if (!codeEl) {
        return;
      }
      const copied = await copyToClipboard(codeEl.textContent || '');
      btn.textContent = copied ? 'Copied' : 'Copy failed';
      btn.classList.toggle('is-copied', copied);
      window.setTimeout(() => {
        btn.textContent = 'Copy';
        btn.classList.remove('is-copied');
      }, 1800);
    });
  });

  // 2. Internal hash links & heading anchors (supports exact and GitHub double-hyphen slugs)
  articleEl.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (event) => {
      const rawHash = anchor.getAttribute('href') || '';
      let targetId = rawHash.slice(1);
      try {
        targetId = decodeURIComponent(targetId);
      } catch {
        // Keep raw fragment if percent-encoding is malformed
      }
      if (!targetId) {
        return;
      }
      const normalized = targetId.toLowerCase().replace(/-+/g, '-').replace(/^-|-$/g, '');
      const targetEl = document.getElementById(targetId) || (normalized ? document.getElementById(normalized) : null);
      if (targetEl) {
        event.preventDefault();
        onAnchorClick(targetEl.id);
      }
    });
  });

  // 3. Resilient broken-image fallback (Zero-Broken-Image Policy)
  articleEl.querySelectorAll('img').forEach((img) => {
    const handleImageError = () => {
      if (img.dataset.fallbackApplied === 'true') {
        return;
      }
      img.dataset.fallbackApplied = 'true';

      const fallback = document.createElement('span');
      fallback.className = 'md-image-fallback';
      fallback.setAttribute('role', 'img');
      fallback.setAttribute('aria-label', img.alt || 'Image unavailable');

      const label = document.createElement('span');
      label.className = 'md-image-fallback-text';
      label.textContent = img.alt ? `Image unavailable: ${img.alt}` : 'External image unavailable';

      fallback.appendChild(label);
      img.replaceWith(fallback);
    };

    img.addEventListener('error', handleImageError, { once: true });
    if (img.complete && img.naturalWidth === 0) {
      handleImageError();
    }
  });
}

/**
 * Render non-blocking inline notice banner without hiding working content.
 */
export function createNoticeController(bannerEl) {
  function hide() {
    bannerEl.hidden = true;
    bannerEl.textContent = '';
    bannerEl.className = 'doc-notice';
  }

  function show({ tone = 'info', title, message, actionLabel, onAction, dismissible = true }) {
    bannerEl.textContent = '';
    bannerEl.className = `doc-notice doc-notice--${tone}`;
    bannerEl.hidden = false;

    const textWrap = document.createElement('div');
    textWrap.className = 'doc-notice-content';

    if (title) {
      const titleEl = document.createElement('strong');
      titleEl.className = 'doc-notice-title';
      titleEl.textContent = title;
      textWrap.appendChild(titleEl);
    }

    if (message) {
      const msgEl = document.createElement('span');
      msgEl.className = 'doc-notice-message';
      msgEl.textContent = message;
      textWrap.appendChild(msgEl);
    }

    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'doc-notice-actions';

    if (actionLabel && typeof onAction === 'function') {
      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = 'doc-notice-btn';
      actionBtn.textContent = actionLabel;
      actionBtn.addEventListener('click', onAction);
      actionsWrap.appendChild(actionBtn);
    }

    if (dismissible) {
      const dismissBtn = document.createElement('button');
      dismissBtn.type = 'button';
      dismissBtn.className = 'doc-notice-dismiss';
      dismissBtn.setAttribute('aria-label', 'Dismiss notice');
      dismissBtn.textContent = 'Dismiss';
      dismissBtn.addEventListener('click', hide);
      actionsWrap.appendChild(dismissBtn);
    }

    bannerEl.appendChild(textWrap);
    bannerEl.appendChild(actionsWrap);
  }

  return { show, hide };
}

/**
 * Render full-area error recovery state ONLY when no rendered or cached documentation exists.
 */
export function renderErrorState(containerEl, {
  title,
  message,
  suggestedBranch,
  onRetry,
  onUseSuggestedBranch,
  onOpenConfig,
}) {
  containerEl.textContent = '';
  containerEl.hidden = false;

  const card = document.createElement('div');
  card.className = 'doc-error-card';
  card.setAttribute('role', 'alert');

  const heading = document.createElement('h2');
  heading.className = 'doc-error-title';
  heading.textContent = title || 'Unable to load documentation';

  const body = document.createElement('p');
  body.className = 'doc-error-message';
  body.textContent = message || 'An unexpected error occurred while retrieving the README from GitHub.';

  const actions = document.createElement('div');
  actions.className = 'doc-error-actions';

  if (typeof onRetry === 'function') {
    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'btn btn-primary';
    retryBtn.textContent = 'Try again';
    retryBtn.addEventListener('click', onRetry);
    actions.appendChild(retryBtn);
  }

  if (suggestedBranch && typeof onUseSuggestedBranch === 'function') {
    const branchBtn = document.createElement('button');
    branchBtn.type = 'button';
    branchBtn.className = 'btn btn-secondary';
    branchBtn.textContent = `Switch to "${suggestedBranch}" branch`;
    branchBtn.addEventListener('click', () => onUseSuggestedBranch(suggestedBranch));
    actions.appendChild(branchBtn);
  }

  if (typeof onOpenConfig === 'function') {
    const cfgBtn = document.createElement('button');
    cfgBtn.type = 'button';
    cfgBtn.className = 'btn btn-secondary';
    cfgBtn.textContent = 'Select repository';
    cfgBtn.addEventListener('click', onOpenConfig);
    actions.appendChild(cfgBtn);
  }

  card.appendChild(heading);
  card.appendChild(body);
  card.appendChild(actions);
  containerEl.appendChild(card);
}

/**
 * Streamlined dynamic public repository picker for GitHub README Source.
 * Displays only repository names (with owner's profile repository pinned first),
 * discovers newly published public repositories automatically, and loads immediately on click.
 */
export function createSourceDialogController({
  dialogEl,
  backdropEl,
  errorEl,
  repoListEl,
  openButtons = [],
  closeButton,
  getCurrentState,
  getCachedRepos,
  setCachedRepos,
  onSelectRepository,
}) {
  let isOpen = false;
  let lastFocusedEl = null;
  let requestGeneration = 0;

  function clearError() {
    errorEl.hidden = true;
    errorEl.textContent = '';
  }

  function showError(message, onRetry) {
    errorEl.textContent = '';
    errorEl.hidden = false;

    const text = document.createElement('span');
    text.textContent = message;

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'source-retry-btn';
    retryBtn.textContent = 'Retry';
    retryBtn.addEventListener('click', onRetry);

    errorEl.appendChild(text);
    errorEl.appendChild(retryBtn);
  }

  function renderLoadingSkeleton() {
    repoListEl.textContent = '';
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < 5; i += 1) {
      const row = document.createElement('div');
      row.className = 'repo-pick-skeleton';
      row.setAttribute('aria-hidden', 'true');
      fragment.appendChild(row);
    }
    repoListEl.appendChild(fragment);
  }

  function renderRepositories(repos, activeRepoName) {
    repoListEl.textContent = '';

    if (!Array.isArray(repos) || repos.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'source-empty-state';
      empty.textContent = 'No public repositories found.';
      repoListEl.appendChild(empty);
      return;
    }

    const activeLower = String(activeRepoName || '').toLowerCase();
    const fragment = document.createDocumentFragment();

    for (const repo of repos) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'repo-pick-btn';
      btn.setAttribute('role', 'option');

      const isActive = repo.name.toLowerCase() === activeLower;
      if (isActive) {
        btn.classList.add('is-selected');
      }
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      btn.textContent = repo.name;

      btn.addEventListener('click', () => {
        close();
        onSelectRepository(repo);
      });

      fragment.appendChild(btn);
    }

    repoListEl.appendChild(fragment);
  }

  async function loadRepositories() {
    const state = getCurrentState();
    const owner = state.owner;
    const activeRepo = state.repository;
    const generation = ++requestGeneration;

    clearError();

    const cachedRaw = typeof getCachedRepos === 'function' ? getCachedRepos(owner) : null;
    const cachedRepos = Array.isArray(cachedRaw) && cachedRaw.length > 0
      ? sortRepositoriesWithPinnedFirst(cachedRaw, owner)
      : null;

    if (cachedRepos) {
      renderRepositories(cachedRepos, activeRepo);
    } else {
      renderLoadingSkeleton();
    }

    try {
      const liveRepos = await fetchUserRepositories(owner);
      if (generation !== requestGeneration) {
        return;
      }
      if (typeof setCachedRepos === 'function') {
        setCachedRepos(owner, liveRepos);
      }
      clearError();
      const latestState = getCurrentState();
      renderRepositories(liveRepos, latestState.repository);
    } catch (err) {
      if (generation !== requestGeneration) {
        return;
      }
      // Keep cached list usable if available; otherwise show clean retry state
      if (!cachedRepos) {
        repoListEl.textContent = '';
        const message = err instanceof Error ? err.message : 'Unable to load public repositories.';
        showError(message, () => loadRepositories());
      }
    }
  }

  function open() {
    if (isOpen) {
      return;
    }
    lastFocusedEl = document.activeElement;
    isOpen = true;

    dialogEl.hidden = false;
    backdropEl.hidden = false;
    document.body.classList.add('dialog-open');

    loadRepositories();

    window.requestAnimationFrame(() => {
      const selected = repoListEl.querySelector('.repo-pick-btn.is-selected') || repoListEl.querySelector('.repo-pick-btn');
      if (selected && typeof selected.focus === 'function') {
        selected.focus();
      } else {
        closeButton?.focus();
      }
    });
  }

  function close() {
    if (!isOpen) {
      return;
    }
    isOpen = false;
    dialogEl.hidden = true;
    backdropEl.hidden = true;
    document.body.classList.remove('dialog-open');
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
    }
  }

  openButtons.forEach((btn) => {
    if (btn) {
      btn.addEventListener('click', open);
    }
  });

  closeButton?.addEventListener('click', close);
  backdropEl?.addEventListener('click', close);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen) {
      close();
    }
  });

  return { open, close };
}
