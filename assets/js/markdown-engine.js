/**
 * GitHub-Flavored Markdown rendering engine built on Marked.js, Highlight.js,
 * DOMPurify, and Mermaid. Supports GitHub alerts, task lists, emoji shortcodes,
 * relative URL resolution, strict HTML sanitization, and heading extraction.
 */

import { Marked } from 'marked';
import DOMPurify from 'dompurify';
import hljs from 'highlight.js';
import { isSafeUrl, resolveImageUrl, resolveLinkUrl } from './url-utils.js';

const EMOJI_SHORTCODES = Object.freeze({
  rocket: '🚀',
  sparkles: '✨',
  warning: '⚠️',
  bulb: '💡',
  memo: '📝',
  book: '📖',
  books: '📚',
  bookmark: '🔖',
  bookmark_tabs: '📑',
  white_check_mark: '✅',
  heavy_check_mark: '✔️',
  x: '❌',
  bug: '🐛',
  wrench: '🔧',
  hammer_and_wrench: '🛠️',
  gear: '⚙️',
  package: '📦',
  lock: '🔒',
  unlock: '🔓',
  key: '🔑',
  shield: '🛡️',
  zap: '⚡',
  fire: '🔥',
  star: '⭐',
  tada: '🎉',
  link: '🔗',
  pushpin: '📌',
  clipboard: '📋',
  file_folder: '📁',
  open_file_folder: '📂',
  page_facing_up: '📄',
  computer: '💻',
  desktop_computer: '🖥️',
  iphone: '📱',
  globe_with_meridians: '🌐',
  cloud: '☁️',
  database: '🗄️',
  bar_chart: '📊',
  chart_with_upwards_trend: '📈',
  mag: '🔍',
  bell: '🔔',
  information_source: 'ℹ️',
  question: '❓',
  exclamation: '❗',
  point_right: '👉',
  arrow_right: '➡️',
  checkered_flag: '🏁',
  construction: '🚧',
  art: '🎨',
  recycle: '♻️',
  wastebasket: '🗑️',
  hourglass: '⏳',
  stopwatch: '⏱️',
  calendar: '📅',
  email: '📧',
  busts_in_silhouette: '👥',
  handshake: '🤝',
  heart: '❤️',
  thumbsup: '👍',
  '+1': '👍',
  '-1': '👎',
  100: '💯',
});

const GITHUB_ALERTS = Object.freeze({
  NOTE: { label: 'Note', className: 'md-alert--note', role: 'note' },
  TIP: { label: 'Tip', className: 'md-alert--tip', role: 'note' },
  IMPORTANT: { label: 'Important', className: 'md-alert--important', role: 'note' },
  WARNING: { label: 'Warning', className: 'md-alert--warning', role: 'alert' },
  CAUTION: { label: 'Caution', className: 'md-alert--caution', role: 'alert' },
});

const EMOJI_PATTERN = /:([a-z0-9_+-]+):/gi;

/**
 * Escape HTML special characters safely.
 * @param {string} str
 * @returns {string}
 */
export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Replace common GitHub emoji shortcodes in plain text segments (never inside code).
 * @param {string} text
 * @returns {string}
 */
export function replaceEmojiShortcodes(text) {
  if (typeof text !== 'string' || !text.includes(':')) {
    return text;
  }
  return text.replace(EMOJI_PATTERN, (match, code) => {
    const key = code.toLowerCase();
    return Object.prototype.hasOwnProperty.call(EMOJI_SHORTCODES, key)
      ? EMOJI_SHORTCODES[key]
      : match;
  });
}

/**
 * Convert heading text into a GitHub-style URL slug with duplicate counter tracking.
 * @param {string} text
 * @param {Map<string, number>} slugCounts
 * @returns {string}
 */
