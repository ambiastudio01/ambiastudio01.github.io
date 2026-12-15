/**
 * Persistent Light / Dark / System theme engine with OS media query synchronization.
 */

const THEME_STORAGE_KEY = 'tufaful_docs_theme_v1';
const VALID_THEMES = new Set(['light', 'dark', 'system']);

/**
 * Resolve 'system' to concrete 'light' or 'dark' based on OS media preference.
 * @param {'light' | 'dark' | 'system'} preference
 * @returns {'light' | 'dark'}
 */
export function resolveTheme(preference) {
  if (preference === 'light' || preference === 'dark') {
    return preference;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

const THEME_CYCLE_ORDER = ['light', 'dark', 'system'];

const THEME_ICONS = Object.freeze({
  light:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>',
  dark:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>',
  system:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>',
});

/**
 * Initialize theme manager, bind theme buttons, and react to OS theme changes.
 */
export function createThemeController({
  defaultTheme = 'system',
  buttons = [],
  cycleButton = null,
  onResolvedThemeChange,
} = {}) {
  const mediaQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;

  let preference = loadStoredPreference(defaultTheme);
  let resolved = resolveTheme(preference);

  function loadStoredPreference(fallback) {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved && VALID_THEMES.has(saved)) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return VALID_THEMES.has(fallback) ? fallback : 'system';
  }

  function applyTheme(notify = true) {
    const nextResolved = resolveTheme(preference);
    const changed = nextResolved !== resolved;
    resolved = nextResolved;

    const root = document.documentElement;
    root.setAttribute('data-theme', resolved);
    root.setAttribute('data-theme-preference', preference);
    root.style.colorScheme = resolved;

    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', resolved === 'dark' ? '#0b1120' : '#ffffff');
    }

    buttons.forEach((btn) => {
      if (!btn) {
        return;
      }
      const mode = btn.getAttribute('data-theme-value');
      const isSelected = mode === preference;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    });

    if (cycleButton) {
      const nextIdx = (THEME_CYCLE_ORDER.indexOf(preference) + 1) % THEME_CYCLE_ORDER.length;
      const nextMode = THEME_CYCLE_ORDER[nextIdx];
      cycleButton.innerHTML = THEME_ICONS[preference] || THEME_ICONS.system;
      cycleButton.setAttribute('aria-label', `Theme: ${preference}. Switch to ${nextMode}`);
      cycleButton.title = `Theme: ${preference} (tap for ${nextMode})`;
    }

    if (notify && changed && typeof onResolvedThemeChange === 'function') {
      onResolvedThemeChange(resolved);
    }
  }

  function setPreference(nextPreference) {
    if (!VALID_THEMES.has(nextPreference)) {
      return;
    }
    preference = nextPreference;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch {
      // Ignore storage quota errors
    }
    applyTheme(true);
  }

  buttons.forEach((btn) => {
    if (!btn) {
      return;
    }
    btn.addEventListener('click', () => {
      const value = btn.getAttribute('data-theme-value');
      if (value) {
        setPreference(value);
      }
    });
  });

  if (cycleButton) {
    cycleButton.addEventListener('click', () => {
      const nextIdx = (THEME_CYCLE_ORDER.indexOf(preference) + 1) % THEME_CYCLE_ORDER.length;
      setPreference(THEME_CYCLE_ORDER[nextIdx]);
    });
  }

  if (mediaQuery) {
    const handleMediaChange = () => {
      if (preference === 'system') {
        applyTheme(true);
      }
    };
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleMediaChange);
    } else if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleMediaChange);
    }
  }

  applyTheme(false);

  return {
    getPreference: () => preference,
    getResolved: () => resolved,
    setPreference,
  };
}
