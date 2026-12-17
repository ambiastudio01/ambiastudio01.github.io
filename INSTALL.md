# 🚀 Installation & Deployment Guide

Follow this guide to deploy your own **Dynamic GitHub README Documentation Website** on **GitHub Pages** or run it locally for development and customization.

---

## ⚡ Quick Setup: Deploy Your Own Profile Website in 1 Minute

Want to turn your GitHub profile and repositories into a clean, GitBook-style documentation portal? Follow these step-by-step instructions:

### Step 1: Create Your GitHub Repository
1. Log in to [GitHub](https://github.com) and click the **`+`** icon in the top-right corner, then select **New repository**.
2. Name your repository **`yourusername.github.io`** (replace `yourusername` with your exact GitHub username).
3. Set the repository visibility to **Public**.
4. **Important:** Leave all initialization checkboxes unchecked (do **not** add a README, license, or `.gitignore` here if using Method B). Click **Create repository**.

---

### Step 2: Copy the Project Files (Choose A or B)

#### Method A: Direct GitHub Fork (Fastest & Easiest)
1. Click the **Fork** button at the top right of this repository.
2. In the repository name field, name it **`yourusername.github.io`**.
3. Click **Create fork**.
4. Go to the **Actions** tab of your new repository and click **"I understand my workflows, go ahead and enable them"**.

#### Method B: Local Git Clone & Push
If you prefer using your terminal or command line:
```bash
# 1. Clone this repository
git clone https://github.com/tufaful/tufaful.github.io.git
cd tufaful.github.io

# 2. Point remote to your new repository
git remote set-url origin https://github.com/yourusername/yourusername.github.io.git

# 3. Push all files to your main branch
git push -u origin main
```

---

### Step 3: Customize Site Configuration (`config/site.config.json`) *(Optional for `yourusername.github.io`)*
When deployed to `https://yourusername.github.io/`, the app automatically detects `yourusername` from the hostname and loads your GitHub profile README (`yourusername/yourusername`).

To customize your site title, description, theme, or default repository explicitly, edit **`/config/site.config.json`**:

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
*(Commit and push any changes made to `config/site.config.json` to your `main` branch.)*

---

### Step 4: Enable GitHub Pages & Deploy
1. Open your repository on GitHub and go to **Settings** → **Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Trigger your deployment workflow:
   - Open the **Actions** tab, select **Deploy Tufaful Documentation to GitHub Pages**, and click **Run workflow** → **Run workflow**.
   - Any future push to the `main` branch will automatically test, build, and redeploy your site.

---

### 🎉 You Are Done!
Visit **`https://yourusername.github.io/`** in your browser. Your profile `README.md` renders automatically as the home page, while secondary repositories remain accessible via the repository switcher (`?repo=RepoName`) with a contextual **Home** button in the header.

---

## ⚙️ Advanced Configuration (`site.config.json`)

You can customize site behavior, themes, cache TTL, and default repositories without modifying any core engine code by editing **`/config/site.config.json`**:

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

### 📋 Configuration Property Guide
* **`siteTitle`**: The browser title suffix and heading branding.
* **`siteDescription`**: Meta description used for SEO and OpenGraph cards.
* **`siteUrl`**: Canonical URL of your deployed site.
* **`defaultTheme`**: Initial color theme (`"light"`, `"dark"`, or `"system"`).
* **`github.owner` / `repository` / `branch` / `readmePath`**: Default GitHub target loaded when visitors arrive.
* **`refresh.intervalMs`**: Background sync check interval in milliseconds (default: 5 minutes).
* **`cache.ttlMs`**: Client-side localStorage cache expiration time.
* **`features.allowRuntimeRepoSwitch`**: Enables the interactive repository selector in the header and sidebar.
* **`features.enableMermaid`**: Renders Mermaid diagrams securely.
* **`features.showLastUpdated`**: Displays the last sync timestamp in the footer.

### 🔗 Dynamic Runtime Query Parameters
You can also deep-link or override any repository, branch, or file path at runtime using URL query parameters without touching configuration files:
```text
https://yourusername.github.io/?owner=yourusername&repo=ProjectName&branch=main&path=README.md
```

---

## 🛠️ Local Development & Testing

**Prerequisites:** Node.js `>= 20` (CI uses Node.js `22`) and `npm`.

```bash
# 1. Install dependencies
npm install

# 2. Start local development server on port 3000
npm run dev

# 3. Run automated verification test suite (unit + live GitHub API checks)
npm test

# Optional: Run offline unit tests only (used by CI)
npm test -- --offline

# 4. Run TypeScript type check
npm run lint

# 5. Build static production bundle into dist/
npm run build

# 6. Preview the production dist/ bundle locally
npm run preview
```

---

## 🛡️ Security & Performance

- **🔒 Strict Content Security Policy (CSP)**: Blocks inline script execution and unauthorized external domains.
- **🧼 Strict DOM Sanitization**: All incoming Markdown content is sanitized using **DOMPurify** with a strict profile preventing XSS injection.
- **⚡ Zero Vulnerabilities**: Regularly audited dependencies with zero vulnerabilities.
- **📱 Mobile-First Ergonomics**: Designed for 320px smartphones up to 4K widescreen displays with smooth 60fps scrolling and touch-optimized navigation drawers.

---

## 📜 License

This project is licensed under the **GNU General Public License v3.0 (GPL-3.0)**. See [LICENSE](LICENSE) for full license terms.
