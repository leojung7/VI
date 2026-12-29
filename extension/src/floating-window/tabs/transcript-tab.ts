import { escapeHtml, formatTimeMs, type FloatingWindowState } from '../types';

export function renderTranscriptTab(state: FloatingWindowState): string {
  if (state.transcripts.length === 0) {
    return `
      <div class="vi-empty">
        No transcript segments yet.<br/>
        Finalized segments preserve stable IDs and timestamps via <code>TranscriptService</code>.
      </div>
    `;
  }

  const translationMap = new Map(state.translations.map((t) => [t.sourceSegmentId, t]));
  const items = state.transcripts
    .map((seg) => {
      const tr = translationMap.get(seg.id);
      return `
        <article class="vi-segment" data-segment-id="${escapeHtml(seg.id)}">
          <div class="vi-seg-meta">
            <span>${formatTimeMs(seg.startMs)} – ${formatTimeMs(seg.endMs)}</span>
            <span>${seg.isMock ? 'MOCK' : seg.status.toUpperCase()}</span>
          </div>
          <div class="vi-subtitle-ja">${escapeHtml(seg.text)}</div>
          ${
            tr
              ? `<div style="margin-top:4px;font-size:12.5px;color:#f8fafc;">${escapeHtml(tr.translatedText)}</div>`
              : ''
          }
        </article>
      `;
    })
    .join('');

  return `<div class="vi-transcript-list">${items}</div>`;
}
