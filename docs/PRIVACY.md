# VI — Privacy & Security

## Honest Data Processing Statement

In this codebase (`Phase 3` architecture):

- **When no backend URL is configured** (the default), VI **does not transmit** audio or text to any external server.
- **When a user configures a VI backend URL** with server-side `GOOGLE_APPLICATION_CREDENTIALS` and `DEEPL_API_KEY`:
  1. Captured tab audio (16 kHz mono PCM16) streams over WebSocket (`ws://` for local dev, `wss://` required in production) to **your configured VI backend**.
  2. The VI backend forwards live audio to **Google Cloud Speech-to-Text** for streaming transcription.
  3. Finalized transcript text (plus up to 4 recent finalized segments for conversational context) is sent to **DeepL API v2** for English translation.
  4. **Third-party retention depends on your provider plan & terms:**
     - Google Cloud Speech-to-Text: standard Cloud STT does not use customer audio for training unless data logging opt-in is enabled; verify your GCP project settings.
     - DeepL API Free (`:fx`): DeepL states texts may be processed per Free API terms; for strict non-retention guarantees, evaluate **DeepL API Pro** and review DeepL's current privacy documentation before processing sensitive content.
- **VI backend logging:** The backend does **not** log raw audio bytes or transcript contents. It emits operational events only (startup readiness, error codes).
- **Local storage:** The extension stores appearance/language preferences, optional `backendUrl`, and optional session token in `chrome.storage.local`. It never stores raw audio or provider API keys.

## Privacy-First Defaults

- **No hidden audio capture:** Capture starts only after explicit user action (`Start Audio` / `Start Translation`).
- **No microphone capture:** Tab audio only via `chrome.tabCapture`, never the microphone.
- **Playback preserved:** Offscreen document routes captured audio directly to `AudioContext.destination`.
- **Automatic cleanup:** Stopping, closing the tab, or navigating to another video URL terminates audio capture and closes the backend WebSocket session.
- **No DRM circumvention or video scraping.**
- **No API keys in frontend/extension/git:** `scripts/validate-extension.mjs` scans both `extension/dist/` and `website/dist/` for Google, OpenAI, GitHub, AWS, DeepL `:fx`, and private-key patterns.

## Chrome Extension Permissions & Justifications

| Permission | Type | Justification |
| --- | --- | --- |
| `activeTab` | Required | Active-tab access only after explicit toolbar click. |
| `tabCapture` | Required | User-authorized tab audio stream ID for real-time capture. |
| `scripting` | Required | Programmatic `content.js` injection on user activation. |
| `storage` | Required | Local preferences, configurable backend URL, and optional session token. |
| `offscreen` | Required | MV3 offscreen document for `AudioContext`, playback routing, and PCM16 downsampling. |
| `optional_host_permissions` | Optional | Opt-in per-site access for YouTube, Vimeo, Twitch, Niconico, and Bilibili. |
