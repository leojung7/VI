import { escapeHtml, formatTimeMs, type FloatingWindowState } from '../types';

export function renderNotesTab(state: FloatingWindowState): string {
  const existing = state.notes
    .map(
      (note) => `
        <div class="vi-note-item">
          <div class="vi-seg-meta">
            <span>${formatTimeMs(note.timestampMs)}</span>
            <span>NOTE</span>
          </div>
          <div>${escapeHtml(note.content)}</div>
        </div>
      `,
    )
    .join('');

  return `
    <form data-vi-note-form>
      <label class="vi-field">
        <span>Add timestamped note (<span data-vi-note-timestamp>${formatTimeMs(state.currentTimeMs)}</span>)</span>
        <textarea class="vi-textarea" name="content" placeholder="Write a takeaway or phrase to remember..."></textarea>
      </label>
      <button type="submit" class="vi-btn primary">Save Note</button>
    </form>
    ${existing || `<p class="vi-empty" style="margin-top:10px;">No notes saved for this video yet.</p>`}
  `;
}
