import {
  DEFAULT_FLOATING_WINDOW_PREFERENCES,
  isExtensionMessage,
  type CaptureSessionInfo,
  type FloatingWindowPreferences,
  type PlaybackState,
  type TranslationPipelineStatus,
  type UserNote,
} from '@vi/shared';
import { createIdleCaptureSession } from '../audio/capture-controller';
import { FloatingWindow } from '../floating-window/floating-window';
import { sendRuntimeMessage } from '../messaging';

declare global {
  interface Window {
    __viContentScriptLoaded?: boolean;
  }
}

if (!window.__viContentScriptLoaded) {
  window.__viContentScriptLoaded = true;

  let floatingWindow: FloatingWindow | null = null;
  let currentPrefs: FloatingWindowPreferences = { ...DEFAULT_FLOATING_WINDOW_PREFERENCES };
  let currentSession: CaptureSessionInfo = createIdleCaptureSession();
  let currentTranslationStatus: TranslationPipelineStatus = 'idle';
  let currentTranslationDetail: string | undefined;
  const localNotes: UserNote[] = [];
  let lastPushedUrl = '';
  let lastPushedState: PlaybackState = 'unknown';
  let lastPushedTimeMs: number | null = null;

  function detectVideoState(): {
    hasVideoElement: boolean;
    playbackState: PlaybackState;
    currentTimeMs: number | null;
  } {
    const video = document.querySelector('video');
    if (!video) {
      return { hasVideoElement: false, playbackState: 'unknown', currentTimeMs: null };
    }
    const playbackState: PlaybackState = video.ended
      ? 'ended'
      : video.paused
        ? 'paused'
        : video.readyState < 3
          ? 'buffering'
          : 'playing';
    const currentTimeMs = Number.isFinite(video.currentTime)
      ? Math.round(video.currentTime * 1000)
      : null;
    return { hasVideoElement: true, playbackState, currentTimeMs };
  }

  function pushMetadata(): void {
    const info = detectVideoState();
    const url = window.location.href;
    const changed =
      url !== lastPushedUrl ||
      info.playbackState !== lastPushedState ||
      info.currentTimeMs !== lastPushedTimeMs;
    if (!changed) return;

    lastPushedUrl = url;
    lastPushedState = info.playbackState;
    lastPushedTimeMs = info.currentTimeMs;

    void sendRuntimeMessage({
      type: 'vi:page-metadata',
      pageUrl: url,
      pageTitle: document.title,
      playbackState: info.playbackState,
      currentTimeMs: info.currentTimeMs,
      hasVideoElement: info.hasVideoElement,
    });
    floatingWindow?.updateState({ currentTimeMs: info.currentTimeMs });
  }

  function mountOrToggleWindow(forceShow = false): void {
    if (!floatingWindow) {
      floatingWindow = new FloatingWindow(
        {
          preferences: currentPrefs,
          session: currentSession,
          translationStatus: currentTranslationStatus,
          translationDetail: currentTranslationDetail,
          transcripts: [],
          translations: [],
          notes: localNotes,
          currentTimeMs: detectVideoState().currentTimeMs,
        },
        {
          updatePreferences: (patch) => {
            currentPrefs = {
              ...currentPrefs,
              ...patch,
              position: patch.position
                ? { ...currentPrefs.position, ...patch.position }
                : currentPrefs.position,
              expandedSize: patch.expandedSize
                ? { ...currentPrefs.expandedSize, ...patch.expandedSize }
                : currentPrefs.expandedSize,
            };
            floatingWindow?.updateState({ preferences: currentPrefs });
            void sendRuntimeMessage({ type: 'vi:preferences-update', patch });
          },
          setSourceLanguage: (sourceLanguage) => {
            currentPrefs = { ...currentPrefs, sourceLanguage };
            floatingWindow?.updateState({ preferences: currentPrefs });
            void sendRuntimeMessage({ type: 'vi:source-language-change', sourceLanguage });
          },
          setBackendToken: (token) => {
            void sendRuntimeMessage({ type: 'vi:backend-token-set', token });
          },
          controlCapture: (action, mockMode) => {
            void sendRuntimeMessage<CaptureSessionInfo>({
              type: 'vi:capture-control',
              action,
              mockMode,
            }).then((res) => {
              if (res.data) {
                currentSession = res.data;
                floatingWindow?.updateState({ session: currentSession });
              }
            });
          },
          toggleMockPreview: (enabled) => {
            currentPrefs = { ...currentPrefs, enableMockPreview: enabled };
            floatingWindow?.updateState({ preferences: currentPrefs });
            void sendRuntimeMessage({ type: 'vi:mock-demo-toggle', enabled });
          },
          addNote: (content) => {
            const info = detectVideoState();
            const now = Date.now();
            const note: UserNote = {
              id: `note-${now}`,
              content,
              timestampMs: info.currentTimeMs ?? undefined,
              tags: [],
              createdAt: now,
              updatedAt: now,
            };
            localNotes.unshift(note);
            floatingWindow?.updateState({ notes: [...localNotes] });
            void sendRuntimeMessage({
              type: 'vi:note-add',
              note: {
                content,
                timestampMs: info.currentTimeMs ?? undefined,
                tags: [],
              },
            });
          },
          close: () => {
            floatingWindow?.setVisible(false);
          },
        },
      );
      floatingWindow.setVisible(true);
      return;
    }

    if (forceShow) {
      floatingWindow.setVisible(true);
    } else {
      floatingWindow.setVisible(!floatingWindow.isVisible());
    }
  }

  // Hydrate initial preferences & session status from background
  void sendRuntimeMessage<{
    preferences?: FloatingWindowPreferences;
    session?: CaptureSessionInfo;
  }>({ type: 'vi:get-status' }).then((res) => {
    if (res.ok && res.data) {
      if (res.data.preferences) currentPrefs = res.data.preferences;
      if (res.data.session) currentSession = res.data.session;
      floatingWindow?.updateState({
        preferences: currentPrefs,
        session: currentSession,
      });
    }
  });

  // Reparent floating window cleanly when entering/exiting fullscreen video
  document.addEventListener('fullscreenchange', () => {
    floatingWindow?.attachToOptimalRoot();
  });

  // Periodic lightweight video metadata sync (never touches audio or DRM)
  window.setInterval(pushMetadata, 3000);
  pushMetadata();

  chrome.runtime.onMessage.addListener((rawMessage: unknown, _sender, sendResponse) => {
    if (!isExtensionMessage(rawMessage)) return false;

    switch (rawMessage.type) {
      case 'vi:ping':
        sendResponse({ ok: true, data: { source: 'content' } });
        return false;

      case 'vi:toggle-floating-window':
        mountOrToggleWindow(false);
        sendResponse({ ok: true, data: { visible: floatingWindow?.isVisible() ?? false } });
        return false;

      case 'vi:close-floating-window':
        floatingWindow?.setVisible(false);
        sendResponse({ ok: true });
        return false;

      case 'vi:capture-state-updated': {
        const prevState = currentSession.state;
        currentSession = rawMessage.session;
        const justEnteredActive =
          (prevState === 'idle' || prevState === 'error') &&
          (currentSession.state === 'requesting' || currentSession.state === 'active');
        if (justEnteredActive) {
          mountOrToggleWindow(true);
        }
        floatingWindow?.updateState({ session: currentSession });
        sendResponse({ ok: true });
        return false;
      }

      case 'vi:preferences-updated':
        currentPrefs = rawMessage.preferences;
        floatingWindow?.updateState({ preferences: currentPrefs });
        sendResponse({ ok: true });
        return false;

      case 'vi:transcript-update':
        floatingWindow?.updateState({
          transcripts: rawMessage.transcript,
          translations: rawMessage.translations,
        });
        sendResponse({ ok: true });
        return false;

      case 'vi:translation-status':
        currentTranslationStatus = rawMessage.status;
        currentTranslationDetail = rawMessage.detail;
        floatingWindow?.updateState({
          translationStatus: currentTranslationStatus,
          translationDetail: currentTranslationDetail,
        });
        sendResponse({ ok: true });
        return false;

      default:
        return false;
    }
  });
}
