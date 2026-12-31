# VI — Video Intelligence

**Your AI companion for every video.**  
*Watch. Understand. Learn.*

VI (formerly initialized as `youVIit`) is a **website-first AI video intelligence platform** with a unified **Korean → English** (`ko-KR → en`) and **Japanese → English** (`ja-JP → en`) real-time translation pipeline.

Instead of hosting or embedding third-party videos, users paste a video URL on the VI website, open the original site directly, and activate the lightweight Chrome extension for a Shadow DOM-isolated floating workspace.

## Project Structure

- `website/` — React + TypeScript + Vite primary product website ([live on GitHub Pages](https://leojung7.github.io/VI/)).
- `extension/` — Chrome Manifest V3 extension with user-activated tab audio capture, 16 kHz PCM16 streaming tap, and a modular Shadow DOM floating window.
- `backend/` — Secure Node.js WebSocket relay server bridging tab audio to **Google Cloud Speech-to-Text** streaming and finalized segments to **DeepL API v2**.
- `shared/` — Shared TypeScript types, language contracts (`auto`, `ko-KR`, `ja-JP`, `en`), URL validator, internal/external/WebSocket protocols.
- `ai-engine/` — Provider-independent `StreamingAsrProvider`, `TranslationProvider`, `DeepLTranslationProvider`, `MultilingualTranslationPipeline`, `TranscriptService`, and `VideoContextService`.
- `docs/` — [Design](docs/DESIGN.md), [Architecture](docs/ARCHITECTURE.md), [Development](docs/DEVELOPMENT.md), [Deployment](docs/DEPLOYMENT.md), [Privacy](docs/PRIVACY.md), and [Testing](docs/TESTING.md).
- `scripts/` — Icon generation, extension manifest validator & secret scanner, and cleanup scripts.

## Quick Start

```bash
npm install
npm run build
npm run typecheck
npm test
npm run validate:extension
```

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) to configure `backend/.env` with `GOOGLE_APPLICATION_CREDENTIALS` and `DEEPL_API_KEY`, load `extension/dist` in Chrome, and connect to the backend.

## Development Status

**Phase 3 MVP Architecture Implemented — Credentials Required for Live AI:**

- **Implemented & tested:** Website & video URL launcher (GitHub Pages live), shared multilingual contracts, `DeepLTranslationProvider`, `MultilingualTranslationPipeline`, secure WebSocket `backend/` server, rate limiting, auth verification, and secret scanning.
- **Implemented, awaiting live credentials / manual Chrome verification:** Google Cloud Speech-to-Text streaming (`ko-KR`, `ja-JP`, `auto`), offscreen 16 kHz PCM16 capture streaming, live end-to-end subtitles in Chrome.
- **Dev-only placeholder:** Opt-in Mock Preview (`[MOCK]` Korean/Japanese samples; disabled in production mode).
- **Planned:** Ask VI AI, vocabulary & grammar explanations, video summaries/chapters, and semantic video search.
