# VI — Deployment Guide

## Website → GitHub Pages

Target URL: `https://leojung7.github.io/VI/`

### Repository Configuration

1. In GitHub → **Settings** → **Pages**, set **Source** to **GitHub Actions**.
2. Optionally configure Repository Variables under **Settings** → **Secrets and variables** → **Actions** → **Variables**:
   - `VITE_CHROME_WEB_STORE_URL`: Real Chrome Web Store URL once published.
   - `VITE_EXTENSION_ID`: Real 32-character Chrome extension ID once published.
3. Push to `main`. The workflow at `.github/workflows/deploy-pages.yml` builds `shared`, `ai-engine`, and `website` with `VITE_BASE_PATH=/VI/`, then deploys **only** `website/dist/`.

Extension source files are never deployed as part of the public website.

## Chrome Extension → Chrome Web Store (Manual Only)

The extension is **not** automatically submitted. Before submission:

1. Run `npm run build:extension` and `npm run validate:extension`.
2. Verify all manual test scenarios in `docs/TESTING.md`.
3. Add a hosted privacy policy URL (matching `docs/PRIVACY.md`).
4. Prepare Chrome Web Store promotional assets and screenshots.
5. Zip the contents of `extension/dist/` (not the outer folder) and upload manually in the Chrome Web Store Developer Dashboard.
6. After receiving the published Extension ID and Web Store URL, set `VITE_EXTENSION_ID` and `VITE_CHROME_WEB_STORE_URL` in GitHub Actions Variables and redeploy the website.

## Future Translation Backend

Static GitHub Pages hosting cannot protect secret API credentials. Before enabling real cloud translation (Google Cloud Translation LLM, DeepL API, or a multilingual LLM), deploy a dedicated backend proxy handling authentication, rate limiting, and provider API keys.
