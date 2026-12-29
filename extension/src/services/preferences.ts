import {
  DEFAULT_FLOATING_WINDOW_PREFERENCES,
  STORAGE_KEYS,
  clampPreferences,
  type FloatingWindowPreferences,
} from '@vi/shared';

export async function loadPreferences(): Promise<FloatingWindowPreferences> {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.preferences);
    const stored = result[STORAGE_KEYS.preferences] as Partial<FloatingWindowPreferences> | undefined;
    if (!stored || typeof stored !== 'object') {
      return { ...DEFAULT_FLOATING_WINDOW_PREFERENCES };
    }
    return clampPreferences(stored);
  } catch {
    return { ...DEFAULT_FLOATING_WINDOW_PREFERENCES };
  }
}

export async function savePreferences(
  patch: Partial<FloatingWindowPreferences>,
): Promise<FloatingWindowPreferences> {
  const current = await loadPreferences();
  const next = clampPreferences({
    ...current,
    ...patch,
    position: patch.position ? { ...current.position, ...patch.position } : current.position,
    expandedSize: patch.expandedSize
      ? { ...current.expandedSize, ...patch.expandedSize }
      : current.expandedSize,
  });
  await chrome.storage.local.set({ [STORAGE_KEYS.preferences]: next });
  return next;
}
