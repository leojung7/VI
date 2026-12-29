# VI — Testing Guide

## Automated Tests

### Unit Tests (Vitest)

```bash
npm test
```

Covers:
- `shared`: `validateVideoUrl`, messaging protocol type guards, origin checks, `clampPreferences`.
- `ai-engine`: `TranscriptService` (finalized immutability, ordering, dialogue window), `TranslationService` (`UnconfiguredTranslationProvider`, `MockTranslationProvider`), `VideoContextService`, `VI_CAPABILITY_REGISTRY`.
- `extension`: `CaptureController` state transitions, double-start protection, audio-level clamping, reset/cleanup.

### Website E2E Tests (Playwright)

```bash
npm run build:website
npm run test:e2e
```

Covers:
- Clean load at `/VI/` GitHub Pages subpath with zero console errors or 404 assets.
- URL validation (empty, invalid protocol, sample YouTube URL).
- Honest extension status (does not falsely report installed).
- Interactive product preview tab switching.
- Honest capability status badges (`Mock Demo Only`, `Foundation Ready`, `Planned`).
- Desktop (`Desktop Chrome`) and mobile (`Pixel 7`) viewport overflow checks.

### Extension Build Validation

```bash
npm run build:extension
npm run validate:extension
```

Checks MV3 manifest fields, existence of every referenced file and icon, no broad `<all_urls>` host permissions, no broad `externally_connectable` patterns, and a secret/API-key regex scan across `extension/dist/`.

## Manual Chrome Extension Checklist

1. Build with `npm run build:extension` and load `extension/dist` unpacked at `chrome://extensions`.
2. Confirm zero manifest errors and crisp VI icon at 16/32/48/128px.
3. Navigate to a regular `https://` video page (e.g., YouTube or Vimeo).
4. Open the VI popup — confirm current host renders, site access shows `Active tab only`, and AI engine shows `Not configured`.
5. Click **Show Floating Window** — confirm Shadow DOM window renders without breaking host page layout.
6. Test compact controls: **Expand**, **Settings**, **Minimize** (pill), **Restore**, **Close**, drag, resize, font size, opacity, and reload persistence.
7. Enable **Mock Preview Mode (Dev Only)** in Settings, click **Start Mock**, verify `[MOCK]` subtitles appear in Subtitle and Transcript tabs, and test **Pause**, **Resume**, and **Stop**.
8. Disable **Mock Preview Mode**, click **Start Audio** from the popup on an audible tab, confirm:
   - Badge updates to `REC`.
   - Audio continues playing normally through speakers (`AudioContext.destination`).
   - Audio level meter responds inside the floating window.
   - **Pause**, **Resume**, and **Stop** update badge and status correctly.
   - Navigating to another origin or closing the tab stops capture cleanly.
9. Enter fullscreen video mode and confirm the floating window remains visible via `fullscreenchange` reparenting.
10. Test `https://leojung7.github.io/VI/` (or local preview) with `VITE_EXTENSION_ID` configured to verify external `ping` and `launch-video` messaging.
