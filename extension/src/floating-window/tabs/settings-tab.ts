import { SUPPORTED_SOURCE_LANGUAGES } from '@vi/shared';
import { escapeHtml, type FloatingWindowState } from '../types';

export function renderSettingsTab(state: FloatingWindowState): string {
  const { preferences } = state;
  const langOptions = SUPPORTED_SOURCE_LANGUAGES.map(
    (lang) =>
      `<option value="${lang.code}" ${
        preferences.sourceLanguage === lang.code ? 'selected' : ''
      }>${escapeHtml(lang.label)} (${lang.code})</option>`,
  ).join('');

  return `
    <label class="vi-field">
      <span>Source language (Target: English)</span>
      <select class="vi-input" data-vi-setting="sourceLanguage">
        ${langOptions}
      </select>
    </label>

    <div class="vi-field-row">
      <label for="vi-show-en">Show English translation</label>
      <input id="vi-show-en" type="checkbox" data-vi-setting="showTranslatedText" ${
        preferences.showTranslatedText ? 'checked' : ''
      } />
    </div>

    <div class="vi-field-row">
      <label for="vi-show-orig">Show original Korean / Japanese text</label>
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

    <div style="padding-top:8px;margin-top:6px;border-top:1px solid rgba(148,163,184,0.14);">
      <label class="vi-field">
        <span>VI Backend WebSocket URL (no API keys stored here)</span>
        <input class="vi-input" type="url" data-vi-setting="backendUrl" placeholder="ws://localhost:8787" value="${escapeHtml(preferences.backendUrl)}" />
      </label>
      <label class="vi-field">
        <span>Backend Session Token (optional, stored locally)</span>
        <input class="vi-input" type="password" data-vi-action-input="backendToken" placeholder="Leave blank if server has no token" />
        <button type="button" class="vi-btn" data-vi-action="save-token" style="align-self:flex-start;margin-top:4px;">Save Session Token</button>
      </label>
    </div>

    <div class="vi-field-row" style="padding-top:8px;border-top:1px solid rgba(148,163,184,0.14);">
      <div>
        <div style="font-weight:600;color:#fbbf24;">Mock Preview Mode (Dev Only)</div>
        <div style="font-size:11px;color:#94a3b8;">Displays clearly labeled [MOCK] Korean/Japanese samples without real audio or backend calls.</div>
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
