import { escapeHtml, type FloatingWindowState } from '../types';

export function renderSubtitleTab(state: FloatingWindowState): string {
  const latest = state.translations[state.translations.length - 1] ?? null;
  const showOriginal = state.preferences.showOriginalText;

  if (latest) {
    return `
      <div class="vi-subtitle-en">${escapeHtml(latest.translatedText)}</div>
      ${
        showOriginal
          ? `<div class="vi-subtitle-ja">${escapeHtml(latest.sourceText)}</div>`
          : ''
      }
      ${
        latest.isMock
          ? `<div class="vi-badge-inline" style="margin-top:6px;">MOCK PREVIEW — Not real AI translation</div>`
          : ''
      }
    `;
  }

  if (state.session.state === 'active' && !state.session.isMockMode) {
    return `
      <div class="vi-empty">
        <strong>Tab audio capture is active</strong> (playback preserved).<br/>
        Live speech recognition and translation providers are not yet configured. Connect a
        provider or enable <strong>Mock Preview</strong> in Settings to preview subtitle rendering.
      </div>
    `;
  }

  if (state.session.state === 'paused') {
    return `<div class="vi-empty">Capture paused. Click <strong>Resume</strong> to continue.</div>`;
  }

  return `
    <div class="vi-empty">
      Ready when you are. Click <strong>Start</strong> to authorize tab audio capture, or open
      <strong>Settings</strong> to enable labeled Mock Preview for UI testing.
    </div>
  `;
}
