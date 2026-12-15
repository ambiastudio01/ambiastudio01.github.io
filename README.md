# 🚀 Dynamic GitHub README Documentation Website

<div align="center">

[![GitHub Pages Deployment](https://github.com/tufaful/tufaful.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/tufaful/tufaful.github.io/actions/workflows/deploy.yml)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![Vanilla JS ES Modules](https://img.shields.io/badge/Tech-Vanilla%20ES%20Modules-yellow.svg)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
[![GitBook Inspired](https://img.shields.io/badge/Design-GitBook%20Inspired-purple.svg)](https://gitbook.com)

A lightning-fast, zero-backend, GitBook-inspired **Dynamic GitHub README Documentation Website** designed for **GitHub Pages**.

[Live Demo](https://tufaful.github.io/) · [Report Bug / Request Feature](https://github.com/tufaful/tufaful.github.io/issues)

</div>

---

## ✨ Overview

This repository is a fully self-contained, production-ready documentation engine that transforms any public GitHub profile (`username/username`) or repository (`username/repository`) into a professional multi-column documentation portal. 

Best of all: **Anyone can fork this repository, rename it to `yourusername.github.io`, and deploy their own profile documentation website in under 1 minute with zero code modifications!**

---

## 🌟 Key Features

- **⚡ Zero Framework Runtime**: Built entirely with pure HTML5, CSS3, and Vanilla JavaScript ES Modules (zero React, Vue, Angular, or Node.js backend runtime required). Bundled efficiently via Vite into static files ready for GitHub Pages.
- **🪄 Auto-Profile Detection**: Automatically detects the GitHub owner/username from your `.github.io` domain name (`username.github.io`), instantly loading your profile README and repositories out of the box.
- **🗂️ Dynamic Repository Picker**: One-click repository switcher in the header and sidebar that dynamically fetches all public repositories under your account, automatically pinning your profile repository (`username`) first and auto-discovering newly published public repositories.
- **🐙 Full GitHub-Flavored Markdown (GFM)**:
  - H1–H6 headings with anchor links and GitHub double-hyphen slug fallback (`#libraries--tech-stack`).
  - GitHub-style Alerts (`[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`).
  - Syntax highlighting via **Highlight.js** with instant **Copy** buttons.
  - **Mermaid diagrams** rendered securely with strict security isolation.
  - Responsive tables, task lists, emoji shortcodes (`:rocket:`, `:sparkles:`, etc.), and HTML alignment support (`align="center"`).
- **🖥️ Three-Column GitBook UI**:
  - **Left Sidebar**: Collapsible hierarchical navigation tree generated from headings.
  - **Center Pane**: Centered reading pane with top reading progress bar, non-blocking status notices, and Previous/Next section pagination.
  - **Right Sidebar**: Sticky "On this page" Table of Contents with active scroll-spy, reading time estimate, and "Edit this page on GitHub" link.
  - **Mobile Drawer**: Fully responsive touch-friendly navigation drawer with a mobile utility footer (Refresh, GitHub link, and single-tap theme switcher).
- **🔍 Keyboard-Accessible Search**: Instant documentation search (`Ctrl+K` / `⌘K` / `/`) indexing all headings and paragraphs with highlighted term snippets and jump-to-heading navigation.
- **🌓 Persistent Theme Engine**: Light, Dark, and System theme modes with automatic OS preference synchronization and WCAG AA contrast compliance.
- **🛡️ Resilient Caching & Offline Fallback**: 5-minute background refresh, conditional HTTP requests (`304 Not Modified` via ETag/SHA comparison), `localStorage` caching, and offline fallback that preserves working documentation when GitHub API requests are temporarily unreachable.

---

## 🚀 Quick Setup: Deploy Your Own Profile Website in 1 Minute

Want to showcase your own GitHub profile and repositories using this GitBook engine? Follow these simple steps:

### Step 1: Create Your GitHub Pages Repository
1. Go to GitHub and create a new **Public** repository named exactly **`yourusername.github.io`** (replace `yourusername` with your actual GitHub username).
2. Do not initialize with a README (keep it completely empty).

### Step 2: Copy or Fork the Code
You can either Fork directly or clone into your repository:

**Option A (GitHub Fork):**
1. Click the **Fork** button at the top right of this repository.
2. Set the repository name to **`yourusername.github.io`** and create the fork.
3. Go to the **Actions** tab and click **"I understand my workflows, go ahead and enable them"**.

**Option B (Git CLI):**
```bash
git clone https://github.com/tufaful/tufaful.github.io.git
cd tufaful.github.io
git remote set-url origin https://github.com/yourusername/yourusername.github.io.git
git push -u origin main
```

### Step 3: Enable GitHub Pages via Actions
1. Open your repository on GitHub and navigate to **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Under **Actions**, run the deployment workflow (or push any commit to `main`).

🎉 **That's it!** Visit `https://yourusername.github.io/` to see your professional documentation portal live. The engine automatically detects your username, adapts the site title and footer attribution, and renders your profile README without requiring any code edits!

---

## ⚙️ Advanced Configuration (`site.config.json`)

To customize site title, description, default theme, or refresh intervals without touching core engine code, edit `/config/site.config.json`:

```json
{
  "siteTitle": "Your Name Documentation",
  "siteDescription": "Dynamic GitHub README documentation portal",
  "siteUrl": "https://yourusername.github.io/",
  "defaultTheme": "system",
  "github": {
    "owner": "yourusername",
    "repository": "yourusername",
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
  },
  "features": {
    "allowRuntimeRepoSwitch": true,
    "enableMermaid": true,
    "showLastUpdated": true
  }
}
```

You can also deep-link to any specific repository or branch at runtime using URL query parameters:
```text
https://yourusername.github.io/?owner=yourusername&repo=ProjectName&branch=main&path=README.md
```

---

## 🛠️ Local Development & Testing

```bash
# Install dependencies
npm install

# Run local development server on port 3000
npm run dev

# Run automated verification test suite (unit + live GitHub API checks)
npm test

# Build static production bundle into dist/
npm run build
```

---

## 📂 Project Structure

```text
.
├── index.html                      # Semantic HTML5 shell with strict CSP
├── 404.html                        # GitHub Pages SPA routing fallback
├── config/
│   └── site.config.json            # External site configuration
├── assets/
│   ├── css/
│   │   ├── tokens.css              # Design tokens & dual-theme variables
│   │   ├── layout.css              # Three-column layout, header, sidebars & responsive rules
│   │   └── markdown.css            # GFM prose, tables, alerts, code highlighting & Mermaid
│   └── js/
│       ├── main.js                 # Application orchestrator & background refresh lifecycle
│       ├── config.js               # Auto-profile detection, config loader & URL query overrides
│       ├── github-api.js           # GitHub REST & Search API client with multi-tier fallbacks
│       ├── cache.js                # localStorage cache manager with TTL & offline fallback
│       ├── url-utils.js            # Safe URL validation & relative asset/link resolver
│       ├── markdown-engine.js      # Marked.js + DOMPurify + Highlight.js + Mermaid engine
│       ├── navigation.js           # Hierarchical sidebar, Table of Contents, scroll-spy & pagination
│       ├── search.js               # Client-side search engine & accessible search modal
│       ├── theme.js                # Light / Dark / System theme engine
│       └── ui.js                   # Copy buttons, image fallbacks, notices & repository picker
├── tests/
│   └── run-tests.mjs               # Automated test suite (22/22 verification tests)
└── .github/
    └── workflows/
        └── deploy.yml              # Automated GitHub Pages deployment workflow
```

---

## 🛡️ Security & Performance

- **🔒 Strict Content Security Policy (CSP)**: Blocks inline script execution and unauthorized external domains.
- **🧼 Strict DOM Sanitization**: All incoming Markdown content is sanitized using **DOMPurify** with a strict profile preventing XSS injection.
- **⚡ Zero Vulnerabilities**: Regularly audited dependencies with zero vulnerabilities.
- **📱 Mobile-First Ergonomics**: Designed for 320px smartphones up to 4K widescreen displays with smooth 60fps scrolling and touch-optimized navigation drawers.

---

## 📜 License

Distributed under the **Apache-2.0 License**. See [LICENSE](LICENSE) for details.

---

<div align="center">

<sub>Built with clean code, passion &amp; curiosity — feel free to explore my repositories or drop a ⭐ if you find something useful!</sub>

</div>

