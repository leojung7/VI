# VI — Testing & Validation Guide

## Automated Tests

```bash
npm run build:shared
npm run build:ai-engine
npm run build:backend
npm run typecheck
npm test
npm run build:website
npm run build:extension
npm run validate:extension
npm run test:e2e
```

### Automated Coverage

- **`shared`**: URL validation, messaging guards, BCP-47 language normalization (`auto`, `ko-KR`, `ja-JP`, `en`), DeepL mapping, `isValidBackendUrl`, `isClientStreamMessage`, preference clamping.
- **`ai-engine`**: `TranscriptService` immutability & ordering, `VideoContextService` reset/notes, `DeepLTranslationProvider` (KO/JA → EN-US, `:fx` endpoint routing, `429`/`403`/timeout errors), `MultilingualTranslationPipeline` (interim NOT translated, final translated once, duplicate prevention, mid-sentence language lock in `auto`), production mock guards.
- **`backend`**: `/health` secret non-leakage, `UNAUTHORIZED` token check, `INVALID_MESSAGE` validation, `RATE_LIMITED` sliding-window enforcement, full WebSocket `ko-KR → en` and `ja-JP → en` flow with test ASR double + mocked DeepL `fetch`, stop cleanup.
- **`extension`**: `CaptureController` state machine & tab ownership reset, MV3 manifest validation, secret scan across `extension/dist` and `website/dist`.
- **`website` (Playwright)**: `/VI/` subpath asset loading, URL launcher validation, honest extension status, honest capability badges (`Credentials Required`, `Foundation Ready`, `Planned`), Korean/Japanese messaging, Desktop + Pixel 7 overflow.

## Manual Testing Matrix (Requires Live Credentials & Human Toolbar Click)

| Test | Expected Result | Status |
| --- | --- | --- |
| Korean clear speech | Accurate Korean transcription & English translation | Requires live GCP/DeepL credentials |
| Korean conversational speech | Understandable transcript & natural English | Requires live credentials |
| Korean fast speech | Graceful handling of provisional/final uncertainty | Requires live credentials |
| Japanese clear speech | Accurate Japanese transcription & English translation | Requires live credentials |
| Japanese conversational speech | Understandable transcript & natural English | Requires live credentials |
| Background music | No false claims of accurate recognition | Requires live credentials |
| Multiple speakers | No fabricated speaker IDs | Requires live credentials |
| Pause / resume | Capture and streaming pause & resume cleanly | Requires toolbar click |
| Stop | Capture, audio tracks, and WebSocket terminate | Requires toolbar click |
| Network interruption | Status shows `RECONNECTING` with bounded backoff | Requires live backend |
| Tab closure | Session closes automatically | Verified in Phase 2 harness |
| Unsupported site | Clear error without bypass attempts | Verified in Phase 2 harness |

## Korean Quality Validation Checklist (Product Owner Review)

Review live `ko-KR → en` output across:
- Everyday conversational Korean (해요체 / 반말)
- Formal Korean (하십시오체 / news broadcasts)
- Informal Korean & common contractions (`뭐야`, `어쩔 수 없어`, `그래서`)
- Person names and Korean place names
- Numbers, counters, prices, and dates
- Context-dependent meanings (e.g. omitting subjects, honorific nuance)
