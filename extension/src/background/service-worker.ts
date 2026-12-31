import {
  ALLOWED_WEBSITE_ORIGINS,
  PROTOCOL_VERSION,
  STORAGE_KEY_BACKEND_TOKEN,
  isAllowedWebsiteOrigin,
  isExtensionMessage,
  isValidBackendUrl,
  isWebsiteToExtensionMessage,
  validateVideoUrl,
  type CaptureSessionInfo,
  type ExtensionMessage,
  type TranslationPipelineStatus,
  type WebsiteToExtensionResponse,
} from '@vi/shared';
import { CaptureController, createIdleCaptureSession } from '../audio/capture-controller';
import { sendTabMessage } from '../messaging';
import { loadPreferences, savePreferences } from '../services/preferences';
import { SessionService } from '../services/session-service';
import { TranslationWsClient } from '../services/translation-ws-client';

const OFFSCREEN_DOCUMENT_PATH = 'offscreen.html';
const captureController = new CaptureController();
let offscreenCreating: Promise<void> | null = null;
let lastLevelBroadcastAt = 0;

const sessionService = new SessionService({
  onTranscriptUpdate: (transcript, translations) => {
    const tabId = captureController.getSession().tabId;
    if (tabId !== null) {
      void sendTabMessage(tabId, {
        type: 'vi:transcript-update',
        transcript,
        translations,
      });
    }
  },
  onError: (message) => {
    console.warn('[VI]', message);
  },
});

function broadcastTranslationStatus(status: TranslationPipelineStatus, detail?: string): void {
  const tabId = captureController.getSession().tabId;
  if (tabId !== null) {
    void sendTabMessage(tabId, {
      type: 'vi:translation-status',
      status,
      detail,
    });
  }
}

function broadcastTranscripts(): void {
  const tabId = captureController.getSession().tabId;
  if (tabId !== null) {
    void sendTabMessage(tabId, {
      type: 'vi:transcript-update',
      transcript: sessionService.transcriptService.getTranscripts(),
      translations: sessionService.transcriptService.getTranslations(),
    });
  }
}

const wsClient = new TranslationWsClient({
  onStatus: (status, detail) => {
    broadcastTranslationStatus(status, detail);
  },
  onInterimTranscript: (segment) => {
    sessionService.contextService.addTranscript(segment);
    broadcastTranscripts();
  },
  onFinalTranscript: (segment) => {
    sessionService.contextService.addTranscript(segment);
    broadcastTranscripts();
  },
  onFinalTranslation: (translation) => {
    sessionService.contextService.addTranslation(translation);
    broadcastTranscripts();
  },
  onError: (message) => {
    console.warn('[VI backend]', message);
  },
});

async function loadBackendToken(): Promise<string> {
  try {
    const res = await chrome.storage.local.get(STORAGE_KEY_BACKEND_TOKEN);
    const val = res[STORAGE_KEY_BACKEND_TOKEN];
    return typeof val === 'string' ? val.trim() : '';
  } catch {
    return '';
  }
}

function updateBadge(session: CaptureSessionInfo): void {
  const badgeMap: Record<CaptureSessionInfo['state'], { text: string; color: string }> = {
    idle: { text: '', color: '#0ea5e9' },
    requesting: { text: '...', color: '#f59e0b' },
    active: { text: 'REC', color: '#10b981' },
    paused: { text: 'II', color: '#f59e0b' },
    stopping: { text: '...', color: '#64748b' },
    error: { text: '!', color: '#ef4444' },
  };
  const cfg = badgeMap[session.state];
  void chrome.action.setBadgeText({ text: cfg.text });
  void chrome.action.setBadgeBackgroundColor({ color: cfg.color });
}

function broadcastCaptureState(session: CaptureSessionInfo): void {
  updateBadge(session);
  const message: ExtensionMessage = { type: 'vi:capture-state-updated', session };
  // Notify popup / other extension pages
  chrome.runtime.sendMessage(message, () => {
    void chrome.runtime.lastError;
  });
  // Notify active tab floating window
  if (session.tabId !== null) {
    void sendTabMessage(session.tabId, message);
  }
}

