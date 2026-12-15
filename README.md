# Tufaful Documentation

A lightweight, production-ready **Dynamic GitHub README Documentation Website** built with pure HTML5, CSS3, and Vanilla JavaScript ES Modules for GitHub Pages (`https://tufaful.github.io/`).

It fetches live Markdown documentation from any public GitHub repository via the public GitHub REST API, sanitizes and renders it into a GitBook-inspired three-column documentation interface, and keeps content fresh automatically with ETag/SHA validation and offline browser caching.

## Features

- **Zero Framework Runtime**: Pure HTML5, CSS3, and Vanilla ES Modules bundled into static files via Vite with pinned library versions (`marked`, `dompurify`, `highlight.js`, `mermaid`). No backend, database, or cloud runtime required.
- **Dynamic Public Repository Discovery**: Defaults to the `tufaful/tufaful` GitHub profile README and dynamically fetches all public repositories under `tufaful` in the **GitHub README Source** picker (always pinning `tufaful` first and auto-listing newly published public repositories with one-click switching).
- **GitHub REST API Integration**: Repository validation, UTF-8 Base64 decoding, conditional `If-None-Match` (ETag) requests, SHA comparison, request deduplication, rate-limit handling, and large-file raw fallback.
- **Full GitHub-Flavored Markdown**: H1–H6 headings with anchor links and GitHub double-hyphen slug support, responsive tables, Highlight.js syntax highlighting with Copy buttons, GitHub Alerts (`NOTE`, `TIP`, `IMPORTANT`, `WARNING`, `CAUTION`), task lists, emoji shortcodes, safe HTML & alignment (`align="center"`), badges/banners, Mermaid diagrams, and relative image/link resolution.
- **Desktop & Mobile Optimized UI**: Three-column GitBook-inspired desktop workspace (adaptive collapsible left navigation tree, centered reading pane with top reading progress bar and previous/next pagination, sticky right Table of Contents, and floating Back-to-Top button) plus a clutter-free mobile layout with a slide-over navigation drawer, inline collapsible "On this page" TOC, and single-tap theme cycling.
- **Client-Side Search**: Instant keyboard-accessible search (`Ctrl+K` / `⌘K` / `/`) with highlighted snippets and jump-to-heading navigation.
- **Theme System**: Light, Dark, and System theme modes with persistent preference and WCAG AA contrast.
- **Resilient Caching & Updates**: 5-minute background refresh, manual refresh, browser `localStorage` caching (for both README content and the public repository list), and offline fallback that preserves working documentation when the GitHub API is temporarily unreachable.

## Project Structure

```text
.
├── index.html                      # Semantic HTML5 shell with strict CSP
├── config/
│   └── site.config.json            # External site & GitHub README configuration
├── assets/
│   ├── css/
│   │   ├── tokens.css              # Design tokens, typography & dual-theme variables
│   │   ├── layout.css              # 3-column layout, header, sidebars, modals & responsive rules
│   │   └── markdown.css            # Markdown prose, tables, alerts, code & Mermaid styling
│   ├── js/
│   │   ├── main.js                 # App orchestrator & background refresh lifecycle
│   │   ├── config.js               # Config loader, validation & runtime overrides
│   │   ├── github-api.js           # Public GitHub REST API client
│   │   ├── cache.js                # localStorage cache with TTL & offline fallback
│   │   ├── url-utils.js            # Safe URL validation & relative asset/link resolver
│   │   ├── markdown-engine.js      # Marked.js + DOMPurify + Highlight.js + Mermaid
│   │   ├── navigation.js           # Sidebar hierarchy, TOC, scroll-spy & pagination
│   │   ├── search.js               # Client-side search index & modal controller
│   │   ├── theme.js                # Light / Dark / System theme engine
│   │   └── ui.js                   # Copy buttons, image fallbacks, notices & source dialog
│   └── icons/                      # SVG favicon and manifest icons
├── tests/
│   └── run-tests.mjs               # Automated verification test suite
├── .github/workflows/deploy.yml    # GitHub Pages automated deployment workflow
├── manifest.webmanifest            # Web App Manifest
├── robots.txt                      # Search crawler directives
└── .nojekyll                       # Disables Jekyll processing on GitHub Pages
```

## Configuring the README Source

Edit `config/site.config.json` without touching any engine code:

```json
{
  "siteTitle": "Tufaful Documentation",
  "siteDescription": "Dynamic GitHub README documentation portal for tufaful.github.io",
  "siteUrl": "https://tufaful.github.io/",
  "defaultTheme": "system",
  "github": {
    "owner": "tufaful",
    "repository": "tufaful",
    "branch": "main",
    "readmePath": "README.md"
  },
  "refresh": {
    "enabled": true,
    "intervalMs": 300000
  },
  "cache": {
    "ttlMs": 300000,
    "maxOfflineAgeMs": 604800000
  }
}
```

You can switch repositories dynamically with a single click using the repository button in the header (or the **Switch** button in the sidebar)—it automatically loads all public repositories under `tufaful` with **`tufaful`** pinned first. You can also deep-link to any repository via URL query parameters:

```text
https://tufaful.github.io/?owner=tufaful&repo=AttendGate&branch=main&path=README.md
```

## Local Development & Testing

```bash
# Install dependencies
npm install

# Run local development server (port 3000)
npm run dev

# Run automated unit and live GitHub API tests
npm test

# Build static production output into dist/
npm run build
```

## Deploying to GitHub Pages (`tufaful/tufaful.github.io`)

1. Create a public GitHub repository named exactly **`tufaful.github.io`** under the `tufaful` account.
2. Connect this project in Google AI Studio (or via Git CLI) and push the codebase to the `main` branch.
3. Open **Repository Settings → Pages** on GitHub.
4. Under **Build and deployment → Source**, select **GitHub Actions**.
5. Pushing to `main` (or running the **Deploy Tufaful Documentation to GitHub Pages** workflow manually) will automatically test, build `dist/`, and publish your site to `https://tufaful.github.io/`.

## Maintenance Guidelines

- Keep `tufaful/tufaful.github.io` as the production source of truth.
- Update `config/site.config.json` when changing the default documentation repository.
- Review diffs and run `npm test && npm run build` before committing changes.
- Never place GitHub personal access tokens or private credentials in any public file.
