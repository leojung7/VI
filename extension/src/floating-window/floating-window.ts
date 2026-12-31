import {
  DEFAULT_FLOATING_WINDOW_PREFERENCES,
  SUPPORTED_SOURCE_LANGUAGES,
  type FloatingWindowTab,
  type SourceLanguageCode,
} from '@vi/shared';
import { FLOATING_WINDOW_CSS } from './styles';
import { escapeHtml, type FloatingWindowActions, type FloatingWindowState } from './types';
import { renderSubtitleTab } from './tabs/subtitle-tab';
import { renderTranscriptTab } from './tabs/transcript-tab';
import { renderAskTab } from './tabs/ask-tab';
import { renderLearnTab } from './tabs/learn-tab';
import { renderNotesTab } from './tabs/notes-tab';
import { renderSettingsTab } from './tabs/settings-tab';

const HOST_ID = 'vi-floating-window-host';

const TABS: ReadonlyArray<{ id: FloatingWindowTab; label: string }> = [
  { id: 'subtitle', label: 'Subtitle' },
  { id: 'transcript', label: 'Transcript' },
  { id: 'ask', label: 'Ask VI' },
  { id: 'learn', label: 'Learn' },
  { id: 'notes', label: 'Notes' },
  { id: 'settings', label: 'Settings' },
];

export class FloatingWindow {
  private host: HTMLDivElement;
  private shadow: ShadowRoot;
  private state: FloatingWindowState;
  private actions: FloatingWindowActions;
  private visible = true;
  private dragCleanup: (() => void) | null = null;
  private resizeCleanup: (() => void) | null = null;
  private keyHandler: (e: KeyboardEvent) => void;