async function ensureOffscreenDocument(): Promise<void> {
  const offscreenUrl = chrome.runtime.getURL(OFFSCREEN_DOCUMENT_PATH);
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    documentUrls: [offscreenUrl],
  });
  if (existingContexts.length > 0) return;

  if (offscreenCreating) {
    await offscreenCreating;
    return;
  }

  offscreenCreating = chrome.offscreen.createDocument({
    url: OFFSCREEN_DOCUMENT_PATH,
    reasons: [chrome.offscreen.Reason.USER_MEDIA],
    justification:
      'Capture user-authorized tab audio to prepare synchronized subtitles while preserving normal playback.',
  });

  try {
    await offscreenCreating;
  } finally {
    offscreenCreating = null;
  }
}

async function ensureContentScriptInjected(tabId: number): Promise<{ ok: true } | { ok: false; error: string }> {
  const ping = await sendTabMessage(tabId, { type: 'vi:ping' });
  if (ping.ok) return { ok: true };

  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content.js'],
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Cannot inject VI on this page (${err.message}). Try a regular http/https video webpage.`
          : 'Cannot inject VI on this page.',
    };
  }
}

function isRestrictedUrl(url: string | undefined): boolean {
  if (!url) return true;
  return (
    url.startsWith('chrome://') ||
    url.startsWith('chrome-extension://') ||
    url.startsWith('edge://') ||
    url.startsWith('about:') ||
    url.startsWith('https://chromewebstore.google.com/')
  );
}

async function getTargetTab(explicitTabId?: number): Promise<chrome.tabs.Tab | null> {
  if (typeof explicitTabId === 'number') {
    try {
      return await chrome.tabs.get(explicitTabId);
    } catch {
      return null;
    }
  }
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return activeTab ?? null;
}

async function startTabCapture(tabId?: number, mockMode = false): Promise<CaptureSessionInfo> {
  const tab = await getTargetTab(tabId);
  if (!tab || tab.id === undefined || isRestrictedUrl(tab.url)) {
    const failed = captureController.fail({
      code: 'STREAM_UNAVAILABLE',
      message: 'Open a regular http/https video webpage before starting capture.',
      recoverable: true,
      timestamp: Date.now(),
    });
    broadcastCaptureState(failed);
    return failed;
  }

  const prefs = await loadPreferences();
  const useMock = mockMode || prefs.enableMockPreview;

  // Ensure floating window is present so user sees active indicator immediately
  await ensureContentScriptInjected(tab.id);

  const requesting = captureController.beginRequest(tab.id, tab.url ?? '', useMock);
  broadcastCaptureState(requesting);

  if (useMock) {
    // Explicit dev mock preview does NOT touch tab audio hardware/streams
    await sessionService.setMockMode(true);
    sessionService.clear();
    await sessionService.startProcessing(prefs.sourceLanguage, prefs.targetLanguage);
    const activeSession = captureController.markActive();
    broadcastCaptureState(activeSession);
    return activeSession;
  }

  try {
    await ensureOffscreenDocument();
  } catch (err) {
    const failed = captureController.fail({
      code: 'OFFSCREEN_UNAVAILABLE',
      message: err instanceof Error ? err.message : 'Could not create offscreen audio context.',
      recoverable: true,
      timestamp: Date.now(),
    });
    broadcastCaptureState(failed);
    return failed;
  }

  try {
    const streamId = await new Promise<string>((resolve, reject) => {
      chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id }, (id) => {
        if (chrome.runtime.lastError || !id) {
          reject(
            new Error(
              chrome.runtime.lastError?.message ??
                'Tab capture permission was denied or requires clicking the VI toolbar icon.',
            ),
          );
          return;
        }
        resolve(id);
      });
    });

    const streamPcm = !useMock && isValidBackendUrl(prefs.backendUrl);
    const offscreenResponse = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
      chrome.runtime.sendMessage(
        {
          type: 'vi:offscreen-start',
          streamId,
          tabId: tab.id!,
          tabUrl: tab.url ?? '',
          streamPcm,
        } satisfies ExtensionMessage,
        (res?: { ok: boolean; error?: string }) => {
          if (chrome.runtime.lastError) {
            resolve({ ok: false, error: chrome.runtime.lastError.message });
            return;
          }
          resolve(res ?? { ok: false, error: 'Offscreen capture did not respond.' });
        },
      );
    });

    if (!offscreenResponse.ok) {
      const failed = captureController.fail({
        code: 'STREAM_UNAVAILABLE',
        message: offscreenResponse.error ?? 'Tab audio stream could not be started.',
        recoverable: true,
        timestamp: Date.now(),
      });
      broadcastCaptureState(failed);
      return failed;
    }

    await sessionService.setMockMode(false);
    sessionService.clear();
    const activeSession = captureController.markActive();
    broadcastCaptureState(activeSession);

    if (streamPcm) {
      const authToken = await loadBackendToken();
      const sessionId = `vi-${tab.id}-${Date.now()}`;
      const startRes = wsClient.start({
        backendUrl: prefs.backendUrl,
        sessionId,
        sourceLanguage: prefs.sourceLanguage,
        authToken: authToken || undefined,
        videoTimeMs: sessionService.getContext().currentTimeMs,
      });
      if (!startRes.ok) {
        broadcastTranslationStatus('error', startRes.error);
      }
    } else {
      broadcastTranslationStatus(
        'idle',
        'Tab audio capture active. Configure a VI Backend WebSocket URL in Settings to enable live Korean/Japanese → English translation.',
      );
    }

    return activeSession;
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Tab capture failed.';
    const needsToolbarGesture = /not been invoked|permission|gesture|invoked/i.test(rawMsg);
    const code = needsToolbarGesture ? 'USER_GESTURE_REQUIRED' : 'PERMISSION_DENIED';
    const message = needsToolbarGesture
      ? 'Click the VI icon in Chrome\'s toolbar on this tab and press "Start Audio" to authorize tab audio capture.'
      : rawMsg;
    const failed = captureController.fail({
      code,
      message,
      recoverable: true,
      timestamp: Date.now(),
    });
    broadcastCaptureState(failed);
    return failed;
  }
}

async function pauseTabCapture(): Promise<CaptureSessionInfo> {
  const session = captureController.getSession();
  if (session.state !== 'active') return session;

  if (session.isMockMode) {
    await sessionService.pauseProcessing();
  } else {
    wsClient.pause();
    chrome.runtime.sendMessage({ type: 'vi:offscreen-pause' } satisfies ExtensionMessage, () => {
      void chrome.runtime.lastError;
    });
  }

  const next = captureController.markPaused();
  broadcastCaptureState(next);
  return next;
}

async function resumeTabCapture(): Promise<CaptureSessionInfo> {
  const session = captureController.getSession();
  if (session.state !== 'paused') return session;

  if (session.isMockMode) {
    await sessionService.resumeProcessing();
  } else {
    wsClient.resume();
    chrome.runtime.sendMessage({ type: 'vi:offscreen-resume' } satisfies ExtensionMessage, () => {
      void chrome.runtime.lastError;
    });
  }

  const next = captureController.markActive();
  broadcastCaptureState(next);
  return next;
}

async function stopTabCapture(reasonError?: CaptureSessionInfo['error']): Promise<CaptureSessionInfo> {
  const current = captureController.getSession();
  const prevTabId = current.tabId;

  if (current.state !== 'idle' && current.state !== 'error') {
    captureController.markStopping();
  }

  await sessionService.stopProcessing();
  wsClient.stop();

  if (!current.isMockMode) {
    await new Promise<void>((resolve) => {
      chrome.runtime.sendMessage({ type: 'vi:offscreen-stop' } satisfies ExtensionMessage, () => {
        void chrome.runtime.lastError;
        resolve();
      });
    });
  }

  const next = reasonError ? captureController.fail(reasonError) : captureController.markIdle();
  // Broadcast to previous tab so floating window resets indicator cleanly
  updateBadge(next);
  const message: ExtensionMessage = { type: 'vi:capture-state-updated', session: next };
  chrome.runtime.sendMessage(message, () => {
    void chrome.runtime.lastError;
  });
  if (prevTabId !== null) {
    void sendTabMessage(prevTabId, message);
  }
  return next;
}

// --- Tab lifecycle cleanup ---
chrome.tabs.onRemoved.addListener((closedTabId) => {
  const session = captureController.getSession();
  if (session.tabId === closedTabId && session.state !== 'idle') {
    void stopTabCapture({
      code: 'TAB_CLOSED',
      message: 'Captured tab was closed. Audio capture stopped cleanly.',
      recoverable: true,
      timestamp: Date.now(),
    });
  }
});

chrome.tabs.onUpdated.addListener((updatedTabId, changeInfo) => {
  const session = captureController.getSession();
  if (session.tabId === updatedTabId && changeInfo.url && session.tabUrl) {
    try {
      const oldUrl = new URL(session.tabUrl);
      const newUrl = new URL(changeInfo.url);
      if (oldUrl.origin !== newUrl.origin) {
        void stopTabCapture({
          code: 'TAB_NAVIGATED',
          message: 'Tab navigated to a different website. Audio capture stopped for privacy.',
          recoverable: true,
          timestamp: Date.now(),
        });
      } else if (oldUrl.href !== newUrl.href) {
        // Same-origin video navigation (e.g. YouTube SPA watch?v=A -> watch?v=B):
        // Stop old session cleanly so stale transcript/session context does not carry over.
        void stopTabCapture({
          code: 'TAB_NAVIGATED',
          message: 'Video page changed. Previous capture session was stopped cleanly.',
          recoverable: true,
          timestamp: Date.now(),
        });
      }
    } catch {
      void stopTabCapture();
    }
  }
});

// --- External website-to-extension messaging ---
chrome.runtime.onMessageExternal.addListener(
  (rawMessage: unknown, sender, sendResponse: (res: WebsiteToExtensionResponse) => void) => {
    if (!isAllowedWebsiteOrigin(sender.origin ?? sender.url, ALLOWED_WEBSITE_ORIGINS)) {
      sendResponse({
        ok: false,
        errorCode: 'UNAUTHORIZED_ORIGIN',
        errorMessage: 'Origin is not authorized to message the VI extension.',
      });
      return false;
    }

    if (!isWebsiteToExtensionMessage(rawMessage)) {
      sendResponse({
        ok: false,
        errorCode: 'INVALID_MESSAGE',
        errorMessage: 'Unsupported or malformed VI website message.',
      });
      return false;
    }

    if (rawMessage.type === 'vi:external:ping') {
      sendResponse({
        ok: true,
        type: 'vi:external:pong',
        extensionVersion: chrome.runtime.getManifest().version,
        protocolVersion: PROTOCOL_VERSION,
        capabilities: {
          tabCapture: true,
          floatingWindow: true,
          liveAiConfigured: false,
        },
      });
      return false;
    }

    if (rawMessage.type === 'vi:external:launch-video') {
      const validation = validateVideoUrl(rawMessage.url);
      if (!validation.valid) {
        sendResponse({
          ok: false,
          errorCode: 'INVALID_URL',
          errorMessage: validation.errorMessage,
        });
        return false;
      }

      void chrome.tabs
        .create({ url: validation.normalizedUrl, active: true })
        .then((tab) => {
          sendResponse({
            ok: true,
            type: 'vi:external:launch-accepted',
            tabId: tab.id ?? null,
            message: 'Video tab opened. Click the VI toolbar icon on that tab to activate.',
          });
        })
        .catch((err) => {
          sendResponse({
            ok: false,
            errorCode: 'LAUNCH_FAILED',
            errorMessage: err instanceof Error ? err.message : 'Could not open video tab.',
          });
        });
      return true;
    }

    return false;
  },
);

// --- Internal runtime messaging ---
chrome.runtime.onMessage.addListener((rawMessage: unknown, sender, sendResponse) => {
  if (!isExtensionMessage(rawMessage)) return false;

  switch (rawMessage.type) {
    case 'vi:ping':
      sendResponse({ ok: true, data: { source: 'background' } });
      return false;

    case 'vi:get-status':
      void loadPreferences().then((preferences) => {
        const requestedTabId = rawMessage.tabId ?? sender.tab?.id;
        const activeSession = captureController.getSession();
        // Scope session state to the requesting tab so Tab B never inherits Tab A's active capture indicator.
        const scopedSession =
          requestedTabId !== undefined &&
          activeSession.tabId !== null &&
          activeSession.tabId !== requestedTabId
            ? createIdleCaptureSession()
            : activeSession;
        const otherTabActive =
          requestedTabId !== undefined &&
          activeSession.tabId !== null &&
          activeSession.tabId !== requestedTabId &&
          activeSession.state !== 'idle' &&
          activeSession.state !== 'error';

        sendResponse({
          ok: true,
          data: {
            session: scopedSession,
            otherTabActive,
            activeCaptureTabId: activeSession.tabId,
            preferences,
            context: sessionService.getContext(),
            mockMode: sessionService.isMockMode(),
          },
        });
      });
      return true;

    case 'vi:toggle-floating-window': {
      void (async () => {
        const tab = await getTargetTab(rawMessage.tabId ?? sender.tab?.id);
        if (!tab || tab.id === undefined || isRestrictedUrl(tab.url)) {
          sendResponse({
            ok: false,
            error: 'Open a regular http/https webpage to display the VI floating window.',
          });
          return;
        }
        const injected = await ensureContentScriptInjected(tab.id);
        if (!injected.ok) {
          sendResponse({ ok: false, error: injected.error });
          return;
        }
        const toggled = await sendTabMessage(tab.id, { type: 'vi:toggle-floating-window' });
        sendResponse(toggled);
      })();
      return true;
    }

    case 'vi:capture-control': {
      const targetTabId = rawMessage.tabId ?? sender.tab?.id;
      void (async () => {
        let session: CaptureSessionInfo;
        switch (rawMessage.action) {
          case 'start':
            session = await startTabCapture(targetTabId, rawMessage.mockMode);
            break;
          case 'pause':
            session = await pauseTabCapture();
            break;
          case 'resume':
            session = await resumeTabCapture();
            break;
          case 'stop':
            session = await stopTabCapture();
            break;
        }
        sendResponse({ ok: session.state !== 'error', data: session, error: session.error?.message });
      })();
      return true;
    }

    case 'vi:preferences-get':
      void loadPreferences().then((preferences) => sendResponse({ ok: true, data: preferences }));
      return true;

    case 'vi:preferences-update':
      void savePreferences(rawMessage.patch).then(async (preferences) => {
        if (typeof rawMessage.patch.enableMockPreview === 'boolean') {
          await sessionService.setMockMode(rawMessage.patch.enableMockPreview);
        }
        const tabId = captureController.getSession().tabId;
        // Skip echoing back to sender.tab.id (which already updated optimistically) to avoid wiping focus.
        if (typeof tabId === 'number' && tabId !== sender.tab?.id) {
          void sendTabMessage(tabId, { type: 'vi:preferences-updated', preferences });
        }
        sendResponse({ ok: true, data: preferences });
      });
      return true;

    case 'vi:mock-demo-toggle':
      void (async () => {
        await savePreferences({ enableMockPreview: rawMessage.enabled });
        await sessionService.setMockMode(rawMessage.enabled);
        sendResponse({ ok: true, data: { enabled: rawMessage.enabled } });
      })();
      return true;

    case 'vi:source-language-change':
      void savePreferences({ sourceLanguage: rawMessage.sourceLanguage }).then(() => {
        sessionService.contextService.setLanguages(rawMessage.sourceLanguage, 'en');
        wsClient.setSourceLanguage(rawMessage.sourceLanguage);
        sendResponse({ ok: true, data: { sourceLanguage: rawMessage.sourceLanguage } });
      });
      return true;

    case 'vi:backend-token-set':
      void chrome.storage.local
        .set({ [STORAGE_KEY_BACKEND_TOKEN]: rawMessage.token.trim() })
        .then(() => sendResponse({ ok: true }));
      return true;

    case 'vi:audio-pcm-chunk': {
      const session = captureController.getSession();
      if (session.state === 'active' && !session.isMockMode && session.tabId === rawMessage.tabId) {
        wsClient.sendAudioChunk(rawMessage.sequence, rawMessage.data, rawMessage.durationMs);
      }
      return false;
    }

    case 'vi:page-metadata':
      sessionService.contextService.updatePageMetadata({
        pageUrl: rawMessage.pageUrl,
        pageTitle: rawMessage.pageTitle,
        playbackState: rawMessage.playbackState,
        currentTimeMs: rawMessage.currentTimeMs,
      });
      sendResponse({ ok: true });
      return false;

    case 'vi:note-add': {
      const note = sessionService.addNote(rawMessage.note);
      sendResponse({ ok: true, data: note });
      return false;
    }

    case 'vi:offscreen-audio-level': {
      const now = Date.now();
      const updated = captureController.updateAudioLevel(rawMessage.level);
      if (now - lastLevelBroadcastAt > 350) {
        lastLevelBroadcastAt = now;
        void sendTabMessage(rawMessage.tabId, { type: 'vi:capture-state-updated', session: updated });
      }
      return false;
    }

    case 'vi:offscreen-ended':
      void stopTabCapture({
        code: 'STREAM_UNAVAILABLE',
        message: rawMessage.reason,
        recoverable: true,
        timestamp: Date.now(),
      });
      return false;

    case 'vi:offscreen-error':
      void stopTabCapture({
        code: 'STREAM_UNAVAILABLE',
        message: rawMessage.message,
        recoverable: true,
        timestamp: Date.now(),
      });
      return false;

    default:
      return false;
  }
});