export function createHeadingSlug(text, slugCounts) {
  const plain = String(text || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  const base = plain || 'section';
  const count = slugCounts.get(base) ?? 0;
  slugCounts.set(base, count + 1);
  return count === 0 ? base : `${base}-${count}`;
}

/**
 * Strip HTML tags to get clean plain text for headings and search indexing.
 */
function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Build a strict DOMPurify configuration blocking scripts, event handlers, and unsafe tags.
 */
function getPurifyConfig() {
  return {
    USE_PROFILES: { html: true },
    FORBID_TAGS: [
      'script',
      'iframe',
      'object',
      'embed',
      'form',
      'textarea',
      'select',
      'option',
      'style',
      'meta',
      'link',
      'base',
      'applet',
      'noscript',
      'math',
    ],
    FORBID_ATTR: [
      'style',
      'onerror',
      'onload',
      'onclick',
      'onmouseover',
      'onfocus',
      'onblur',
      'formaction',
      'srcdoc',
    ],
    ADD_TAGS: ['details', 'summary', 'input', 'button', 'picture', 'source'],
    ADD_ATTR: [
      'id',
      'class',
      'type',
      'checked',
      'disabled',
      'open',
      'loading',
      'decoding',
      'referrerpolicy',
      'target',
      'rel',
      'role',
      'aria-label',
      'aria-hidden',
      'data-code-copy',
      'data-code-lang',
      'data-mermaid-source',
      'data-heading-level',
      'data-alert-type',
      'align',
      'width',
      'height',
      'colspan',
      'rowspan',
    ],
    ALLOW_DATA_ATTR: false,
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto):|#|\/(?![/]))/i,
  };
}

/**
 * Resolve any raw HTML relative <img src>, <source srcset>, and <a href> elements
 * inside the sanitized HTML fragment while enforcing external link safety and lazy loading.
 */
