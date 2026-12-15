/**
 * Left sidebar hierarchical navigation, collapsible sections, right Table of Contents,
 * scroll-spy active section tracking, previous/next section pagination, and mobile drawer.
 */

/**
 * Group flat headings into a collapsible hierarchy for the left sidebar.
 * Adapts automatically to the document's actual heading levels (e.g., H1/H2/H3 or H3/H4).
 * @param {Array<{ id: string, text: string, level: number }>} headings
 */
export function buildNavigationTree(headings) {
  if (!Array.isArray(headings) || headings.length === 0) {
    return [];
  }

  const minLevel = Math.min(...headings.map((h) => h.level));
  const minLevelCount = headings.filter((h) => h.level === minLevel).length;
  const hasNextLevel = headings.some((h) => h.level === minLevel + 1);

  // Common GitHub README pattern: single top title (e.g., 1x H1) + multiple H2 sections + H3 subsections.
  // When multiple sections share the minimum level (e.g., several H3 sections in profile READMEs),
  // make minLevel the primary collapsible groups and minLevel + 1 their children.
  const rootLevel = minLevel === 1 && minLevelCount <= 1 && hasNextLevel ? 2 : minLevel;
  const maxNavLevel = Math.min(6, rootLevel + 1);

  const navHeadings = headings.filter((h) => h.level >= minLevel && h.level <= maxNavLevel);
  if (navHeadings.length === 0) {
    return [];
  }

  const tree = [];
  let currentGroup = null;

  for (const heading of navHeadings) {
    if (heading.level < rootLevel) {
      tree.push({
        ...heading,
        children: [],
      });
      currentGroup = null;
    } else if (heading.level === rootLevel) {
      currentGroup = {
        ...heading,
        children: [],
      };
      tree.push(currentGroup);
    } else if (currentGroup) {
      currentGroup.children.push({
        ...heading,
        children: [],
      });
    } else {
      tree.push({
        ...heading,
        children: [],
      });
    }
  }

  return tree;
}

/**
 * Resolve a heading element by exact ID or GitHub-style normalized slug fallback
 * (e.g. "#libraries--tech-stack" matches "libraries-tech-stack").
 * @param {string} headingId
 * @returns {HTMLElement | null}
 */
export function findHeadingElement(headingId) {
  if (!headingId) {
    return null;
  }
  const exact = document.getElementById(headingId);
  if (exact) {
    return exact;
  }
  const normalized = headingId.toLowerCase().replace(/-+/g, '-').replace(/^-|-$/g, '');
  if (!normalized) {
    return null;
  }
  return document.getElementById(normalized);
}

/**
 * Create controller for sidebar navigation, right TOC, mobile inline TOC, mobile drawer, and scroll-spy.
 */
