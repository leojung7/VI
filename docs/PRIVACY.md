# VI — Privacy & Security

## Current Processing Reality

In this initial implementation (`v0.1.0`):

- **No cloud AI provider is connected.** VI does not transmit captured audio or text to any external server.
- **Mock Preview Mode** uses static in-memory sample strings flagged with `isMock: true` and prefixed `[MOCK]`.
- When real **local** speech recognition or **cloud** translation is integrated in a future phase, this document and the in-app status indicators must be updated to state accurately where processing occurs.

## Privacy-First Defaults

- **No hidden audio capture:** Capture starts only after explicit user interaction (`Start Audio` / `Start`).
- **No microphone capture:** VI captures only tab audio via `chrome.tabCapture`, never the microphone.
- **Playback preserved:** The offscreen document routes captured tab audio straight to `AudioContext.destination`.
- **No audio retention:** The offscreen document calculates normalized RMS audio levels in memory only; raw audio bytes are not written to disk or sent over the network.
- **Automatic cleanup:** Audio capture stops automatically if the captured tab closes or navigates to a different origin.
- **No DRM circumvention or video scraping:** VI does not extract video files or bypass protected playback controls.
- **No embedded secrets:** No API keys exist in `website/`, `extension/`, `shared/`, `ai-engine/`, or Git history.

## Chrome Extension Permissions & Justifications

| Permission | Type | Justification |
| --- | --- | --- |
| `activeTab` | Required | Allows injecting the floating window and accessing the active tab only after an explicit user click on the VI toolbar icon. |
| `tabCapture` | Required | Obtains a user-authorized tab audio stream ID for real-time audio processing while keeping normal playback intact. |
| `scripting` | Required | Programmatically injects `content.js` on user activation instead of running content scripts on every webpage automatically. |
| `storage` | Required | Persists floating window layout preferences (mode, position, size, opacity, font size, language settings) locally via `chrome.storage.local`. |
| `offscreen` | Required | Chrome Manifest V3 requires an offscreen document to hold `AudioContext` and consume a `tabCapture` stream ID outside the ephemeral service worker. |
| `optional_host_permissions` (`youtube.com`, `vimeo.com`, `twitch.tv`, `nicovideo.jp`, `bilibili.com`) | Optional | Requested only when the user explicitly opts in via the popup for persistent per-site access. No blanket `<all_urls>` access is requested. |

## Externally Connectable Origins

`manifest.json` restricts `externally_connectable.matches` strictly to:

- `https://leojung7.github.io/VI/*`
- `http://localhost:5173/VI/*` / `http://127.0.0.1:5173/VI/*` (local Vite dev)
- `http://localhost:4173/VI/*` / `http://127.0.0.1:4173/VI/*` (local Vite preview)

The background service worker validates both sender origin and message schema (`protocolVersion`) before responding.
