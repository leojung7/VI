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
  fontSizePx: number;
  backgroundOpacity: number;
  position: WindowPosition;
  expandedSize: WindowSize;
  sourceLanguage: string;
  targetLanguage: string;
  enableMockPreview: boolean;
}

export const DEFAULT_FLOATING_WINDOW_PREFERENCES: FloatingWindowPreferences = {
  mode: 'compact',
  activeTab: 'subtitle',
  showOriginalText: true,
  fontSizePx: 15,
  backgroundOpacity: 0.9,
  position: { right: 24, bottom: 72 },
  expandedSize: { width: 420, height: 500 },
  sourceLanguage: 'ja',
  targetLanguage: 'en',
  enableMockPreview: false,
};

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

  return {
    mode,
    activeTab,
    showOriginalText:
      typeof input.showOriginalText === 'boolean'
        ? input.showOriginalText
        : DEFAULT_FLOATING_WINDOW_PREFERENCES.showOriginalText,
    fontSizePx,
    backgroundOpacity,
    position: { right, bottom },
    expandedSize: { width, height },
    sourceLanguage:
      typeof input.sourceLanguage === 'string' && input.sourceLanguage.trim().length > 0
        ? input.sourceLanguage.trim().slice(0, 12)
        : DEFAULT_FLOATING_WINDOW_PREFERENCES.sourceLanguage,
    targetLanguage:
      typeof input.targetLanguage === 'string' && input.targetLanguage.trim().length > 0
        ? input.targetLanguage.trim().slice(0, 12)
        : DEFAULT_FLOATING_WINDOW_PREFERENCES.targetLanguage,
    enableMockPreview:
      typeof input.enableMockPreview === 'boolean'
        ? input.enableMockPreview
        : DEFAULT_FLOATING_WINDOW_PREFERENCES.enableMockPreview,
  };
}
