import { normalizeSourceLanguage, type SourceLanguageCode, type TargetLanguageCode } from './languages.js';

export type FloatingWindowMode = 'compact' | 'expanded' | 'minimized';

export type FloatingWindowTab =
  | 'subtitle'
  | 'transcript'
  | 'ask'
  | 'learn'
  | 'notes'
  | 'settings';

export interface WindowPosition {
  /** Distance from right edge of viewport in pixels. */
  right: number;
  /** Distance from bottom edge of viewport in pixels. */
  bottom: number;
}

export interface WindowSize {
  width: number;
  height: number;
}

export interface FloatingWindowPreferences {
  mode: FloatingWindowMode;
  activeTab: FloatingWindowTab;
  showOriginalText: boolean;
  showTranslatedText: boolean;
  fontSizePx: number;
  backgroundOpacity: number;
  position: WindowPosition;
  expandedSize: WindowSize;
  sourceLanguage: SourceLanguageCode;
  targetLanguage: TargetLanguageCode;
  /** Configurable backend WebSocket base URL (e.g. ws://localhost:8787 or wss://api.example.com). */
  backendUrl: string;
  /** Optional development-only mock preview flag. Ignored in production mode. */
  enableMockPreview: boolean;
}

export const DEFAULT_FLOATING_WINDOW_PREFERENCES: FloatingWindowPreferences = {
  mode: 'compact',
  activeTab: 'subtitle',
  showOriginalText: true,
  showTranslatedText: true,
  fontSizePx: 15,
  backgroundOpacity: 0.9,
  position: { right: 24, bottom: 72 },
  expandedSize: { width: 430, height: 520 },
  sourceLanguage: 'ko-KR',
  targetLanguage: 'en',
  backendUrl: '',
  enableMockPreview: false,
};

export function isValidBackendUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'ws:' || parsed.protocol === 'wss:';
  } catch {
    return false;
  }
}

export function clampPreferences(
  input: Partial<FloatingWindowPreferences>,
): FloatingWindowPreferences {
  const fontSizePx =
    typeof input.fontSizePx === 'number' && Number.isFinite(input.fontSizePx)
      ? Math.min(24, Math.max(12, Math.round(input.fontSizePx)))
      : DEFAULT_FLOATING_WINDOW_PREFERENCES.fontSizePx;

  const backgroundOpacity =
    typeof input.backgroundOpacity === 'number' && Number.isFinite(input.backgroundOpacity)
      ? Math.min(1, Math.max(0.45, Number(input.backgroundOpacity.toFixed(2))))
      : DEFAULT_FLOATING_WINDOW_PREFERENCES.backgroundOpacity;

  const mode: FloatingWindowMode =
    input.mode === 'compact' || input.mode === 'expanded' || input.mode === 'minimized'
      ? input.mode
      : DEFAULT_FLOATING_WINDOW_PREFERENCES.mode;

  const validTabs: FloatingWindowTab[] = [
    'subtitle',
    'transcript',
    'ask',
    'learn',
    'notes',
    'settings',
  ];
  const activeTab: FloatingWindowTab =
    input.activeTab && validTabs.includes(input.activeTab)
      ? input.activeTab
      : DEFAULT_FLOATING_WINDOW_PREFERENCES.activeTab;

  const right =
    typeof input.position?.right === 'number' && Number.isFinite(input.position.right)
      ? Math.max(8, Math.round(input.position.right))
      : DEFAULT_FLOATING_WINDOW_PREFERENCES.position.right;
  const bottom =
    typeof input.position?.bottom === 'number' && Number.isFinite(input.position.bottom)
      ? Math.max(8, Math.round(input.position.bottom))
      : DEFAULT_FLOATING_WINDOW_PREFERENCES.position.bottom;

  const width =
    typeof input.expandedSize?.width === 'number' && Number.isFinite(input.expandedSize.width)
      ? Math.min(760, Math.max(320, Math.round(input.expandedSize.width)))
      : DEFAULT_FLOATING_WINDOW_PREFERENCES.expandedSize.width;
  const height =
    typeof input.expandedSize?.height === 'number' && Number.isFinite(input.expandedSize.height)
      ? Math.min(720, Math.max(340, Math.round(input.expandedSize.height)))
      : DEFAULT_FLOATING_WINDOW_PREFERENCES.expandedSize.height;

  const rawBackendUrl = typeof input.backendUrl === 'string' ? input.backendUrl.trim() : '';
  const backendUrl =
    rawBackendUrl === '' || isValidBackendUrl(rawBackendUrl) ? rawBackendUrl : '';

  return {
    mode,
    activeTab,
    showOriginalText:
      typeof input.showOriginalText === 'boolean'
        ? input.showOriginalText
        : DEFAULT_FLOATING_WINDOW_PREFERENCES.showOriginalText,
    showTranslatedText:
      typeof input.showTranslatedText === 'boolean'
        ? input.showTranslatedText
        : DEFAULT_FLOATING_WINDOW_PREFERENCES.showTranslatedText,
    fontSizePx,
    backgroundOpacity,
    position: { right, bottom },
    expandedSize: { width, height },
    sourceLanguage: normalizeSourceLanguage(input.sourceLanguage),
    targetLanguage: 'en',
    backendUrl,
    enableMockPreview:
      typeof input.enableMockPreview === 'boolean'
        ? input.enableMockPreview
        : DEFAULT_FLOATING_WINDOW_PREFERENCES.enableMockPreview,
  };
}
