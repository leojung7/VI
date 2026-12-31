import { escapeHtml, type FloatingWindowState } from '../types';

export function renderSubtitleTab(state: FloatingWindowState): string {
  const latestFinal = [...state.translations].reverse().find((t) => t.status === 'finalized') ?? null;
  const latestTranscript = state.transcripts[state.transcripts.length - 1] ?? null;
  const hasInterim = latestTranscript && latestTranscript.status === 'partial';
  const { showOriginalText, showTranslatedText, backendUrl } = state.preferences;

  if (latestFinal || hasInterim) {
    const englishText = latestFinal?.translatedText ?? '';
    const originalText = hasInterim
      ? latestTranscript.text
      : (latestFinal?.sourceText ?? latestTranscript?.text ?? '');

    return `
      ${
        showTranslatedText && englishText
          ? `<div class="vi-subtitle-en">${escapeHtml(englishText)}</div>`
          : ''
      }
      ${
        showTranslatedText && !englishText && hasInterim
          ? `<div class="vi-subtitle-interim-note">Listening — waiting for finalized sentence to translate…</div>`
          : ''
      }
      ${
        showOriginalText && originalText
          ? `<div class="vi-subtitle-ja ${hasInterim ? 'interim' : ''}">${escapeHtml(originalText)}${
              hasInterim ? ' <span class="vi-interim-tag">Provisional</span>' : ''
            }</div>`
          : ''
      }
      ${
        latestFinal?.isMock
          ? `<div class="vi-badge-inline" style="margin-top:6px;">MOCK PREVIEW — Not real AI translation</div>`
          : ''
      }
    `;
  }

  if (state.translationDetail && state.translationStatus !== 'idle') {
    return `<div class="vi-empty">${escapeHtml(state.translationDetail)}</div>`;
  }

  if (state.session.state === 'active' && !state.session.isMockMode) {
    return `
      <div class="vi-empty">
        <strong>Tab audio capture is active</strong> (playback preserved).<br/>
        ${
          backendUrl
            ? 'Listening for Korean or Japanese speech…'
            : 'No VI backend URL is configured yet. Open <strong>Settings</strong> to set your backend WebSocket URL (<code>ws://</code> or <code>wss://</code>) for live Korean/Japanese → English translation.'
        }
      </div>
    `;
  }

  if (state.session.state === 'paused') {
    return `<div class="vi-empty">Translation paused. Click <strong>Resume</strong> to continue.</div>`;
  }

  return `
    <div class="vi-empty">
      Select <strong>Korean</strong>, <strong>Japanese</strong>, or <strong>Auto Detect</strong>, then click
      <strong>Start</strong> to authorize tab audio capture.
      ${
        backendUrl
          ? ''
          : '<br/><span style="color:#fbbf24;">Backend not configured — open Settings to connect your VI server.</span>'
      }
    </div>
  `;
}
