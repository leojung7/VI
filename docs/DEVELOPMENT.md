# VI — Development Guide

## Prerequisites

- Node.js `>= 20.0.0`
- npm `>= 10`
- Google Chrome (for loading `extension/dist` unpacked)
- For **live** Korean/Japanese → English translation:
  - A Google Cloud project with **Speech-to-Text API** enabled and a service account JSON key (`GOOGLE_APPLICATION_CREDENTIALS`).
  - A **DeepL API** key (`DEEPL_API_KEY`; free keys end with `:fx`, pro keys do not).

## Install & Build

```bash
npm install
npm run build
npm run typecheck
npm test
npm run validate:extension
```

*(On Windows PowerShell with script execution restricted, use `npm.cmd` and `npx.cmd`.)*

## Running the VI Backend Locally

1. Copy `backend/.env.example` to `backend/.env` (never commit `.env`).
2. Configure:
   ```env
   PORT=8787
   HOST=127.0.0.1
   ALLOWED_ORIGINS=chrome-extension://<your-local-extension-id>,http://localhost:5173,http://127.0.0.1:5173
   VI_SESSION_TOKEN=<strong-random-string>
   GOOGLE_APPLICATION_CREDENTIALS=C:\path\to\gcp-stt-key.json
   DEEPL_API_KEY=<your-deepl-api-key>
   ```
3. Export variables into your shell (or use `node --env-file=backend/.env backend/dist/index.js`):
   ```bash
   npm run build:backend
   node --env-file=backend/.env backend/dist/index.js
   ```
4. Verify readiness at `http://127.0.0.1:8787/health` (returns honest `asrConfigured` / `translationConfigured` booleans without leaking keys).

## Loading & Connecting the Chrome Extension

1. Run `npm run build:extension`.
2. Open `chrome://extensions` → enable **Developer mode** → **Load unpacked** → select `extension/dist`.
3. Open a Korean or Japanese video webpage (e.g., YouTube or Vimeo).
4. Click the **VI toolbar icon → Show Floating Window**.
5. Open **Settings** inside the floating window:
   - Set **Source language** (`Korean (ko-KR)`, `Japanese (ja-JP)`, or `Auto Detect`).
   - Set **VI Backend WebSocket URL** to `ws://127.0.0.1:8787`.
   - If `VI_SESSION_TOKEN` is set on the server, paste it into **Backend Session Token** and click **Save Session Token**.
6. Click the **VI toolbar icon → Start Audio** (required in Chrome MV3 to grant `activeTab` gesture for `tabCapture`).

## Dev-Only Mock Preview

Without backend credentials, developers can explicitly enable **Mock Preview Mode (Dev Only)** in Settings to preview clearly labeled `[MOCK]` Korean or Japanese sample subtitles. Mock output is never presented as real AI translation.
