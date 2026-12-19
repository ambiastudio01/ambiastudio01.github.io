# MD Tufaful Ambia — Developer Portfolio (`tufaful.github.io`)

<div align="center">

[![GitHub Pages Deployment](https://github.com/tufaful/tufaful.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/tufaful/tufaful.github.io/actions/workflows/deploy.yml)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

A modern, GitHub-synced engineering portfolio built with **React**, **TypeScript**, **Vite**, and **Tailwind CSS** — showcasing offline-first Android applications, retail ERP systems, and full-stack web projects directly from live GitHub data.

[Live Site](https://tufaful.github.io/) · [GitHub Profile](https://github.com/tufaful) · [Report Issue](https://github.com/tufaful/tufaful.github.io/issues)

</div>

---

## Overview

`tufaful.github.io` is a static single-page portfolio that automatically pulls profile metadata, public repositories, language byte breakdowns, releases, commits, and recent activity from the GitHub REST API and `raw.githubusercontent.com`. It deploys to **GitHub Pages** with zero backend server required.

---

## Key Features

- **Zero-Config Owner Auto-Detection**:
  - Fork or copy this repository to `<username>.github.io` and deploy with **zero code changes**.
  - Resolves the active GitHub account automatically in priority order: `?owner=<user>` / `?user=<user>` query param → `<username>.github.io` hostname → `VITE_GITHUB_OWNER` build env (auto-injected by GitHub Actions `${{ github.repository_owner }}`, covering custom domains) → default `tufaful` fallback for local dev.
- **Dynamic Project Bento Grid**:
  - Automatically fetches public repositories for the detected GitHub owner, filtering out forks, archived/disabled repos, the profile repository, scratch/test repos, and entries with short descriptions (`< 10` characters).
  - Adaptive asymmetric Bento layout that adjusts cleanly to repository count and active filters.
- **Instant Search, Multi-Language Filtering & Sorting**:
  - Keyboard-accessible search (`Ctrl+K` / `⌘K`) matching repository name, description, primary and secondary languages, and topics.
  - Language filter tabs aggregated from GitHub per-repository language byte counts (with primary-language fallback).
  - Sort by **Most starred**, **Recently updated**, or **Alphabetical**.
- **Interactive Repository Inspector Modal**:
  - Shareable deep-link URLs via hash routing (`#/repo/<name>`) with browser back-button support and `Escape` to close.
  - Full color-coded language breakdown bar plus star/fork counts, last updated date, Live Demo link, and GitHub link.
  - Three tabs: **README** (fetched live from `raw.githubusercontent.com` with `main`/`master` fallback), **Releases & APKs** (with asset sizes, download counts, and direct links), and **Recent Commits**.
- **Bento Grid / Profile README Switcher**:
  - Toggle between the interactive project grid and the live rendered `<owner>/<owner>` profile `README.md`.
  - GitHub-Flavored Markdown (GFM) parsed via **marked** and sanitized with **DOMPurify**, with relative image/link resolution and GitHub-compatible heading anchor IDs.
- **Recent Public Activity Feed**:
  - Chronological timeline of the latest published releases, newly created repositories, and code pushes (deduplicated per repository, event type, and day).
- **Resilient Caching & Offline Fallback**:
  - 30-minute `localStorage` caches (plus in-memory caches) for portfolio snapshot, aggregated languages, and per-repo details.
  - Handles partial API responses and HTTP 403/429 rate limits gracefully with reset countdowns and a bundled offline snapshot (`src/data/fallbackSnapshot.ts`).
  - Live README reads go through `raw.githubusercontent.com`, avoiding GitHub's 60 req/hr unauthenticated REST API limit.
- **Dark / Light Theme & Accessibility**:
  - Persistent Dark (default) and Light modes stored in `localStorage`.
  - Semantic HTML, keyboard navigation, responsive mobile drawer, and `prefers-reduced-motion` support.
- **Automated README Updater Script & Workflow**:
  - Includes `scripts/update-readme.mjs`, `scripts/update-readme-core.mjs`, and `.github/workflows/update-readme.yml` (scheduled every 6 hours + manual trigger) to update marker-delimited sections (`AUTO-PROJECTS`, `AUTO-ACTIVITY`, `AUTO-UPDATED`) from live GitHub data.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| UI & Framework | React 19, TypeScript 7 |
| Styling & Typography | Tailwind CSS v4 (`@tailwindcss/vite`), Bricolage Grotesque, Plus Jakarta Sans, IBM Plex Mono |
| Icons | Lucide React |
| Markdown & Security | `marked`, `DOMPurify` |
| Build & Hosting | Vite 8, GitHub Actions, GitHub Pages |

---

## Getting Started

### Prerequisites

- **Node.js 22+** (matching the GitHub Actions workflow)
- **npm**

### Local Development

```bash
# Install dependencies
npm install --legacy-peer-deps

# Start the development server on http://localhost:3000
npm run dev
```

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server on port `3000` (`0.0.0.0`) |
| `npm run build` | Build static production bundle into `dist/` (writes `.nojekyll` and copies `src/assets`) |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `node --test scripts/update-readme-core.test.mjs` | Run unit tests for the README updater core logic |
| `npx tsx --test src/utils/githubOwner.test.ts` | Run unit tests for dynamic GitHub owner auto-detection |
| `npx tsx --test src/utils/githubLogic.test.ts` | Run unit tests for repository filtering, sorting, language aggregation, and formatting |

### Zero-Config Auto-Detection

No manual edits are required when deploying a fork or copy. The active GitHub owner is resolved in this order:

1. **URL query override** — `?owner=<username>` or `?user=<username>` (validated against GitHub username rules)
2. **Hostname detection** — automatically extracts `<username>` from `<username>.github.io`
3. **Build-time env (`VITE_GITHUB_OWNER`)** — auto-populated from `${{ github.repository_owner }}` in `.github/workflows/deploy.yml` (so custom domains work automatically too)
4. **Local dev fallback** — defaults to `tufaful` (in `src/utils/githubOwner.ts`)

Profile name, browser `<title>` / meta description, email (`mailto:` when public on GitHub), avatar initials, site domain link, cache keys, and fallback data all adapt automatically to the detected owner.

- **Dynamic README Updater**: Run manually with:
  ```bash
  GITHUB_OWNER=<username> README_PATH=README.md node scripts/update-readme.mjs
  ```
  In GitHub Actions, `.github/workflows/update-readme.yml` automatically uses `${{ github.repository_owner }}` and skips cleanly if the target `README.md` does not include `AUTO-PROJECTS` markers. Pass an optional `GITHUB_TOKEN` to avoid API rate limits and `--force-timestamp` to update the timestamp even when content is unchanged.

---

## Deployment

Deployment to **GitHub Pages** is automated via `.github/workflows/deploy.yml`:

1. Triggered on every push to `main` or manually via `workflow_dispatch`.
2. Installs dependencies with `npm install --legacy-peer-deps` on Node.js 22.
3. Builds `./dist` via `npm run build` (generating `.nojekyll` and copying unbundled assets from `src/assets`).
4. Uploads and deploys `./dist` using `actions/upload-pages-artifact` and `actions/deploy-pages`.

To host your own copy (zero code changes required):
1. Fork or copy this repository to `<username>.github.io`.
2. Enable **GitHub Pages** with **GitHub Actions** as the source in repository settings.
3. Push to `main` (or trigger the deploy workflow manually) — your profile, repositories, activity, and `username.github.io` metadata are configured automatically!

---

## Project Structure

```text
.
├── .github/
│   └── workflows/
│       ├── deploy.yml                 # Automated GitHub Pages build & deploy workflow
│       └── update-readme.yml          # Scheduled (every 6h) GitHub README updater workflow
├── index.html                         # HTML shell, SEO/OpenGraph metadata & Google Fonts
├── metadata.json                      # App metadata
├── package.json                       # Dependencies & npm scripts
├── tsconfig.json                      # TypeScript configuration
├── vite.config.ts                     # Vite build config, fork meta rewrite, .nojekyll & code splitting
├── scripts/
│   ├── update-readme.mjs              # CLI script to fetch GitHub data & update marked README blocks
│   ├── update-readme-core.mjs         # Pure formatting, filtering, sanitization & marker utilities
│   └── update-readme-core.test.mjs    # Unit tests for update-readme-core
└── src/
    ├── main.tsx                       # React entry point
    ├── App.tsx                        # App state, theme sync, hash routing & ⌘K shortcut
    ├── index.css                      # Tailwind v4 theme tokens & .readme-prose styles
    ├── assets/images/                 # Hero studio image
    ├── components/
    │   ├── TopBar.tsx                 # Sticky header, navigation links & mobile drawer
    │   ├── HeroSection.tsx            # Editorial hero synced with GitHub profile bio
    │   ├── ProjectBento.tsx           # Search, sort, language tabs, view toggle & Bento grid
    │   ├── ProfileReadmeView.tsx      # Live rendered profile README view
    │   ├── RepoInspectorModal.tsx     # Modal with README, Releases/APKs & Commits tabs
    │   ├── ActivitySection.tsx        # Chronological public GitHub activity feed
    │   └── FooterSection.tsx          # Profile avatar, contact links & copyright footer
    ├── data/
    │   └── fallbackSnapshot.ts        # Offline / rate-limit fallback GitHub snapshot
    ├── types/
    │   └── github.ts                  # Shared TypeScript interfaces for GitHub data & UI state
    └── utils/
        ├── githubOwner.ts             # Zero-config GitHub username detection (query, host, env, fallback)
        ├── githubOwner.test.ts        # Unit tests for githubOwner
        ├── githubApi.ts               # GitHub REST & raw content fetcher with multi-tier caching
        ├── githubLogic.ts             # Filtering, sorting, language aggregation & formatting helpers
        ├── githubLogic.test.ts        # Unit tests for githubLogic
        └── markdown.ts                # marked + DOMPurify sanitizer with relative URL & anchor handling
```

---

## Author

Copyright © 2026 **MD Tufaful Ambia** ([@tufaful](https://github.com/tufaful)) · [tufaful.inbox@gmail.com](mailto:tufaful.inbox@gmail.com)
