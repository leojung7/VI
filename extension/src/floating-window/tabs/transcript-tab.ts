import { escapeHtml, formatTimeMs, type FloatingWindowState } from '../types';

export function renderTranscriptTab(state: FloatingWindowState): string {
  if (state.transcripts.length === 0) {
    return `
      <div class="vi-empty">
        No transcript segments yet.<br/>
        Finalized Korean and Japanese segments preserve stable IDs and timestamps via <code>TranscriptService</code>.
      </div>
    `;
  }

  const translationMap = new Map(state.translations.map((t) => [t.sourceSegmentId, t]));
  const items = state.transcripts
    .map((seg) => {
      const tr = translationMap.get(seg.id);
      const isInterim = seg.status === 'partial';
      const badge = seg.isMock ? 'MOCK' : isInterim ? 'PROVISIONAL' : 'FINAL';
      return `
        <article class="vi-segment ${isInterim ? 'interim' : ''}" data-segment-id="${escapeHtml(seg.id)}">
          <div class="vi-seg-meta">
            <span>${formatTimeMs(seg.startMs)} – ${formatTimeMs(seg.endMs)} · ${escapeHtml(seg.language)}</span>
            <span>${badge}</span>
          </div>
          ${
            state.preferences.showOriginalText
              ? `<div class="vi-subtitle-ja">${escapeHtml(seg.text)}</div>`
              : ''
          }
          ${
            state.preferences.showTranslatedText && tr
              ? `<div style="margin-top:4px;font-size:12.5px;color:#f8fafc;">${escapeHtml(tr.translatedText)}</div>`
              : ''
          }
        </article>
      `;
    })
    .join('');

  return `<div class="vi-transcript-list">${items}</div>`;
}
