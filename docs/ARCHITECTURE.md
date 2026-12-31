# VI — Architecture

## Monorepo Layout

```text
VI/
├── website/          React + TypeScript + Vite website (GitHub Pages target)
├── extension/        Chrome Manifest V3 extension + Shadow DOM floating window + PCM16 tap
├── backend/          Secure Node.js WebSocket server (Google Cloud STT v1 + DeepL API v2)
├── shared/           Shared TypeScript types, language codes (auto/ko-KR/ja-JP/en), protocols
├── ai-engine/        Provider-independent ASR/translation providers & MultilingualTranslationPipeline
├── docs/             Technical documentation
├── scripts/          Icon generation, extension validator & secret scan, cleanup scripts
├── tests/e2e/        Playwright website integration tests
└── .github/workflows CI and GitHub Pages deployment workflows
```

## Real-Time Multilingual Pipeline (Korean & Japanese → English)

```mermaid
flowchart LR
  Tab["Video Tab (YouTube / Vimeo / Twitch / HTML5)"] -->|"tabCapture streamId"| Off["Offscreen Document"]
  Off -->|"AudioContext.destination"| Speakers["Original Audio Preserved"]
  Off -->|"16kHz Mono PCM16 (Base64)"| SW["Extension Background SW"]
  SW <-->|"WSS /v1/stream"| BE["VI Backend (Node.js + ws)"]
  BE -->|"gRPC streamingRecognize"| STT["Google Cloud STT v1 (ko-KR / ja-JP / auto)"]
  STT -->|"Interim + Final Transcript"| Pipe["MultilingualTranslationPipeline"]
  Pipe -->|"Interim only (no API waste)"| SW
  Pipe -->|"Final + recent dialogue context"| DeepL["DeepL API v2 (KO/JA -> EN-US)"]
  DeepL -->|"translation:final"| SW
  SW --> FW["Shadow DOM Floating Window"]
```

## Key Architectural Decisions

1. **One unified multilingual architecture:** `ko-KR`, `ja-JP`, and `auto` flow through the same `MultilingualTranslationPipeline`, `TranscriptService`, `VideoContextService`, and `BackendStreamSession`.
2. **Translate only finalized segments:** Interim transcription updates provisional UI text immediately without burning translation API calls or flickering English subtitles.
3. **Mid-sentence language lock in Auto Detect:** Once an utterance begins in a concrete language, it holds that language until finalized; manual selection always overrides auto-detection.
4. **Zero client-side secrets:** Both `GOOGLE_APPLICATION_CREDENTIALS` and `DEEPL_API_KEY` exist exclusively on the `backend/` server.
5. **Bounded audio buffering & backpressure:** Offscreen PCM queue drops oldest frames past ~2 s; backend enforces `MAX_BUFFER_BYTES`, `RATE_LIMIT_CHUNKS_PER_SEC`, `MAX_SESSIONS`, and idle timeouts.
6. **Provider-independent contracts:** `StreamingAsrProvider` and `TranslationProvider` allow swapping Google Cloud STT or DeepL later without changing the extension or floating window.
7. **Production mock guards:** `MockSpeechRecognitionProvider` and `MockTranslationProvider` accept `isProduction: true` and refuse to run in production builds.
