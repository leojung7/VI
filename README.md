# VI — Video Intelligence

**Your AI companion for every video.**  
*Watch. Understand. Learn.*

VI (formerly initialized as `youVIit`) is a **website-first AI video intelligence platform** initially focused on Japanese-to-English synchronized subtitles, transcripts, and learning workflows.

Instead of hosting or embedding third-party videos, users paste a video URL on the VI website, open the original site directly, and activate the lightweight Chrome extension for a Shadow DOM-isolated floating workspace.

## Project Structure

- `website/` — React + TypeScript + Vite primary product website (deploys to [GitHub Pages](https://leojung7.github.io/VI/)).
- `extension/` — Chrome Manifest V3 extension with user-activated tab audio capture (offscreen document) and a modular Shadow DOM floating window.
- `shared/` — Shared TypeScript types, URL validator, constants, and typed internal/external messaging protocol.
- `ai-engine/` — Provider-independent AI capability interfaces, `TranscriptService`, `VideoContextService`, and clearly labeled development mock providers.
- `docs/` — [Design](docs/DESIGN.md), [Architecture](docs/ARCHITECTURE.md), [Development](docs/DEVELOPMENT.md), [Deployment](docs/DEPLOYMENT.md), [Privacy](docs/PRIVACY.md), and [Testing](docs/TESTING.md).
- `scripts/` — Icon generator, extension manifest/dist validator, and cleanup utilities.

## Quick Start

```bash
npm install
npm run typecheck
npm test
npm run build
npm run validate:extension
```

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for local website preview, Chrome Developer Mode loading, and Mock Preview testing.

## Development Status

**Initial implementation (`v0.1.0`) — Pre-release:**

- **Ready foundations:** Website & video URL launcher, GitHub Pages CI/CD, MV3 extension shell, Shadow DOM floating window (6 tabs), offscreen tab audio capture lifecycle, shared contracts, `TranscriptService`, and `VideoContextService`.
- **Mock preview only:** Japanese-to-English live translation uses clearly labeled `[MOCK]` dev providers until a real ASR/translation engine and secure backend proxy are connected.
- **Planned:** Ask VI AI, vocabulary & grammar explanations, video summaries/chapters, and semantic video search.
- **Privacy note:** No API keys are stored client-side. No raw audio is saved or transmitted.