  constructor(initialState: FloatingWindowState, actions: FloatingWindowActions) {
    this.state = initialState;
    this.actions = actions;

    // Reuse existing host if somehow left behind
    const existing = document.getElementById(HOST_ID) as HTMLDivElement | null;
    if (existing) {
      existing.remove();
    }

    this.host = document.createElement('div');
    this.host.id = HOST_ID;
    this.shadow = this.host.attachShadow({ mode: 'open' });

    const styleEl = document.createElement('style');
    styleEl.textContent = FLOATING_WINDOW_CSS;
    this.shadow.appendChild(styleEl);

    const container = document.createElement('div');
    container.className = 'vi-mount';
    this.shadow.appendChild(container);

    this.keyHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.visible && this.state.preferences.mode === 'expanded') {
        this.actions.updatePreferences({ mode: 'compact' });
      }
    };
    document.addEventListener('keydown', this.keyHandler);

    this.attachToOptimalRoot();
    this.render();
  }

  attachToOptimalRoot(): void {
    const targetParent = document.fullscreenElement ?? document.body ?? document.documentElement;
    if (this.host.parentElement !== targetParent) {
      targetParent.appendChild(this.host);
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.host.style.display = visible ? 'block' : 'none';
  }

  isVisible(): boolean {
    return this.visible;
  }

  updateState(next: Partial<FloatingWindowState>): void {
    const prev = this.state;
    this.state = { ...prev, ...next };

    // Skip full re-render when echoed preferences match current preferences (prevents destroying
    // active focus/typing right after clicking a tab or changing a control).
    const prefsUnchanged =
      next.preferences === undefined ||
      JSON.stringify(next.preferences) === JSON.stringify(prev.preferences);

    const onlyAudioLevelChanged =
      prefsUnchanged &&
      next.translationStatus === undefined &&
      next.translationDetail === undefined &&
      next.transcripts === undefined &&
      next.translations === undefined &&
      next.notes === undefined &&
      next.currentTimeMs === undefined &&
      next.session !== undefined &&
      next.session.state === prev.session.state &&
      next.session.isMockMode === prev.session.isMockMode &&
      next.session.error?.message === prev.session.error?.message;

    if (onlyAudioLevelChanged) {
      this.patchAudioLevel(this.state.session.audioLevel);
      return;
    }

    const onlyTimeChanged =
      prefsUnchanged &&
      next.translationStatus === undefined &&
      next.translationDetail === undefined &&
      next.session === undefined &&
      next.transcripts === undefined &&
      next.translations === undefined &&
      next.notes === undefined &&
      next.currentTimeMs !== undefined;

    if (onlyTimeChanged) {
      this.patchCurrentTime(this.state.currentTimeMs);
      return;
    }

    if (
      prefsUnchanged &&
      next.translationStatus === undefined &&
      next.translationDetail === undefined &&
      next.session === undefined &&
      next.transcripts === undefined &&
      next.translations === undefined &&
      next.notes === undefined &&
      next.currentTimeMs === undefined
    ) {
      return;
    }

    this.render();
  }

  private patchAudioLevel(level: number): void {
    const fill = this.shadow.querySelector<HTMLElement>('.vi-meter-fill');
    if (fill) {
      const pct = Math.round(Math.min(1, Math.max(0, level)) * 100);
      fill.style.width = `${pct}%`;
    }
  }

  private patchCurrentTime(currentTimeMs: number | null): void {
    const label = this.shadow.querySelector<HTMLElement>('[data-vi-note-timestamp]');
    if (label) {
      const totalSec =
        typeof currentTimeMs === 'number' && Number.isFinite(currentTimeMs) && currentTimeMs >= 0
          ? Math.floor(currentTimeMs / 1000)
          : 0;
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      label.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
  }

  destroy(): void {
    this.dragCleanup?.();
    this.resizeCleanup?.();
    document.removeEventListener('keydown', this.keyHandler);
    this.host.remove();
  }

  private renderTabBody(): string {
    const { preferences } = this.state;
    if (preferences.mode === 'compact') {
      return renderSubtitleTab(this.state);
    }
    switch (preferences.activeTab) {
      case 'subtitle':
        return renderSubtitleTab(this.state);
      case 'transcript':
        return renderTranscriptTab(this.state);
      case 'ask':
        return renderAskTab();
      case 'learn':
        return renderLearnTab();
      case 'notes':
        return renderNotesTab(this.state);
      case 'settings':
        return renderSettingsTab(this.state);
    }
  }

  private render(): void {
    const mount = this.shadow.querySelector('.vi-mount');
    if (!mount) return;

    // Preserve in-progress Notes textarea draft/focus if a background state update triggers re-render.
    const prevTextarea = this.shadow.querySelector<HTMLTextAreaElement>('textarea[name="content"]');
    const savedDraft = prevTextarea ? prevTextarea.value : null;
    const savedFocused = prevTextarea ? this.shadow.activeElement === prevTextarea : false;

    const { preferences, session } = this.state;
    this.host.style.setProperty('--vi-font-size', `${preferences.fontSizePx}px`);
    this.host.style.setProperty('--vi-bg-opacity', String(preferences.backgroundOpacity));

    const posStyle = `right:${preferences.position.right}px;bottom:${preferences.position.bottom}px;`;

    if (preferences.mode === 'minimized') {
      mount.innerHTML = `
        <div class="vi-shell minimized" style="${posStyle}" role="region" aria-label="VI minimized">
          <button type="button" class="vi-pill-btn" data-vi-action="restore" title="Restore VI floating window">
            <span class="vi-dot ${session.state}"></span>
            <span>VI</span>
          </button>
        </div>
      `;
      this.bindEvents();
      return;
    }

    const sizeStyle =
      preferences.mode === 'expanded'
        ? `width:${preferences.expandedSize.width}px;height:${preferences.expandedSize.height}px;`
        : '';

    const trStatus = this.state.translationStatus;
    const statusLabelMap: Record<string, string> = {
      connecting: 'CONNECTING',
      listening: 'LISTENING',
      transcribing: 'TRANSCRIBING',
      translating: 'TRANSLATING',
      active: session.isMockMode ? 'MOCK' : 'ACTIVE',
      paused: 'PAUSED',
      reconnecting: 'RECONNECTING',
      error: 'ERROR',
      stopped: 'STOPPED',
    };
    const statusLabel =
      session.isMockMode && session.state === 'active'
        ? 'MOCK'
        : trStatus !== 'idle' && statusLabelMap[trStatus]
          ? statusLabelMap[trStatus]!
          : session.state === 'active'
            ? 'CAPTURING'
            : session.state === 'paused'
              ? 'PAUSED'
              : session.state === 'requesting'
                ? 'STARTING'
                : session.state === 'error'
                  ? 'ERROR'
                  : 'IDLE';

    const statusClass =
      session.isMockMode && session.state === 'active'
        ? 'mock'
        : trStatus !== 'idle'
          ? trStatus
          : session.state;
    const isExpanded = preferences.mode === 'expanded';
    const langOptions = SUPPORTED_SOURCE_LANGUAGES.map(
      (lang) =>
        `<option value="${lang.code}" ${
          preferences.sourceLanguage === lang.code ? 'selected' : ''
        }>${lang.shortLabel} → EN</option>`,
    ).join('');

    mount.innerHTML = `
      <div class="vi-shell ${preferences.mode}" style="${posStyle}${sizeStyle}" role="region" aria-label="VI Video Intelligence floating window">
        ${isExpanded ? '<div class="vi-resize-handle" data-vi-resize title="Drag to resize"></div>' : ''}
        <div class="vi-header" data-vi-drag>
          <div class="vi-brand">
            <span class="vi-dot ${session.state}" aria-hidden="true"></span>
            <span>VI</span>
            <span class="vi-status-pill ${statusClass}">${statusLabel}</span>
          </div>
          <div class="vi-header-actions">
            <button type="button" class="vi-icon-btn" data-vi-action="open-settings" title="Settings" aria-label="Settings">⚙</button>
            <button type="button" class="vi-icon-btn" data-vi-action="toggle-expand" title="${isExpanded ? 'Compact mode' : 'Expand workspace'}" aria-label="${isExpanded ? 'Compact mode' : 'Expand workspace'}">${isExpanded ? '⤡' : '⤢'}</button>
            <button type="button" class="vi-icon-btn" data-vi-action="minimize" title="Minimize" aria-label="Minimize">–</button>
            <button type="button" class="vi-icon-btn" data-vi-action="close" title="Close" aria-label="Close">×</button>
          </div>
        </div>

        ${
          isExpanded
            ? `<div class="vi-tabs" role="tablist" aria-label="VI sections">
                ${TABS.map(
                  (tab) => `
                  <button type="button" role="tab" aria-selected="${preferences.activeTab === tab.id}" class="vi-tab ${
                    preferences.activeTab === tab.id ? 'active' : ''
                  }" data-vi-tab="${tab.id}">${tab.label}</button>
                `,
                ).join('')}
              </div>`
            : ''
        }

        <div class="vi-body" role="tabpanel">
          ${this.renderTabBody()}
          ${session.error ? `<div class="vi-error" role="alert">${escapeHtml(session.error.message)}</div>` : ''}
        </div>

        <div class="vi-controls-bar">
          <div class="vi-btn-group">
            ${
              session.state === 'active'
                ? `<button type="button" class="vi-btn" data-vi-capture="pause">Pause</button>`
                : session.state === 'paused'
                  ? `<button type="button" class="vi-btn primary" data-vi-capture="resume">Resume</button>`
                  : `<button type="button" class="vi-btn primary" data-vi-capture="start">${
                      preferences.enableMockPreview ? 'Start Mock' : 'Start Translation'
                    }</button>`
            }
            <button type="button" class="vi-btn danger" data-vi-capture="stop" ${
              session.state === 'idle' || session.state === 'error' ? 'disabled' : ''
            }>Stop</button>
          </div>

          <select class="vi-lang-select" data-vi-setting="sourceLanguage" aria-label="Source language">
            ${langOptions}
          </select>

          <div class="vi-meter" aria-label="Tab audio level">
            <div class="vi-meter-fill" style="width:${Math.round(session.audioLevel * 100)}%"></div>
          </div>
        </div>
      </div>
    `;

    this.bindEvents();

    if (savedDraft !== null && savedDraft.length > 0) {
      const nextTextarea = this.shadow.querySelector<HTMLTextAreaElement>('textarea[name="content"]');
      if (nextTextarea) {
        nextTextarea.value = savedDraft;
        if (savedFocused) {
          nextTextarea.focus();
        }
      }
    }
  }

  private bindEvents(): void {
    const shell = this.shadow.querySelector('.vi-shell') as HTMLElement | null;
    if (!shell) return;

    // Button actions
    this.shadow.querySelectorAll<HTMLElement>('[data-vi-action]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = el.dataset['viAction'];
        switch (action) {
          case 'restore':
            this.actions.updatePreferences({ mode: 'compact' });
            break;
          case 'minimize':
            this.actions.updatePreferences({ mode: 'minimized' });
            break;
          case 'toggle-expand':
            this.actions.updatePreferences({
              mode: this.state.preferences.mode === 'expanded' ? 'compact' : 'expanded',
            });
            break;
          case 'open-settings':
            this.actions.updatePreferences({ mode: 'expanded', activeTab: 'settings' });
            break;
          case 'reset-position':
            this.actions.updatePreferences({
              position: { ...DEFAULT_FLOATING_WINDOW_PREFERENCES.position },
              expandedSize: { ...DEFAULT_FLOATING_WINDOW_PREFERENCES.expandedSize },
            });
            break;
          case 'save-token': {
            const tokenInput = this.shadow.querySelector<HTMLInputElement>('[data-vi-action-input="backendToken"]');
            if (tokenInput) {
              this.actions.setBackendToken(tokenInput.value.trim());
              tokenInput.value = '';
            }
            break;
          }
          case 'close':
            this.actions.close();
            break;
        }
      });
    });

    // Tabs
    this.shadow.querySelectorAll<HTMLElement>('[data-vi-tab]').forEach((el) => {
      el.addEventListener('click', () => {
        const tab = el.dataset['viTab'] as FloatingWindowTab | undefined;
        if (tab) {
          this.actions.updatePreferences({ activeTab: tab });
        }
      });
    });

    // Capture controls
    this.shadow.querySelectorAll<HTMLElement>('[data-vi-capture]').forEach((el) => {
      el.addEventListener('click', () => {
        const cmd = el.dataset['viCapture'] as 'start' | 'pause' | 'resume' | 'stop' | undefined;
        if (!cmd) return;
        this.actions.controlCapture(cmd, this.state.preferences.enableMockPreview);
      });
    });

    // Settings inputs
    this.shadow.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-vi-setting]').forEach((input) => {
      input.addEventListener('change', () => {
        const key = input.dataset['viSetting'];
        if (key === 'showOriginalText' && input instanceof HTMLInputElement) {
          this.actions.updatePreferences({ showOriginalText: input.checked });
        } else if (key === 'showTranslatedText' && input instanceof HTMLInputElement) {
          this.actions.updatePreferences({ showTranslatedText: input.checked });
        } else if (key === 'fontSizePx') {
          this.actions.updatePreferences({ fontSizePx: Number(input.value) });
        } else if (key === 'backgroundOpacity') {
          this.actions.updatePreferences({ backgroundOpacity: Number(input.value) });
        } else if (key === 'sourceLanguage') {
          this.actions.setSourceLanguage(input.value as SourceLanguageCode);
        } else if (key === 'backendUrl') {
          this.actions.updatePreferences({ backendUrl: input.value.trim() });
        } else if (key === 'enableMockPreview' && input instanceof HTMLInputElement) {
          this.actions.toggleMockPreview(input.checked);
        }
      });
    });

    // Note form
    const noteForm = this.shadow.querySelector<HTMLFormElement>('[data-vi-note-form]');
    if (noteForm) {
      noteForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const textarea = noteForm.querySelector('textarea');
        const value = textarea?.value.trim() ?? '';
        if (!value) return;
        if (textarea) textarea.value = '';
        this.actions.addNote(value);
      });
    }

    // Drag handle
    const dragHandle = this.shadow.querySelector<HTMLElement>('[data-vi-drag]');
    this.dragCleanup?.();
    this.dragCleanup = null;
    if (dragHandle) {
      const onPointerDown = (e: PointerEvent) => {
        if ((e.target as HTMLElement).closest('button')) return;
        e.preventDefault();
        const startX = e.clientX;
        const startY = e.clientY;
        const startRight = this.state.preferences.position.right;
        const startBottom = this.state.preferences.position.bottom;

        const onMove = (me: PointerEvent) => {
          const dx = me.clientX - startX;
          const dy = me.clientY - startY;
          const maxRight = Math.max(8, window.innerWidth - shell.offsetWidth - 8);
          const maxBottom = Math.max(8, window.innerHeight - shell.offsetHeight - 8);
          const right = Math.min(maxRight, Math.max(8, startRight - dx));
          const bottom = Math.min(maxBottom, Math.max(8, startBottom - dy));
          shell.style.right = `${right}px`;
          shell.style.bottom = `${bottom}px`;
        };

        const onUp = (ue: PointerEvent) => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          const dx = ue.clientX - startX;
          const dy = ue.clientY - startY;
          const maxRight = Math.max(8, window.innerWidth - shell.offsetWidth - 8);
          const maxBottom = Math.max(8, window.innerHeight - shell.offsetHeight - 8);
          const right = Math.round(Math.min(maxRight, Math.max(8, startRight - dx)));
          const bottom = Math.round(Math.min(maxBottom, Math.max(8, startBottom - dy)));
          this.actions.updatePreferences({ position: { right, bottom } });
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      };
      dragHandle.addEventListener('pointerdown', onPointerDown);
      this.dragCleanup = () => dragHandle.removeEventListener('pointerdown', onPointerDown);
    }

    // Resize handle (top-left corner since window is anchored bottom-right)
    const resizeHandle = this.shadow.querySelector<HTMLElement>('[data-vi-resize]');
    this.resizeCleanup?.();
    this.resizeCleanup = null;
    if (resizeHandle) {
      const onPointerDown = (e: PointerEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const startX = e.clientX;
        const startY = e.clientY;
        const startW = this.state.preferences.expandedSize.width;
        const startH = this.state.preferences.expandedSize.height;

        const onMove = (me: PointerEvent) => {
          const width = Math.min(window.innerWidth - 24, Math.max(320, startW + (startX - me.clientX)));
          const height = Math.min(window.innerHeight - 24, Math.max(340, startH + (startY - me.clientY)));
          shell.style.width = `${width}px`;
          shell.style.height = `${height}px`;
        };

        const onUp = (ue: PointerEvent) => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          const width = Math.round(
            Math.min(window.innerWidth - 24, Math.max(320, startW + (startX - ue.clientX))),
          );
          const height = Math.round(
            Math.min(window.innerHeight - 24, Math.max(340, startH + (startY - ue.clientY))),
          );
          this.actions.updatePreferences({ expandedSize: { width, height } });
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      };
      resizeHandle.addEventListener('pointerdown', onPointerDown);
      this.resizeCleanup = () => resizeHandle.removeEventListener('pointerdown', onPointerDown);
    }
  }
}
