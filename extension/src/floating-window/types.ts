import type {
  CaptureControlAction,
  CaptureSessionInfo,
  FloatingWindowPreferences,
  SourceLanguageCode,
  TranscriptSegment,
  TranslationPipelineStatus,
  TranslationSegment,
  UserNote,
} from '@vi/shared';

export interface FloatingWindowState {
  preferences: FloatingWindowPreferences;
  session: CaptureSessionInfo;
  translationStatus: TranslationPipelineStatus;
  translationDetail?: string;
  transcripts: TranscriptSegment[];
  translations: TranslationSegment[];
  notes: UserNote[];
  currentTimeMs: number | null;
}

export interface FloatingWindowActions {
  updatePreferences: (patch: Partial<FloatingWindowPreferences>) => void;
  setSourceLanguage: (sourceLanguage: SourceLanguageCode) => void;
  setBackendToken: (token: string) => void;
  controlCapture: (action: CaptureControlAction, mockMode?: boolean) => void;
  toggleMockPreview: (enabled: boolean) => void;
  addNote: (content: string) => void;
  close: () => void;
}

export function formatTimeMs(ms: number | null | undefined): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return '00:00';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
