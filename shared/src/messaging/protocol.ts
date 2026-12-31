import type { CaptureControlAction, CaptureSessionInfo } from '../types/capture.js';
import type { SourceLanguageCode } from '../types/languages.js';
import type { FloatingWindowPreferences } from '../types/preferences.js';
import type {
  PlaybackState,
  TranscriptSegment,
  TranslationPipelineStatus,
  TranslationSegment,
  UserNote,
} from '../types/video.js';

export const PROTOCOL_VERSION = 1;

/**
 * Messages sent externally from the authorized VI website to the Chrome extension
 * via chrome.runtime.sendMessage(extensionId, message).
 */
export type WebsiteToExtensionMessage =
  | {
      type: 'vi:external:ping';
      protocolVersion: number;
    }
  | {
      type: 'vi:external:launch-video';
      protocolVersion: number;
      url: string;
      sourceLanguage?: string;
      targetLanguage?: string;
    };

export type WebsiteToExtensionResponse =
  | {
      ok: true;
      type: 'vi:external:pong';
      extensionVersion: string;
      protocolVersion: number;
      capabilities: {
        tabCapture: boolean;
        floatingWindow: boolean;
        liveAiConfigured: boolean;
      };
    }
  | {
      ok: true;
      type: 'vi:external:launch-accepted';
      tabId: number | null;
      message: string;
    }
  | {
      ok: false;
      errorCode: 'UNAUTHORIZED_ORIGIN' | 'INVALID_MESSAGE' | 'INVALID_URL' | 'LAUNCH_FAILED';
      errorMessage: string;
    };

/**
 * Internal messages exchanged between popup, background service worker,
 * content script (floating window), and offscreen document.
 */
export type ExtensionMessage =
  | { type: 'vi:ping' }
  | { type: 'vi:toggle-floating-window'; tabId?: number }
  | { type: 'vi:close-floating-window' }
  | { type: 'vi:get-status'; tabId?: number }
  | { type: 'vi:capture-control'; action: CaptureControlAction; tabId?: number; mockMode?: boolean }
  | { type: 'vi:capture-state-updated'; session: CaptureSessionInfo }
  | { type: 'vi:preferences-get' }
  | { type: 'vi:preferences-update'; patch: Partial<FloatingWindowPreferences> }
  | { type: 'vi:preferences-updated'; preferences: FloatingWindowPreferences }
  | {
      type: 'vi:page-metadata';
      pageUrl: string;
      pageTitle: string;
      playbackState: PlaybackState;
      currentTimeMs: number | null;
      hasVideoElement: boolean;
    }
  | {
      type: 'vi:transcript-update';
      transcript: TranscriptSegment[];
      translations: TranslationSegment[];
    }
  | {
      type: 'vi:translation-status';
      status: TranslationPipelineStatus;
      detail?: string;
      detectedLanguage?: string;
    }
  | {
      type: 'vi:audio-pcm-chunk';
      tabId: number;
      sequence: number;
      /** Base64-encoded PCM16 mono 16kHz frame (never persisted). */
      data: string;
      durationMs: number;
    }
  | {
      type: 'vi:offscreen-start';
      streamId: string;
      tabId: number;
      tabUrl: string;
      streamPcm?: boolean;
    }
  | { type: 'vi:source-language-change'; sourceLanguage: SourceLanguageCode }
  | { type: 'vi:backend-token-set'; token: string }
  | { type: 'vi:mock-demo-toggle'; enabled: boolean }
  | { type: 'vi:note-add'; note: Omit<UserNote, 'id' | 'createdAt' | 'updatedAt'> }
  | { type: 'vi:offscreen-pause' }
  | { type: 'vi:offscreen-resume' }
  | { type: 'vi:offscreen-stop' }
  | { type: 'vi:offscreen-audio-level'; level: number; tabId: number }
  | { type: 'vi:offscreen-ended'; reason: string; tabId: number }
  | { type: 'vi:offscreen-error'; code: string; message: string; tabId: number };

export type ExtensionResponse =
  | { ok: true; data?: unknown }
  | { ok: false; error: string };

export function isWebsiteToExtensionMessage(value: unknown): value is WebsiteToExtensionMessage {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate['protocolVersion'] !== PROTOCOL_VERSION) return false;
  if (candidate['type'] === 'vi:external:ping') return true;
  if (candidate['type'] === 'vi:external:launch-video') {
    return typeof candidate['url'] === 'string' && candidate['url'].length > 0;
  }
  return false;
}

export function isExtensionMessage(value: unknown): value is ExtensionMessage {
  if (typeof value !== 'object' || value === null) return false;
  const type = (value as Record<string, unknown>)['type'];
  return typeof type === 'string' && type.startsWith('vi:') && !type.startsWith('vi:external:');
}

export function isAllowedWebsiteOrigin(origin: string | undefined, allowedOrigins: readonly string[]): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    return allowedOrigins.includes(parsed.origin);
  } catch {
    return false;
  }
}
