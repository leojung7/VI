export type CaptureState =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'paused'
  | 'stopping'
  | 'error';

export type CaptureControlAction = 'start' | 'pause' | 'resume' | 'stop';

export interface CaptureError {
  code:
    | 'PERMISSION_DENIED'
    | 'USER_GESTURE_REQUIRED'
    | 'STREAM_UNAVAILABLE'
    | 'TAB_CLOSED'
    | 'TAB_NAVIGATED'
    | 'OFFSCREEN_UNAVAILABLE'
    | 'INVALID_STATE'
    | 'UNKNOWN';
  message: string;
  recoverable: boolean;
  timestamp: number;
}

export interface CaptureSessionInfo {
  state: CaptureState;
  tabId: number | null;
  tabUrl: string | null;
  startedAt: number | null;
  pausedAt: number | null;
  /** Audio level in normalized 0..1 range while active; never stores raw audio. */
  audioLevel: number;
  /** Whether audio is routed cleanly back to speakers so playback is preserved. */
  playbackPreserved: boolean;
  /** True only when user explicitly enabled the dev mock preview stream. */
  isMockMode: boolean;
  error: CaptureError | null;
}

export interface AudioChunkMetadata {
  sessionId: string;
  sequence: number;
  sampleRate: number;
  channelCount: number;
  durationMs: number;
  timestampMs: number;
  rmsLevel: number;
}
