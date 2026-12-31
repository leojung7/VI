export const FLOATING_WINDOW_CSS = `
:host {
  all: initial;
  font-family: Inter, 'Noto Sans JP', system-ui, -apple-system, sans-serif;
  color: #f1f5f9;
  font-size: 14px;
  line-height: 1.5;
  --vi-bg-opacity: 0.9;
  --vi-font-size: 15px;
  --vi-accent: #38bdf8;
  --vi-success: #34d399;
  --vi-warning: #fbbf24;
  --vi-danger: #f87171;
  --vi-border: rgba(148, 163, 184, 0.24);
}

*, *::before, *::after {
  box-sizing: border-box;
}

.vi-shell {
  position: fixed;
  z-index: 2147483640;
  display: flex;
  flex-direction: column;
  background: rgba(8, 13, 25, var(--vi-bg-opacity));
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid var(--vi-border);
  border-radius: 14px;
  box-shadow: 0 24px 64px -20px rgba(0, 0, 0, 0.85);
  color: #f1f5f9;
  overflow: hidden;
  max-width: calc(100vw - 16px);
  max-height: calc(100vh - 16px);
  user-select: none;
}

.vi-shell.compact {
  width: min(460px, calc(100vw - 20px));
}

.vi-shell.minimized {
  width: auto;
  border-radius: 999px;
}

.vi-shell.expanded {
  min-width: 320px;
  min-height: 300px;
}

.vi-pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  background: transparent;
  border: none;
  color: #f1f5f9;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.vi-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  background: rgba(255, 255, 255, 0.03);
  border-bottom: 1px solid rgba(148, 163, 184, 0.14);
  cursor: grab;
  touch-action: none;
}

.vi-header:active {
  cursor: grabbing;
}

.vi-brand {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.vi-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #64748b;
  flex-shrink: 0;
}

.vi-dot.active {
  background: var(--vi-success);
  box-shadow: 0 0 0 3px rgba(52, 211, 153, 0.22);
  animation: vi-pulse 1.5s infinite ease-in-out;
}

.vi-dot.paused, .vi-dot.requesting {
  background: var(--vi-warning);
}

.vi-dot.error {
  background: var(--vi-danger);
}

@keyframes vi-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
}

.vi-status-pill {
  font-size: 10px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.12);
  color: #cbd5e1;
  white-space: nowrap;
}

.vi-status-pill.mock {
  color: var(--vi-warning);
  background: rgba(251, 191, 36, 0.14);
}

.vi-status-pill.active {
  color: var(--vi-success);
  background: rgba(52, 211, 153, 0.14);
}

.vi-header-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.vi-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  font-size: 13px;
}

.vi-icon-btn:hover {
  color: #f1f5f9;
  background: rgba(148, 163, 184, 0.16);
}

.vi-icon-btn:focus-visible,
.vi-btn:focus-visible,
.vi-tab:focus-visible,
.vi-pill-btn:focus-visible,
.vi-textarea:focus-visible,
.vi-input:focus-visible {
  outline: 2px solid var(--vi-accent);
  outline-offset: 1px;
}

.vi-tabs {
  display: flex;
  gap: 2px;
  padding: 6px 8px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.14);
  overflow-x: auto;
}

.vi-tab {
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 11.5px;
  font-weight: 600;
  padding: 5px 9px;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
}

.vi-tab:hover {
  color: #e2e8f0;
  background: rgba(148, 163, 184, 0.1);
}

.vi-tab.active {
  color: var(--vi-accent);
  background: rgba(56, 189, 248, 0.14);
}

.vi-body {
  padding: 12px 14px;
  overflow-y: auto;
  flex: 1;
  user-select: text;
}

.vi-subtitle-en {
  font-size: var(--vi-font-size);
  font-weight: 600;
  color: #f8fafc;
  line-height: 1.42;
  margin-bottom: 5px;
}

.vi-subtitle-ja {
  font-size: max(12px, calc(var(--vi-font-size) - 2px));
  color: #cbd5e1;
  font-family: 'Noto Sans KR', 'Noto Sans JP', Inter, sans-serif;
  line-height: 1.45;
  word-break: break-word;
}

.vi-subtitle-ja.interim {
  color: #94a3b8;
  font-style: italic;
}

.vi-subtitle-interim-note {
  font-size: 11.5px;
  color: #7dd3fc;
  margin-bottom: 4px;
}

.vi-interim-tag {
  font-size: 9.5px;
  font-style: normal;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #fbbf24;
  background: rgba(251, 191, 36, 0.14);
  padding: 1px 5px;
  border-radius: 4px;
  margin-left: 4px;
}

.vi-segment.interim {
  border-style: dashed;
  border-color: rgba(56, 189, 248, 0.35);
}

.vi-lang-select {
  background: rgba(15, 23, 42, 0.9);
  border: 1px solid rgba(148, 163, 184, 0.28);
  color: #e2e8f0;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  padding: 3px 6px;
  cursor: pointer;
}

.vi-status-pill.connecting,
.vi-status-pill.reconnecting {
  color: var(--vi-warning);
  background: rgba(251, 191, 36, 0.14);
}

.vi-status-pill.listening,
.vi-status-pill.transcribing,
.vi-status-pill.translating {
  color: var(--vi-accent);
  background: rgba(56, 189, 248, 0.14);
}

.vi-status-pill.error {
  color: var(--vi-danger);
  background: rgba(248, 113, 113, 0.14);
}

.vi-empty {
  color: #94a3b8;
  font-size: 12.5px;
  line-height: 1.55;
}

.vi-error {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(248, 113, 113, 0.14);
  border: 1px solid rgba(248, 113, 113, 0.35);
  color: #fecaca;
  font-size: 12px;
}

.vi-controls-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 12px;
  border-top: 1px solid rgba(148, 163, 184, 0.12);
  background: rgba(2, 6, 23, 0.45);
}

.vi-btn-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.vi-btn {
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(30, 41, 59, 0.85);
  color: #f1f5f9;
  font-size: 11.5px;
  font-weight: 600;
  padding: 5px 10px;
  border-radius: 7px;
  cursor: pointer;
}

.vi-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.vi-btn.primary {
  background: linear-gradient(135deg, #38bdf8, #0ea5e9);
  border-color: transparent;
  color: #03111c;
}

.vi-btn.danger {
  background: rgba(248, 113, 113, 0.15);
  border-color: rgba(248, 113, 113, 0.38);
  color: #fca5a5;
}

.vi-meter {
  flex: 1;
  max-width: 72px;
  height: 5px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.18);
  overflow: hidden;
}

.vi-meter-fill {
  height: 100%;
  background: linear-gradient(90deg, #34d399, #38bdf8);
  transition: width 160ms ease;
}

.vi-transcript-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.vi-segment {
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.14);
  background: rgba(15, 23, 42, 0.55);
}

.vi-seg-meta {
  display: flex;
  justify-content: space-between;
  font-size: 10.5px;
  color: #7dd3fc;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  margin-bottom: 3px;
}

.vi-badge-inline {
  font-size: 10px;
  font-weight: 600;
  color: var(--vi-warning);
}

.vi-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-bottom: 12px;
  font-size: 12px;
}

.vi-field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 11px;
  font-size: 12px;
}

.vi-textarea, .vi-input {
  width: 100%;
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 8px;
  color: #f1f5f9;
  padding: 8px 10px;
  font: inherit;
  font-size: 12.5px;
}

.vi-textarea {
  resize: vertical;
  min-height: 68px;
}

.vi-note-item {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(148, 163, 184, 0.14);
  margin-top: 8px;
  font-size: 12.5px;
}

.vi-resize-handle {
  position: absolute;
  left: 0;
  top: 0;
  width: 14px;
  height: 14px;
  cursor: nwse-resize;
  background: linear-gradient(135deg, rgba(56, 189, 248, 0.5) 0%, transparent 55%);
  border-top-left-radius: 12px;
}

@media (max-width: 520px) {
  .vi-shell.compact,
  .vi-shell.expanded {
    left: 8px !important;
    right: 8px !important;
    bottom: 8px !important;
    width: auto !important;
  }
}
`;
