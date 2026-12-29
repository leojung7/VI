import type { FloatingWindowState } from '../types';

export function renderSettingsTab(state: FloatingWindowState): string {
  const { preferences } = state;
  return `
    <div class="vi-field-row">
      <label for="vi-show-orig">Show original text (e.g. Japanese)</label>
      <input id="vi-show-orig" type="checkbox" data-vi-setting="showOriginalText" ${
        preferences.showOriginalText ? 'checked' : ''
      } />
    </div>

    <label class="vi-field">
      <span>Subtitle font size: <strong>${preferences.fontSizePx}px</strong></span>
      <input type="range" min="12" max="24" step="1" data-vi-setting="fontSizePx" value="${preferences.fontSizePx}" />
    </label>

    <label class="vi-field">
      <span>Background opacity: <strong>${Math.round(preferences.backgroundOpacity * 100)}%</strong></span>
      <input type="range" min="0.45" max="1" step="0.05" data-vi-setting="backgroundOpacity" value="${preferences.backgroundOpacity}" />
    </label>

    <div class="vi-field-row" style="padding-top:8px;border-top:1px solid rgba(148,163,184,0.14);">
      <div>
        <div style="font-weight:600;color:#fbbf24;">Mock Preview Mode (Dev Only)</div>
        <div style="font-size:11px;color:#94a3b8;">Displays clearly labeled [MOCK] subtitles without capturing real audio.</div>
      </div>
      <input type="checkbox" data-vi-setting="enableMockPreview" ${
        preferences.enableMockPreview ? 'checked' : ''
      } />
    </div>

    <div style="margin-top:8px;">
      <button type="button" class="vi-btn" data-vi-action="reset-position">Reset Window Position</button>
    </div>
  `;
}
