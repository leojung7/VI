import {
  EXTENSION_PING_TIMEOUT_MS,
  PROTOCOL_VERSION,
  type WebsiteToExtensionMessage,
  type WebsiteToExtensionResponse,
} from '@vi/shared';
import { appConfig } from '../types/config';

export type ExtensionConnectionState =
  | 'not_configured'
  | 'unsupported_browser'
  | 'checking'
  | 'installed'
  | 'not_installed';

export interface ExtensionStatusSnapshot {
  state: ExtensionConnectionState;
  extensionVersion: string | null;
  liveAiConfigured: boolean;
  detail: string;
}

interface ChromeRuntimeLike {
  sendMessage?: (
    extensionId: string,
    message: WebsiteToExtensionMessage,
    callback: (response?: WebsiteToExtensionResponse) => void,
  ) => void;
  lastError?: { message?: string };
}

function getChromeRuntime(): ChromeRuntimeLike | null {
  const win = window as unknown as { chrome?: { runtime?: ChromeRuntimeLike } };
  if (typeof win.chrome?.runtime?.sendMessage === 'function') {
    return win.chrome.runtime;
  }
  return null;
}

function sendExternalMessage(
  extensionId: string,
  message: WebsiteToExtensionMessage,
  timeoutMs = EXTENSION_PING_TIMEOUT_MS,
): Promise<WebsiteToExtensionResponse | null> {
  const runtime = getChromeRuntime();
  if (!runtime?.sendMessage) return Promise.resolve(null);

  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, timeoutMs);

    try {
      runtime.sendMessage!(extensionId, message, (response) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        if (runtime.lastError || !response) {
          resolve(null);
          return;
        }
        resolve(response);
      });
    } catch {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(null);
      }
    }
  });
}

/**
 * Checks whether the configured VI Chrome extension is actually installed.
 * Never reports 'installed' unless an authenticated pong response is received.
 */
export async function detectExtension(): Promise<ExtensionStatusSnapshot> {
  if (!appConfig.isExtensionBridgeConfigured) {
    return {
      state: 'not_configured',
      extensionVersion: null,
      liveAiConfigured: false,
      detail:
        'Extension ID not configured in this build. Load the extension locally in Chrome Developer Mode or configure VITE_EXTENSION_ID after publishing.',
    };
  }

  if (!getChromeRuntime()) {
    return {
      state: 'unsupported_browser',
      extensionVersion: null,
      liveAiConfigured: false,
      detail: 'Chrome extension detection is available only in Chromium-based browsers.',
    };
  }

  const response = await sendExternalMessage(appConfig.extensionId, {
    type: 'vi:external:ping',
    protocolVersion: PROTOCOL_VERSION,
  });

  if (response && response.ok && response.type === 'vi:external:pong') {
    return {
      state: 'installed',
      extensionVersion: response.extensionVersion,
      liveAiConfigured: response.capabilities.liveAiConfigured,
      detail: `VI extension v${response.extensionVersion} detected.`,
    };
  }

  return {
    state: 'not_installed',
    extensionVersion: null,
    liveAiConfigured: false,
    detail: 'VI extension was not detected. You can still open the video page in a new tab.',
  };
}

/**
 * Requests the configured Chrome extension to open/prepare a video URL.
 * Gracefully returns null if the extension bridge is unavailable.
 */
export async function requestExtensionLaunch(params: {
  url: string;
  sourceLanguage?: string;
  targetLanguage?: string;
}): Promise<WebsiteToExtensionResponse | null> {
  if (!appConfig.isExtensionBridgeConfigured || !getChromeRuntime()) {
    return null;
  }

  return sendExternalMessage(
    appConfig.extensionId,
    {
      type: 'vi:external:launch-video',
      protocolVersion: PROTOCOL_VERSION,
      url: params.url,
      sourceLanguage: params.sourceLanguage,
      targetLanguage: params.targetLanguage,
    },
    3000,
  );
}
