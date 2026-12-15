/**
 * Client-side documentation search engine and accessible keyboard-driven search modal.
 * Highlights matching terms safely using DOM nodes (zero raw innerHTML injection).
 */

/**
 * Build a section-oriented search index from the rendered article element.
 * @param {HTMLElement} articleEl
 * @returns {Array<{ headingId: string, headingText: string, headingLevel: number, bodyText: string }>}
 */
export function buildSearchIndex(articleEl) {
  if (!articleEl) {
    return [];
  }

  const sections = [];
  let current = {
    headingId: '',
    headingText: 'Overview',
    headingLevel: 1,
    chunks: [],
  };

  const children = Array.from(articleEl.children);
  for (const el of children) {
    const tag = el.tagName.toLowerCase();
    if (/^h[1-6]$/.test(tag) && el.id) {
      if (current.headingId || current.chunks.length > 0) {
        sections.push({
          headingId: current.headingId,
          headingText: current.headingText,
          headingLevel: current.headingLevel,
          bodyText: current.chunks.join(' ').replace(/\s+/g, ' ').trim(),
        });
      }
      const textNode = el.querySelector('.md-heading-text');
      const headingText = (textNode ? textNode.textContent : el.textContent || '').replace(/^#\s*/, '').trim();
      current = {
        headingId: el.id,
        headingText: headingText || 'Section',
        headingLevel: Number(tag.slice(1)),
        chunks: [],
      };
    } else {
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (text) {
        current.chunks.push(text);
      }
    }
  }

  if (current.headingId || current.chunks.length > 0) {
    sections.push({
      headingId: current.headingId,
      headingText: current.headingText,
      headingLevel: current.headingLevel,
      bodyText: current.chunks.join(' ').replace(/\s+/g, ' ').trim(),
    });
  }

  return sections.filter((section) => section.headingId || section.bodyText);
}

/**
 * Score and search indexed sections using case-insensitive multi-term matching.
 * @param {Array<{ headingId: string, headingText: string, headingLevel: number, bodyText: string }>} index
 * @param {string} rawQuery
 * @param {number} [maxResults]
 */
export function searchIndex(index, rawQuery, maxResults = 12) {
  const query = String(rawQuery || '').trim();
  if (!query || !Array.isArray(index) || index.length === 0) {
    return [];
  }

  const lowerQuery = query.toLowerCase();
  const terms = lowerQuery.split(/\s+/).filter((t) => t.length > 0);
  if (terms.length === 0) {
    return [];
  }

  const matches = [];

  for (const section of index) {
    const lowerHeading = section.headingText.toLowerCase();
    const lowerBody = section.bodyText.toLowerCase();
    const combined = `${lowerHeading} ${lowerBody}`;

    const allMatched = terms.every((term) => combined.includes(term));
    if (!allMatched) {
      continue;
    }

    let score = 0;
    if (lowerHeading === lowerQuery) {
      score += 120;
    } else if (lowerHeading.includes(lowerQuery)) {
      score += 80;
    }
    if (lowerBody.includes(lowerQuery)) {
      score += 35;
    }
    for (const term of terms) {
      if (lowerHeading.includes(term)) {
        score += 25;
      }
      if (lowerBody.includes(term)) {
        score += 10;
      }
    }
    // Prefer higher-level structural headings slightly on tie
    score += Math.max(0, 7 - section.headingLevel);

    const snippet = extractSnippet(section.bodyText, terms);
    matches.push({
      headingId: section.headingId,
      headingText: section.headingText,
      headingLevel: section.headingLevel,
      snippet,
      terms,
      score,
    });
  }

  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, maxResults);
}

/**
 * Extract a compact readable snippet centered around the first matching search term.
 * @param {string} text
 * @param {string[]} terms
 */
function extractSnippet(text, terms) {
  if (!text) {
    return '';
  }
  const lower = text.toLowerCase();
  let bestPos = -1;

  for (const term of terms) {
    const pos = lower.indexOf(term);
    if (pos !== -1 && (bestPos === -1 || pos < bestPos)) {
      bestPos = pos;
    }
  }

  const maxLen = 150;
  if (bestPos === -1) {
    return text.length > maxLen ? `${text.slice(0, maxLen).trim()}...` : text;
  }

  const start = Math.max(0, bestPos - 48);
  const end = Math.min(text.length, start + maxLen);
  const prefix = start > 0 ? '...' : '';
  const suffix = end < text.length ? '...' : '';
  return `${prefix}${text.slice(start, end).trim()}${suffix}`;
}

/**
 * Append text with matching search terms wrapped in <mark> elements safely via DOM APIs.
 * @param {HTMLElement} parent
 * @param {string} text
 * @param {string[]} terms
 */
function appendHighlightedText(parent, text, terms) {
  if (!text) {
    return;
  }
  const validTerms = [...new Set(terms.filter(Boolean))].sort((a, b) => b.length - a.length);
  if (validTerms.length === 0) {
    parent.textContent = text;
    return;
  }

  const escaped = validTerms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  for (const part of parts) {
    if (!part) {
      continue;
    }
    const isMatch = validTerms.some((term) => part.toLowerCase() === term.toLowerCase());
    if (isMatch) {
      const mark = document.createElement('mark');
      mark.className = 'search-highlight';
      mark.textContent = part;
      parent.appendChild(mark);
    } else {
      parent.appendChild(document.createTextNode(part));
    }
  }
}

/**
 * Initialize the interactive documentation search modal and keyboard shortcuts.
 */
