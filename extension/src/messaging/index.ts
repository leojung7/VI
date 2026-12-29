import type { ExtensionMessage, ExtensionResponse } from '@vi/shared';

export function sendRuntimeMessage<T = unknown>(
  message: ExtensionMessage,
): Promise<ExtensionResponse & { data?: T }> {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage(message, (response?: ExtensionResponse) => {
        if (chrome.runtime.lastError) {
          resolve({
            ok: false,
            error: chrome.runtime.lastError.message ?? 'Extension messaging error',
          });
          return;
        }
        resolve((response ?? { ok: false, error: 'Empty response' }) as ExtensionResponse & { data?: T });
      });
    } catch (err) {
      resolve({
        ok: false,
        error: err instanceof Error ? err.message : 'Unexpected messaging failure',
      });
    }
  });
}

export function sendTabMessage<T = unknown>(
  tabId: number,
  message: ExtensionMessage,
): Promise<ExtensionResponse & { data?: T }> {
  return new Promise((resolve) => {
    try {
      chrome.tabs.sendMessage(tabId, message, (response?: ExtensionResponse) => {
        if (chrome.runtime.lastError) {
          resolve({
            ok: false,
            error: chrome.runtime.lastError.message ?? 'Tab messaging error',
          });
          return;
        }
        resolve((response ?? { ok: false, error: 'Empty response' }) as ExtensionResponse & { data?: T });
      });
    } catch (err) {
      resolve({
        ok: false,
        error: err instanceof Error ? err.message : 'Unexpected tab messaging failure',
      });
    }
  });
}
