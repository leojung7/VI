# VI — Development Guide

## Prerequisites

- Node.js `>= 20.0.0` (tested on Node `26.x`)
- npm `>= 10`
- Google Chrome (for loading the unpacked Manifest V3 extension)

## Install Dependencies

```bash
npm install
```

*(On Windows PowerShell with script execution restricted, use `npm.cmd` and `npx.cmd`.)*

## Common Commands

| Command | Purpose |
| --- | --- |
| `npm run dev:website` | Start the Vite dev server for `website/` |
| `npm run build` | Build `shared`, `ai-engine`, `website`, and `extension` |
| `npm run build:website` | Build only the website into `website/dist/` |
| `npm run build:extension` | Generate PNG icons and build the MV3 extension into `extension/dist/` |
| `npm run validate:extension` | Validate `extension/dist/manifest.json`, referenced files, permissions, and secret scan |
| `npm run typecheck` | Run TypeScript strict typechecking across all workspaces |
| `npm test` | Run Vitest unit tests |
| `npm run test:e2e` | Run Playwright website integration tests |
| `npm run clean` | Remove build and test output directories |

## Loading the Extension Locally in Chrome

1. Run `npm run build:extension`.
2. Open `chrome://extensions` in Google Chrome.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked**.
5. Select the `extension/dist` directory inside your local clone of `VI/`.
6. Copy the generated Extension ID if you want to test website-to-extension messaging.

## Optional Environment Variables (Website)

Create `website/.env.local` (git-ignored):

```env
VITE_BASE_PATH=/VI/
VITE_CHROME_WEB_STORE_URL=
VITE_EXTENSION_ID=<your-32-char-local-extension-id>
```

- Leaving `VITE_CHROME_WEB_STORE_URL` blank displays the honest coming-soon state.
- Leaving `VITE_EXTENSION_ID` blank displays `Extension dev build (not paired)` instead of falsely claiming installation.

## Testing Mock Preview Mode (Dev Only)

1. Open any regular `https://` video page and click the VI toolbar icon.
2. Click **Show Floating Window**.
3. Open **Settings** (gear icon) inside the floating window.
4. Enable **Mock Preview Mode (Dev Only)**.
5. Click **Start Mock** — clearly labeled `[MOCK]` subtitles populate the window and Transcript tab without capturing real audio or calling any external API.
