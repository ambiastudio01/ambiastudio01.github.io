import { marked } from 'marked';
import DOMPurify from 'dompurify';

function isRelativeUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('#')) return false;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return false;
  if (trimmed.startsWith('//')) return false;
  return true;
}

/**
 * Generates GitHub-compatible heading anchor IDs (e.g.,
 * "Technology & Capability Matrix" -> "technology--capability-matrix").
 */
function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s/g, '-');
}

export function renderSafeReadmeHtml(
  markdown: string,
  owner: string,
  repoName: string,
  branch = 'main'
): string {
  const rawHtml = marked.parse(markdown, { async: false, gfm: true, breaks: false });
  const sanitized = DOMPurify.sanitize(typeof rawHtml === 'string' ? rawHtml : '', {
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'textarea', 'button', 'style'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'style'],
  });

  if (typeof DOMParser === 'undefined') {
    return sanitized;
  }

  const doc = new DOMParser().parseFromString(sanitized, 'text/html');
  const rawBase = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/${encodeURIComponent(branch)}/`;
  const blobBase = `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/blob/${encodeURIComponent(branch)}/`;

  // Assign deterministic GitHub-style IDs so in-README quick-nav links (#about-me, etc.) jump properly
  const usedIds = new Map<string, number>();
  doc.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((heading) => {
    if (heading.getAttribute('id')) return;
    const base = slugifyHeading(heading.textContent || '');
    if (!base) return;
    const count = usedIds.get(base) || 0;
    usedIds.set(base, count + 1);
    heading.setAttribute('id', count === 0 ? base : `${base}-${count}`);
    heading.classList.add('scroll-mt-24');
  });

  doc.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src');
    if (src && isRelativeUrl(src)) {
      img.setAttribute('src', new URL(src.replace(/^\.\//, ''), rawBase).toString());
    }
    img.setAttribute('referrerpolicy', 'no-referrer');
    img.setAttribute('loading', 'lazy');
  });

  doc.querySelectorAll('a').forEach((anchor) => {
    const href = anchor.getAttribute('href');
    if (!href) return;
    if (isRelativeUrl(href)) {
      anchor.setAttribute('href', new URL(href.replace(/^\.\//, ''), blobBase).toString());
    }
    if (!href.startsWith('#')) {
      anchor.setAttribute('target', '_blank');
      anchor.setAttribute('rel', 'noopener noreferrer');
    }
  });

  return doc.body.innerHTML;
}