export function createNavigationController({
  sidebarNavEl,
  tocNavEl,
  tocEmptyEl,
  mobileTocEl,
  mobileTocNavEl,
  mobileTocCurrentEl,
  paginationEl,
  mobileMenuBtn,
  sidebarEl,
  sidebarBackdropEl,
  sidebarCloseBtn,
}) {
  let activeObserver = null;
  let currentHeadings = [];
  let activeId = '';

  function openMobileDrawer() {
    sidebarEl.classList.add('is-open');
    sidebarBackdropEl.hidden = false;
    document.body.classList.add('drawer-open');
    mobileMenuBtn?.setAttribute('aria-expanded', 'true');
  }

  function closeMobileDrawer() {
    sidebarEl.classList.remove('is-open');
    sidebarBackdropEl.hidden = true;
    document.body.classList.remove('drawer-open');
    mobileMenuBtn?.setAttribute('aria-expanded', 'false');
  }

  mobileMenuBtn?.addEventListener('click', () => {
    if (sidebarEl.classList.contains('is-open')) {
      closeMobileDrawer();
    } else {
      openMobileDrawer();
    }
  });

  sidebarCloseBtn?.addEventListener('click', closeMobileDrawer);
  sidebarBackdropEl?.addEventListener('click', closeMobileDrawer);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && sidebarEl.classList.contains('is-open')) {
      closeMobileDrawer();
    }
  });

  /**
   * Scroll smoothly to a heading ID and briefly spotlight it.
   */
  function scrollToHeading(headingId, { updateHash = true, highlight = false } = {}) {
    if (!headingId) {
      return;
    }
    const target = findHeadingElement(headingId);
    if (!target) {
      return;
    }

    const resolvedId = target.id;
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });

    if (updateHash) {
      try {
        window.history.replaceState(null, '', `#${encodeURIComponent(resolvedId)}`);
      } catch {
        // Ignore history restrictions
      }
    }

    setActiveSection(resolvedId);

    if (highlight) {
      target.classList.remove('is-jump-highlight');
      void target.offsetWidth;
      target.classList.add('is-jump-highlight');
      window.setTimeout(() => {
        target.classList.remove('is-jump-highlight');
      }, 1800);
    }
  }

  /**
   * Highlight active section in left sidebar, right TOC, mobile TOC, and update pagination.
   */
  function setActiveSection(headingId) {
    if (!headingId || headingId === activeId) {
      return;
    }
    activeId = headingId;

    const activeHeading = currentHeadings.find((h) => h.id === headingId);
    if (mobileTocCurrentEl && activeHeading) {
      mobileTocCurrentEl.textContent = activeHeading.text;
    }

    sidebarNavEl.querySelectorAll('.nav-link').forEach((link) => {
      const match = link.getAttribute('data-heading-id') === headingId;
      link.classList.toggle('is-active', match);
      if (match) {
        link.setAttribute('aria-current', 'location');
        const group = link.closest('.nav-group');
        if (group && group.classList.contains('is-collapsed')) {
          group.classList.remove('is-collapsed');
          const toggle = group.querySelector('.nav-group-toggle');
          toggle?.setAttribute('aria-expanded', 'true');
        }
      } else {
        link.removeAttribute('aria-current');
      }
    });

    const syncTocLinks = (container) => {
      if (!container) {
        return;
      }
      container.querySelectorAll('.toc-link').forEach((link) => {
        const match = link.getAttribute('data-heading-id') === headingId;
        link.classList.toggle('is-active', match);
        if (match) {
          link.setAttribute('aria-current', 'location');
        } else {
          link.removeAttribute('aria-current');
        }
      });
    };

    syncTocLinks(tocNavEl);
    syncTocLinks(mobileTocNavEl);

    renderPagination(headingId);
  }

  /**
   * Render Previous / Next section pagination below main article.
   */
  function renderPagination(currentId) {
    if (!paginationEl) {
      return;
    }
    if (currentHeadings.length < 2) {
      paginationEl.hidden = true;
      paginationEl.textContent = '';
      return;
    }

    const minLevel = Math.min(...currentHeadings.map((h) => h.level));
    const minLevelCount = currentHeadings.filter((h) => h.level === minLevel).length;
    const majorLevel = minLevel === 1 && minLevelCount <= 1 && currentHeadings.some((h) => h.level === 2)
      ? 2
      : minLevel;

    const majorHeadings = currentHeadings.filter((h) => h.level <= majorLevel);
    if (majorHeadings.length < 2) {
      paginationEl.hidden = true;
      paginationEl.textContent = '';
      return;
    }

    let majorIdx = majorHeadings.findIndex((h) => h.id === currentId);
    if (majorIdx === -1) {
      const fullIdx = currentHeadings.findIndex((h) => h.id === currentId);
      if (fullIdx !== -1) {
        for (let i = fullIdx; i >= 0; i -= 1) {
          if (currentHeadings[i].level <= majorLevel) {
            majorIdx = majorHeadings.findIndex((h) => h.id === currentHeadings[i].id);
            break;
          }
        }
      }
    }
    if (majorIdx === -1) {
      majorIdx = 0;
    }

    const prev = majorIdx > 0 ? majorHeadings[majorIdx - 1] : null;
    const next = majorIdx < majorHeadings.length - 1 ? majorHeadings[majorIdx + 1] : null;

    paginationEl.textContent = '';
    paginationEl.hidden = false;

    const createCard = (direction, item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `doc-pager-card doc-pager-card--${direction}`;

      const label = document.createElement('span');
      label.className = 'doc-pager-label';
      label.textContent = direction === 'prev' ? 'Previous section' : 'Next section';

      const title = document.createElement('span');
      title.className = 'doc-pager-title';
      title.textContent = item.text;

      btn.appendChild(label);
      btn.appendChild(title);
      btn.addEventListener('click', () => scrollToHeading(item.id));
      return btn;
    };

    if (prev) {
      paginationEl.appendChild(createCard('prev', prev));
    } else {
      const spacer = document.createElement('div');
      spacer.className = 'doc-pager-spacer';
      spacer.setAttribute('aria-hidden', 'true');
      paginationEl.appendChild(spacer);
    }

    if (next) {
      paginationEl.appendChild(createCard('next', next));
    }
  }

  /**
   * Populate a TOC link list cleanly inside a container.
   */
  function populateTocList(container, items, baseLevel, closeMobileDetails = false) {
    container.textContent = '';
    const tocList = document.createElement('ul');
    tocList.className = 'toc-list';

    for (const item of items) {
      const li = document.createElement('li');
      const depthOffset = Math.max(0, Math.min(2, item.level - baseLevel));
      const link = document.createElement('a');
      link.className = `toc-link toc-link--depth-${depthOffset}`;
      link.href = `#${encodeURIComponent(item.id)}`;
      link.setAttribute('data-heading-id', item.id);
      link.textContent = item.text;
      link.addEventListener('click', (event) => {
        event.preventDefault();
        if (closeMobileDetails && mobileTocEl) {
          mobileTocEl.open = false;
        }
        scrollToHeading(item.id);
      });
      li.appendChild(link);
      tocList.appendChild(li);
    }
    container.appendChild(tocList);
  }

  /**
   * Render left sidebar navigation, right TOC, and mobile inline TOC for the active document.
   * @param {Array<{ id: string, text: string, level: number }>} headings
   * @param {HTMLElement} articleEl
   */
  function update(headings, articleEl) {
    currentHeadings = Array.isArray(headings) ? headings : [];
    activeId = '';

    // 1. Left Sidebar hierarchical navigation
    sidebarNavEl.textContent = '';
    const tree = buildNavigationTree(currentHeadings);

    if (tree.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'sidebar-empty';
      empty.textContent = 'No document headings found.';
      sidebarNavEl.appendChild(empty);
    } else {
      const list = document.createElement('ul');
      list.className = 'nav-list';

      for (const node of tree) {
        const li = document.createElement('li');
        li.className = node.children.length > 0 ? 'nav-group' : 'nav-item';

        const row = document.createElement('div');
        row.className = 'nav-row';

        const link = document.createElement('a');
        link.className = `nav-link nav-link--level-${node.level}`;
        link.href = `#${encodeURIComponent(node.id)}`;
        link.setAttribute('data-heading-id', node.id);
        link.textContent = node.text;
        link.addEventListener('click', (event) => {
          event.preventDefault();
          closeMobileDrawer();
          scrollToHeading(node.id);
        });

        row.appendChild(link);

        if (node.children.length > 0) {
          const toggle = document.createElement('button');
          toggle.type = 'button';
          toggle.className = 'nav-group-toggle';
          toggle.setAttribute('aria-expanded', 'true');
          toggle.setAttribute('aria-label', `Toggle ${node.text} subsections`);
          toggle.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>';
          toggle.addEventListener('click', () => {
            const collapsed = li.classList.toggle('is-collapsed');
            toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
          });
          row.appendChild(toggle);
        }

        li.appendChild(row);

        if (node.children.length > 0) {
          const subList = document.createElement('ul');
          subList.className = 'nav-sublist';
          for (const child of node.children) {
            const subLi = document.createElement('li');
            const subLink = document.createElement('a');
            subLink.className = `nav-link nav-link--child nav-link--level-${child.level}`;
            subLink.href = `#${encodeURIComponent(child.id)}`;
            subLink.setAttribute('data-heading-id', child.id);
            subLink.textContent = child.text;
            subLink.addEventListener('click', (event) => {
              event.preventDefault();
              closeMobileDrawer();
              scrollToHeading(child.id);
            });
            subLi.appendChild(subLink);
            subList.appendChild(subLi);
          }
          li.appendChild(subList);
        }

        list.appendChild(li);
      }
      sidebarNavEl.appendChild(list);
    }

    // 2. Right Sidebar & Mobile Collapsible Table of Contents
    tocNavEl.textContent = '';
    const minLevel = currentHeadings.length > 0 ? Math.min(...currentHeadings.map((h) => h.level)) : 2;
    const minCount = currentHeadings.filter((h) => h.level === minLevel).length;
    const tocBaseLevel = minLevel === 1 && minCount <= 1 && currentHeadings.some((h) => h.level === 2)
      ? 2
      : minLevel;
    const effectiveToc = currentHeadings.filter((h) => h.level >= tocBaseLevel && h.level <= tocBaseLevel + 2);

    if (effectiveToc.length === 0) {
      if (tocEmptyEl) {
        tocEmptyEl.hidden = false;
      }
      if (mobileTocEl) {
        mobileTocEl.hidden = true;
        mobileTocEl.open = false;
      }
    } else {
      if (tocEmptyEl) {
        tocEmptyEl.hidden = true;
      }
      populateTocList(tocNavEl, effectiveToc, tocBaseLevel, false);

      if (mobileTocEl && mobileTocNavEl) {
        mobileTocEl.hidden = effectiveToc.length < 2;
        mobileTocEl.open = false;
        populateTocList(mobileTocNavEl, effectiveToc, tocBaseLevel, true);
        if (mobileTocCurrentEl) {
          mobileTocCurrentEl.textContent = effectiveToc[0].text;
        }
      }
    }

    // 3. Attach IntersectionObserver scroll-spy
    if (activeObserver) {
      activeObserver.disconnect();
      activeObserver = null;
    }

    const headingEls = Array.from(articleEl.querySelectorAll('h1[id], h2[id], h3[id], h4[id], h5[id]'));
    if (headingEls.length > 0) {
      setActiveSection(headingEls[0].id);

      if (typeof IntersectionObserver !== 'undefined') {
        const visibleSet = new Set();
        activeObserver = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) {
                visibleSet.add(entry.target.id);
              } else {
                visibleSet.delete(entry.target.id);
              }
            }
            if (visibleSet.size > 0) {
              for (const heading of currentHeadings) {
                if (visibleSet.has(heading.id)) {
                  setActiveSection(heading.id);
                  break;
                }
              }
            }
          },
          {
            rootMargin: '-72px 0px -68% 0px',
            threshold: 0,
          },
        );
        headingEls.forEach((el) => activeObserver.observe(el));
      }
    } else {
      renderPagination('');
    }
  }

  return {
    update,
    scrollToHeading,
    openMobileDrawer,
    closeMobileDrawer,
  };
}
