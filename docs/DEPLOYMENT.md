# VI — Deployment Guide

## 1. Website → GitHub Pages (Frontend Only)

Target URL: `https://leojung7.github.io/VI/`

1. In GitHub → **Settings → Pages**, set **Source** to **GitHub Actions**.
2. Push to `main`. `.github/workflows/deploy-pages.yml` builds `shared`, `ai-engine`, and `website` with `VITE_BASE_PATH=/VI/` and deploys **only** `website/dist/`.
3. Optional GitHub Actions Variables:
   - `VITE_CHROME_WEB_STORE_URL`
   - `VITE_EXTENSION_ID`

GitHub Pages is static hosting and **cannot** run the WebSocket backend or hold API secrets.

## 2. VI Backend Hosting Options (Not Deployed Automatically)

The `backend/` workspace requires a persistent Node.js server supporting WebSockets (`wss://`). **No paid cloud infrastructure has been created or deployed.**

Recommended options:

| Provider | Estimated Cost | Pros | Caveats |
| --- | --- | --- | --- |
| **Google Cloud Run** | Low / pay-per-request (free tier available) | Native IAM/Secret Manager for Google Cloud STT, HTTPS/WSS built in, scales to zero | Set request timeout >= 300 s and WebSocket idle keepalive |
| **Fly.io** | ~$2–$5/mo small VM (free allowance varies) | Always-on WebSockets, simple Dockerfile, low latency regions (Seoul/Tokyo) | Requires billing card |
| **Railway / Render** | Free/hobby tier to ~$5–$7/mo | Easy Git deploy, built-in env secrets | Free tiers may sleep on idle |

### Production Backend Checklist

1. Serve strictly over **TLS (`wss://`)** behind the host's HTTPS proxy.
2. Set `NODE_ENV=production`.
3. Set a strong random `VI_SESSION_TOKEN` (and consider rotating / issuing short-lived per-user JWTs once user accounts exist).
4. Restrict `ALLOWED_ORIGINS` strictly to `chrome-extension://<published-extension-id>` (and the VI website origin if needed).
5. Store `GOOGLE_APPLICATION_CREDENTIALS` and `DEEPL_API_KEY` in the platform's secret manager — never in git or client bundles.
6. Monitor DeepL character quota and Google Cloud STT minutes with budget alerts.

## 3. Chrome Extension → Chrome Web Store (Manual Only)

1. Run `npm run build` and `npm run validate:extension`.
2. Complete the full manual test matrix in `docs/TESTING.md` with **real** Korean and Japanese audio.
3. Host a public Privacy Policy matching `docs/PRIVACY.md` (disclosing Google Cloud STT and DeepL processing).
4. Upload zipped contents of `extension/dist/` manually in the Chrome Web Store Developer Dashboard.
