# VI — Architecture

## Monorepo Layout

```text
VI/
├── website/          React + TypeScript + Vite website (GitHub Pages target)
├── extension/        Chrome Manifest V3 extension + Shadow DOM floating window
├── shared/           Shared TypeScript types, constants, URL validator, typed messaging
├── ai-engine/        Provider-independent AI capability interfaces & context services
├── docs/             Technical documentation
├── scripts/          Icon generation, extension validator, cleanup scripts
├── tests/e2e/        Playwright website integration tests
└── .github/workflows CI and GitHub Pages deployment workflows
```

## Component Interaction

```mermaid
flowchart LR
  User["User"] --> Web["VI Website (GitHub Pages)"]
  Web -->|"Validates & opens new tab"| VideoSite["Original Video Website"]
  Web -.->|"externally_connectable (optional)"| SW["Extension Background SW"]
  User -->|"Toolbar popup / explicit gesture"| Popup["Extension Popup"]
  Popup --> SW
  SW -->|"scripting.executeScript"| CS["Content Script"]
  CS --> FW["Shadow DOM Floating Window"]
  SW -->|"tabCapture.getMediaStreamId"| Off["Offscreen Document"]
  Off -->|"getUserMedia (tab) -> AudioContext.destination"| Speakers["Normal Playback Preserved"]
  SW --> AI["ai-engine (SessionService / Context / Providers)"]
  AI -.->|"Future secure backend proxy"| Cloud["Cloud ASR / Translation / LLM"]
```

## Key Architectural Decisions

1. **No video hosting/embedding:** Videos remain on their original websites.
2. **Strict MV3 separation:** `background.js` runs as an ES module service worker; `content.js`, `offscreen.js`, and `popup.js` bundle cleanly as self-contained IIFEs via `extension/build.mjs`.
3. **Shadow DOM isolation:** Website CSS cannot break the floating window, and VI styles cannot leak onto the host page.
4. **Honest AI abstraction:** `UnconfiguredSpeechRecognitionProvider` and `UnconfiguredTranslationProvider` are defaults. Mock providers (`MockSpeechRecognitionProvider`, `MockTranslationProvider`) require explicit opt-in and label all outputs `[MOCK]` with `isMock: true`.
5. **Reusable `VideoContext`:** Stable segment IDs prevent partial updates from downgrading or duplicating finalized transcripts. Vocabulary, notes, and future AI results share the same typed context model.
6. **Future backend requirement:** Because GitHub Pages is static hosting and Chrome extensions are public bundles, secret API keys for Google Cloud Translation LLM, DeepL API, or multilingual LLMs must never be embedded client-side. A secure backend proxy is required before enabling cloud translation.