function postProcessHtml(html, githubConfig) {
  if (typeof DOMParser === 'undefined') {
    return html;
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div id="__md_root__">${html}</div>`, 'text/html');
  const root = doc.getElementById('__md_root__');
  if (!root) {
    return html;
  }

  // Enforce safe task-list inputs only; remove any other <input> elements
  root.querySelectorAll('input').forEach((input) => {
    if (input.getAttribute('type') === 'checkbox') {
      input.setAttribute('disabled', '');
      input.setAttribute('aria-label', input.hasAttribute('checked') ? 'Completed task' : 'Incomplete task');
    } else {
      input.remove();
    }
  });

  // Only permit our explicit code-copy buttons inside rendered README content
  root.querySelectorAll('button').forEach((btn) => {
    if (!btn.hasAttribute('data-code-copy')) {
      btn.remove();
    }
  });

  // Remove promotional repository sign-off tagline from rendered web view
  root.querySelectorAll('sub, p, span, small').forEach((el) => {
    const text = el.textContent || '';
    if (text.includes('Built with clean code') && (text.includes('explore my repositories') || text.includes('drop a ⭐'))) {
      el.remove();
    }
  });

  // Resolve and harden all links
  root.querySelectorAll('a').forEach((anchor) => {
    const rawHref = anchor.getAttribute('href');
    if (!rawHref) {
      return;
    }
    const resolved = resolveLinkUrl(rawHref, githubConfig);
    if (!resolved.href) {
      anchor.removeAttribute('href');
      return;
    }
    anchor.setAttribute('href', resolved.href);
    if (resolved.isExternal) {
      anchor.setAttribute('target', '_blank');
      anchor.setAttribute('rel', 'noopener noreferrer nofollow');
    } else {
      anchor.removeAttribute('target');
      anchor.removeAttribute('rel');
    }
  });

  // Resolve and harden all images
  root.querySelectorAll('img').forEach((img) => {
    const rawSrc = img.getAttribute('src');
    if (!rawSrc) {
      img.remove();
      return;
    }
    const resolvedSrc = resolveImageUrl(rawSrc, githubConfig);
    if (!resolvedSrc) {
      img.remove();
      return;
    }
    img.setAttribute('src', resolvedSrc);
    img.setAttribute('loading', 'lazy');
    img.setAttribute('decoding', 'async');
    img.setAttribute('referrerpolicy', 'no-referrer');
    if (!img.hasAttribute('alt')) {
      img.setAttribute('alt', 'Documentation visual');
    }
  });

  // Resolve <picture><source srcset> safely
  root.querySelectorAll('source[srcset]').forEach((source) => {
    const rawSrcset = source.getAttribute('srcset') || '';
    const firstCandidate = rawSrcset.split(',')[0]?.trim().split(/\s+/)[0] || '';
    const resolved = resolveImageUrl(firstCandidate, githubConfig);
    if (resolved) {
      source.setAttribute('srcset', resolved);
    } else {
      source.remove();
    }
  });

  // Wrap any raw HTML tables that weren't wrapped by Marked's table renderer
  root.querySelectorAll('table').forEach((table) => {
    if (!table.parentElement?.classList.contains('md-table-wrap')) {
      const wrapper = doc.createElement('div');
      wrapper.className = 'md-table-wrap';
      table.parentNode?.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    }
  });

  return root.innerHTML;
}

/**
 * Strip promotional repository signature from rendered document view to keep web presentation clean.
 * @param {string} text
 * @returns {string}
 */
export function stripPromotionalSignature(text) {
  if (typeof text !== 'string') {
    return '';
  }
  return text
    .replace(/<sub[^>]*>[^<]*Built with clean code[^<]*<\/sub>/gi, '')
    .replace(/Built with clean code, passion &amp; curiosity — feel free to explore my repositories or drop a ⭐ if you find something useful!?/gi, '')
    .replace(/Built with clean code, passion & curiosity — feel free to explore my repositories or drop a ⭐ if you find something useful!?/gi, '');
}

/**
 * Render GitHub README Markdown into sanitized HTML and extract heading metadata.
 * @param {string} markdown
 * @param {{ owner: string, repository: string, branch: string, readmePath?: string }} githubConfig
 * @param {{ purify?: typeof DOMPurify }} [options]
 * @returns {{ html: string, headings: Array<{ id: string, text: string, level: number }>, hasMermaid: boolean, wordCount: number }}
 */
export function renderMarkdown(markdown, githubConfig, options = {}) {
  const source = stripPromotionalSignature(typeof markdown === 'string' ? markdown : '');
  const headings = [];
  const slugCounts = new Map();
  let hasMermaid = false;

  const marked = new Marked({
    gfm: true,
    breaks: false,
    pedantic: false,
  });

  const renderer = {
    heading({ tokens, depth }) {
      const innerHtml = this.parser.parseInline(tokens);
      const plainText = stripHtml(innerHtml);
      const id = createHeadingSlug(plainText, slugCounts);
      headings.push({
        id,
        text: plainText,
        level: depth,
      });

      return `<h${depth} id="${escapeHtml(id)}" data-heading-level="${depth}" class="md-heading md-heading--${depth}">` +
        `<a class="md-heading-anchor" href="#${escapeHtml(id)}" aria-label="Link to ${escapeHtml(plainText)}">#</a>` +
        `<span class="md-heading-text">${innerHtml}</span>` +
        `</h${depth}>\n`;
    },

    code({ text, lang }) {
      const rawLang = (lang || '').trim().split(/\s+/)[0].toLowerCase();

      if (rawLang === 'mermaid') {
        hasMermaid = true;
        return `<div class="md-mermaid-block" data-mermaid-source="${escapeHtml(text)}">` +
          `<div class="md-mermaid-loading">Rendering diagram...</div>` +
          `</div>\n`;
      }

      let highlighted = '';
      let displayLang = rawLang || 'text';

      try {
        if (rawLang && hljs.getLanguage(rawLang)) {
          highlighted = hljs.highlight(text, { language: rawLang, ignoreIllegals: true }).value;
        } else if (text.trim().length > 0 && rawLang !== 'text' && rawLang !== 'plain' && rawLang !== 'txt') {
          const auto = hljs.highlightAuto(text);
          highlighted = auto.value;
          displayLang = rawLang || auto.language || 'text';
        } else {
          highlighted = escapeHtml(text);
        }
      } catch {
        highlighted = escapeHtml(text);
      }

      return `<div class="md-code-block" data-code-lang="${escapeHtml(displayLang)}">` +
        `<div class="md-code-header">` +
        `<span class="md-code-lang">${escapeHtml(displayLang)}</span>` +
        `<button type="button" class="md-code-copy" data-code-copy="true" aria-label="Copy code block">Copy</button>` +
        `</div>` +
        `<pre><code class="hljs language-${escapeHtml(displayLang)}">${highlighted}</code></pre>` +
        `</div>\n`;
    },

    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      const resolved = resolveLinkUrl(href || '', githubConfig);
      if (!resolved.href) {
        return text;
      }
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
      const externalAttrs = resolved.isExternal ? ' target="_blank" rel="noopener noreferrer nofollow"' : '';
      return `<a href="${escapeHtml(resolved.href)}"${titleAttr}${externalAttrs}>${text}</a>`;
    },

    image({ href, title, text }) {
      const resolved = resolveImageUrl(href || '', githubConfig);
      if (!resolved) {
        return '';
      }
      const altAttr = escapeHtml(text || 'Documentation image');
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
      return `<img src="${escapeHtml(resolved)}" alt="${altAttr}"${titleAttr} loading="lazy" decoding="async" referrerpolicy="no-referrer" />`;
    },

    table(token) {
      let headerCells = '';
      for (let i = 0; i < token.header.length; i += 1) {
        const cell = token.header[i];
        const align = token.align[i];
        const alignAttr = align ? ` align="${escapeHtml(align)}"` : '';
        headerCells += `<th${alignAttr}>${this.parser.parseInline(cell.tokens)}</th>`;
      }

      let bodyRows = '';
      for (const row of token.rows) {
        let cells = '';
        for (let i = 0; i < row.length; i += 1) {
          const cell = row[i];
          const align = token.align[i];
          const alignAttr = align ? ` align="${escapeHtml(align)}"` : '';
          cells += `<td${alignAttr}>${this.parser.parseInline(cell.tokens)}</td>`;
        }
        bodyRows += `<tr>${cells}</tr>`;
      }

      return `<div class="md-table-wrap"><table><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></div>\n`;
    },

    blockquote({ tokens }) {
      const inner = this.parser.parse(tokens);
      const alertMatch = /^\s*<p>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(?:<br\s*\/?>|\n)?([\s\S]*)/i.exec(inner);

      if (alertMatch) {
        const typeKey = alertMatch[1].toUpperCase();
        const alertMeta = GITHUB_ALERTS[typeKey] || GITHUB_ALERTS.NOTE;
        const remainder = alertMatch[2].trim();
        const bodyHtml = remainder.startsWith('</p>')
          ? remainder.slice(4).trim()
          : `<p>${remainder}`;

        return `<div class="md-alert ${alertMeta.className}" data-alert-type="${typeKey.toLowerCase()}" role="${alertMeta.role}">` +
          `<div class="md-alert-title">${escapeHtml(alertMeta.label)}</div>` +
          `<div class="md-alert-body">${bodyHtml}</div>` +
          `</div>\n`;
      }

      return `<blockquote>${inner}</blockquote>\n`;
    },

    text(token) {
      if (token.tokens) {
        return this.parser.parseInline(token.tokens);
      }
      return replaceEmojiShortcodes(escapeHtml(token.text));
    },
  };

  marked.use({ renderer });

  const rawHtml = marked.parse(source);
  const purify = options.purify || DOMPurify;
  const sanitized = typeof purify?.sanitize === 'function'
    ? String(purify.sanitize(rawHtml, getPurifyConfig()))
    : String(rawHtml);

  const finalHtml = postProcessHtml(sanitized, githubConfig);
  const plainWordText = stripHtml(finalHtml);
  const wordCount = plainWordText ? plainWordText.split(/\s+/).filter(Boolean).length : 0;

  return {
    html: finalHtml,
    headings,
    hasMermaid,
    wordCount,
  };
}

