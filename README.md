# 🚀 Dynamic GitHub README Documentation Website

<div align="center">

[![GitHub Pages Deployment](https://github.com/tufaful/tufaful.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/tufaful/tufaful.github.io/actions/workflows/deploy.yml)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)
[![Vanilla JS ES Modules](https://img.shields.io/badge/Tech-Vanilla%20ES%20Modules-yellow.svg)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
[![GitBook Inspired](https://img.shields.io/badge/Design-GitBook%20Inspired-purple.svg)](https://gitbook.com)

A lightning-fast, zero-backend, GitBook-inspired **Dynamic GitHub README Documentation Website** designed to transform your GitHub profile README into a beautifully organized, professional main portfolio home page on **GitHub Pages**.

[Live Demo](https://tufaful.github.io/) · [Installation Guide](INSTALL.md) · [Report Bug / Request Feature](https://github.com/tufaful/tufaful.github.io/issues)

</div>

---

## ✨ Overview

This repository is a fully self-contained, production-ready documentation engine that elegantly structures and showcases your GitHub profile README (`username/username`) as your main portfolio web page with a professional 3-column GitBook layout.

Best of all: **Anyone can fork this repository, deploy it to `yourusername.github.io`, and instantly display their GitHub profile README as a polished portfolio website in under 1 minute with zero code modifications!** See the [Installation Guide](INSTALL.md) for step-by-step instructions.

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

## 📦 Installation & Deployment

Step-by-step GitHub Pages deployment, fork instructions, advanced configuration (`site.config.json`), local development, and security/performance details are available in **[INSTALL.md](INSTALL.md)**.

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
├── INSTALL.md                      # Step-by-step GitHub Pages & local setup guide
├── LICENSE                         # GNU General Public License v3.0
├── tests/
│   └── run-tests.mjs               # Automated test suite (25/25 verification tests)
└── .github/
    └── workflows/
        └── deploy.yml              # Automated GitHub Pages deployment workflow
```

---

## 📜 License

Distributed under the **GNU General Public License v3.0 (GPL-3.0)**. See [LICENSE](LICENSE) for details.

Copyright (c) 2026 **Tufaful Ambia** ([@tufaful](https://github.com/tufaful)).

---

<div align="center">

<sub>Built with clean code, passion &amp; curiosity — feel free to explore my repositories or drop a ⭐ if you find something useful!</sub>

</div>

