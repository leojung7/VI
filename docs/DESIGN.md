# VI — Design Document

## Product Identity

- **Name:** VI (Video Intelligence) — formerly listed in initial setup as `youVIit`.
- **Tagline:** *Your AI companion for every video.*
- **Secondary Tagline:** *Watch. Understand. Learn.*
- **Primary Model:** Website-first AI video intelligence platform.

## Core User Journey

1. The user visits the VI website (`https://leojung7.github.io/VI/`).
2. The user pastes a video webpage URL.
3. VI validates the URL format and opens the original video website in a new tab (no hosting, scraping, or embedding).
4. The user activates the VI Chrome extension on that tab.
5. A Shadow DOM-isolated floating VI window appears over the video.
6. The user explicitly clicks **Start** to authorize tab audio capture (normal playback is preserved).
7. The AI engine processes audio when a real provider is configured (in this initial implementation, only clearly labeled `[MOCK]` dev preview output is available).
8. Synchronized subtitles appear in the floating window.
9. Users expand the window to access `Subtitle`, `Transcript`, `Ask VI`, `Learn`, `Notes`, and `Settings`.

## Visual Identity

- Dark obsidian canvas (`#070b14`), layered slate surfaces (`#0d1322`), subtle hairline borders.
- Typography: **Space Grotesk** (headings), **Inter** (UI prose), **Noto Sans JP** (Japanese source subtitles).
- Restrained accents: Sky cyan (`#38bdf8`) for primary actions, soft indigo (`#818cf8`) for planned AI capabilities, emerald (`#34d399`) for active capture and ready foundations, amber (`#fbbf24`) for mock/pre-release indicators.

## Floating Window UX

- **Compact mode:** Translated English subtitle, optional Japanese original line, status pill, capture controls (`Start` / `Pause` / `Stop`), level meter, expand/settings/minimize/close controls.
- **Expanded mode:** Resizable AI workspace with 6 modular tabs: `Subtitle`, `Transcript`, `Ask VI`, `Learn`, `Notes`, and `Settings`.
- **Minimized mode:** Minimal floating pill restoring the window with one click.
- **Isolation:** Mounted inside an open Shadow DOM (`#vi-floating-window-host`) and reparented dynamically on `fullscreenchange`.
- **Accessibility:** Semantic regions, ARIA tab roles, focus-visible rings, and `Escape` to collapse expanded mode back to compact.
