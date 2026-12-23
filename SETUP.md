# GitHub Profile README Setup

This repository generates a GitHub-themed dark/light animated SVG card profile `README.md` configured for `@adrian-dev-stack`.

## Quick Start

1. **Customize `profile/config.json`**
   - Update `"username"`, `"name"` (1–8 ASCII letters/digits for the pixel-matrix banner), `"role"`, `"location"`, `"portfolio"`, `"timeZone"`, `"stack"`, `"projects"`, and your 4 `"links"`.
   - Remove `"languageFocus"` if you want the Languages waffle chart to use live GitHub repository byte counts instead of custom focus percentages.
   - `"theme"` is set to `"github"` (GitHub Primer light/dark surfaces with GitHub contribution greens). Other built-in options: `"emerald"`, `"cyan"`, `"violet"`, `"amber"`, `"rose"`.

2. **Replace Project Logos**
   - Drop square PNG icons into `profile/logos/` and reference their filenames in `profile/config.json`.

3. **Fetch Live Data, Render & Preview Locally**
   ```bash
   npm install
   npm run fetch
   npm run render
   npm run check
   npm run preview
   ```
   Open `http://127.0.0.1:4173/` to inspect both **Light** and **Dark** themes side-by-side.
   `npm run fetch` works out of the box via GitHub's public endpoints, and automatically uses GitHub GraphQL when `GITHUB_TOKEN` is set (such as inside GitHub Actions).

4. **Publish to Your GitHub Profile**
   - Push this project to the `main` branch of `https://github.com/adrian-dev-stack/adrian-dev-stack`.
   - Ensure **Settings → Actions → General → Workflow permissions** allows **Read and write permissions** so `.github/workflows/profile-cards.yml` can automatically refresh your stats, commits, and contribution streak.