let mermaidModulePromise = null;

/**
 * Lazily load and render Mermaid diagrams inside a container using strict security level.
 * @param {HTMLElement} container
 * @param {'light' | 'dark'} resolvedTheme
 */
export async function renderMermaidDiagrams(container, resolvedTheme = 'light') {
  const blocks = container.querySelectorAll('.md-mermaid-block[data-mermaid-source]');
  if (blocks.length === 0) {
    return;
  }

  let mermaid;
  try {
    if (!mermaidModulePromise) {
      mermaidModulePromise = import('mermaid').then((mod) => mod.default || mod);
    }
    mermaid = await mermaidModulePromise;
  } catch {
    blocks.forEach((block) => renderMermaidFallback(block));
    return;
  }

  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: resolvedTheme === 'dark' ? 'dark' : 'neutral',
    fontFamily: 'DM Sans, system-ui, sans-serif',
  });

  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    const source = block.getAttribute('data-mermaid-source') || '';
    if (!source.trim()) {
      continue;
    }

    const diagramId = `tufaful-mermaid-${Date.now()}-${i}`;
    try {
      const { svg } = await mermaid.render(diagramId, source);
      const cleanSvg = DOMPurify.sanitize(svg, {
        USE_PROFILES: { svg: true, svgFilters: true },
        FORBID_TAGS: ['script', 'foreignObject'],
        FORBID_ATTR: ['onerror', 'onload', 'onclick'],
      });
      block.innerHTML = cleanSvg;
      block.classList.add('md-mermaid-rendered');
    } catch {
      renderMermaidFallback(block);
    }
  }
}

/**
 * Render safe plain-text source fallback if Mermaid cannot parse a diagram.
 * @param {Element} block
 */
function renderMermaidFallback(block) {
  const source = block.getAttribute('data-mermaid-source') || '';
  block.textContent = '';

  const note = document.createElement('div');
  note.className = 'md-mermaid-fallback-label';
  note.textContent = 'Mermaid diagram source';

  const pre = document.createElement('pre');
  const code = document.createElement('code');
  code.textContent = source;
  pre.appendChild(code);

  block.appendChild(note);
  block.appendChild(pre);
}

/**
 * Validate whether a URL is safe for external links (re-exported for convenience in tests).
 */
export { isSafeUrl };