export function createSearchController({
  dialogEl,
  backdropEl,
  inputEl,
  resultsEl,
  statusEl,
  openButtons = [],
  closeButton,
  onNavigate,
}) {
  let index = [];
  let currentResults = [];
  let activeIndex = -1;
  let isOpen = false;
  let lastFocusedEl = null;

  function setIndex(newIndex) {
    index = Array.isArray(newIndex) ? newIndex : [];
    if (isOpen) {
      renderResults(inputEl.value);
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
    renderResults(inputEl.value);
    window.requestAnimationFrame(() => {
      inputEl.focus();
      inputEl.select();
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

  function selectResult(idx) {
    const item = currentResults[idx];
    if (!item) {
      return;
    }
    close();
    if (typeof onNavigate === 'function') {
      onNavigate(item.headingId, inputEl.value.trim());
    }
  }

  function updateActiveHighlight() {
    const buttons = resultsEl.querySelectorAll('.search-result-item');
    buttons.forEach((btn, idx) => {
      const selected = idx === activeIndex;
      btn.classList.toggle('is-active', selected);
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      if (selected) {
        btn.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function renderResults(rawQuery) {
    const query = String(rawQuery || '').trim();
    resultsEl.textContent = '';
    activeIndex = -1;

    if (!query) {
      // Empty query state: show top-level sections adapted to the document's actual heading levels
      const headed = index.filter((s) => s.headingId);
      const minLevel = headed.length > 0 ? Math.min(...headed.map((s) => s.headingLevel)) : 1;
      const suggestions = headed
        .filter((s) => s.headingLevel <= Math.min(6, minLevel + 1))
        .slice(0, 8);
      currentResults = suggestions.map((s) => ({
        headingId: s.headingId,
        headingText: s.headingText,
        headingLevel: s.headingLevel,
        snippet: s.bodyText.slice(0, 110) + (s.bodyText.length > 110 ? '...' : ''),
        terms: [],
      }));

      statusEl.textContent = suggestions.length > 0
        ? 'Jump to a section or type to search all documentation text'
        : 'Type keywords to search documentation';

      if (currentResults.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'search-empty-state';
        empty.textContent = 'Start typing to search headings, paragraphs, tables, and code blocks.';
        resultsEl.appendChild(empty);
        return;
      }

      renderResultButtons(currentResults);
      return;
    }

    currentResults = searchIndex(index, query, 14);

    if (currentResults.length === 0) {
      statusEl.textContent = 'No matching results';
      const empty = document.createElement('div');
      empty.className = 'search-empty-state';

      const title = document.createElement('p');
      title.className = 'search-empty-title';
      title.textContent = `No documentation sections matched "${query}".`;

      const hint = document.createElement('p');
      hint.className = 'search-empty-hint';
      hint.textContent = 'Try shorter keywords, check spelling, or browse headings in the sidebar.';

      empty.appendChild(title);
      empty.appendChild(hint);
      resultsEl.appendChild(empty);
      return;
    }

    statusEl.textContent = `${currentResults.length} matching ${currentResults.length === 1 ? 'section' : 'sections'}`;
    activeIndex = 0;
    renderResultButtons(currentResults);
    updateActiveHighlight();
  }

  function renderResultButtons(items) {
    const fragment = document.createDocumentFragment();
    items.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'search-result-item';
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', idx === activeIndex ? 'true' : 'false');

      const headerRow = document.createElement('div');
      headerRow.className = 'search-result-header';

      const title = document.createElement('span');
      title.className = 'search-result-title';
      appendHighlightedText(title, item.headingText, item.terms);

      const level = document.createElement('span');
      level.className = 'search-result-level';
      level.textContent = `H${item.headingLevel}`;

      headerRow.appendChild(title);
      headerRow.appendChild(level);
      btn.appendChild(headerRow);

      if (item.snippet) {
        const snippetEl = document.createElement('p');
        snippetEl.className = 'search-result-snippet';
        appendHighlightedText(snippetEl, item.snippet, item.terms);
        btn.appendChild(snippetEl);
      }

      btn.addEventListener('mouseenter', () => {
        activeIndex = idx;
        updateActiveHighlight();
      });

      btn.addEventListener('click', () => {
        selectResult(idx);
      });

      fragment.appendChild(btn);
    });
    resultsEl.appendChild(fragment);
  }

  // Event listeners
  openButtons.forEach((btn) => {
    if (btn) {
      btn.addEventListener('click', open);
    }
  });

  if (closeButton) {
    closeButton.addEventListener('click', close);
  }

  backdropEl.addEventListener('click', close);

  inputEl.addEventListener('input', () => {
    renderResults(inputEl.value);
  });

  inputEl.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (currentResults.length > 0) {
        activeIndex = (activeIndex + 1) % currentResults.length;
        updateActiveHighlight();
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (currentResults.length > 0) {
        activeIndex = (activeIndex - 1 + currentResults.length) % currentResults.length;
        updateActiveHighlight();
      }
    } else if (event.key === 'Enter') {
      if (currentResults.length > 0) {
        event.preventDefault();
        selectResult(activeIndex >= 0 ? activeIndex : 0);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  });

  document.addEventListener('keydown', (event) => {
    const isModifierK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
    if (isModifierK) {
      event.preventDefault();
      if (isOpen) {
        close();
      } else {
        open();
      }
      return;
    }

    const activeTag = document.activeElement?.tagName?.toLowerCase();
    const isTyping = activeTag === 'input' || activeTag === 'textarea' || document.activeElement?.isContentEditable;
    if (event.key === '/' && !isTyping && !isOpen) {
      event.preventDefault();
      open();
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      close();
    }
  });

  return {
    setIndex,
    open,
    close,
  };
}
