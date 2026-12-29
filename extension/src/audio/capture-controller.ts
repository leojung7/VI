import type { CaptureError, CaptureSessionInfo, CaptureState } from '@vi/shared';

const ALLOWED_TRANSITIONS: Record<CaptureState, readonly CaptureState[]> = {
  idle: ['requesting', 'error'],
  requesting: ['active', 'stopping', 'idle', 'error'],
  active: ['paused', 'stopping', 'idle', 'error'],
  paused: ['active', 'stopping', 'idle', 'error'],
  stopping: ['idle', 'error'],
  error: ['requesting', 'idle'],
};

export function createIdleCaptureSession(): CaptureSessionInfo {
  return {
    state: 'idle',
    tabId: null,
    tabUrl: null,
    startedAt: null,
    pausedAt: null,
    audioLevel: 0,
    playbackPreserved: true,
    isMockMode: false,
    error: null,
  };
}

/**
 * Pure state machine governing tab audio capture lifecycle.
 * Isolated from Chrome APIs so transitions can be unit-tested cleanly.
 */
export class CaptureController {
  private session: CaptureSessionInfo = createIdleCaptureSession();

  getSession(): CaptureSessionInfo {
    return { ...this.session };
  }

  canTransitionTo(nextState: CaptureState): boolean {
    return ALLOWED_TRANSITIONS[this.session.state].includes(nextState);
  }

  beginRequest(tabId: number, tabUrl: string, mockMode = false): CaptureSessionInfo {
    if (!this.canTransitionTo('requesting')) {
      return this.fail({
        code: 'INVALID_STATE',
        message: `Cannot start capture while state is "${this.session.state}". Stop the current session first.`,
        recoverable: true,
        timestamp: Date.now(),
      });
    }
    this.session = {
      state: 'requesting',
      tabId,
      tabUrl,
      startedAt: null,
      pausedAt: null,
      audioLevel: 0,
      playbackPreserved: true,
      isMockMode: mockMode,
      error: null,
    };
    return this.getSession();
  }

  markActive(): CaptureSessionInfo {
    if (!this.canTransitionTo('active')) {
      return this.getSession();
    }
    const isResuming = this.session.state === 'paused';
    this.session = {
      ...this.session,
      state: 'active',
      startedAt: isResuming ? this.session.startedAt : Date.now(),
      pausedAt: null,
      error: null,
    };
    return this.getSession();
  }

  markPaused(): CaptureSessionInfo {
    if (!this.canTransitionTo('paused')) {
      return this.getSession();
    }
    this.session = {
      ...this.session,
      state: 'paused',
      pausedAt: Date.now(),
      audioLevel: 0,
    };
    return this.getSession();
  }

  markStopping(): CaptureSessionInfo {
    if (!this.canTransitionTo('stopping')) {
      return this.getSession();
    }
    this.session = {
      ...this.session,
      state: 'stopping',
      audioLevel: 0,
    };
    return this.getSession();
  }

  markIdle(): CaptureSessionInfo {
    this.session = createIdleCaptureSession();
    return this.getSession();
  }

  updateAudioLevel(level: number): CaptureSessionInfo {
    if (this.session.state !== 'active') return this.getSession();
    const clamped = Number.isFinite(level) ? Math.min(1, Math.max(0, level)) : 0;
    this.session = { ...this.session, audioLevel: clamped };
    return this.getSession();
  }

  fail(error: CaptureError): CaptureSessionInfo {
    this.session = {
      ...this.session,
      state: 'error',
      audioLevel: 0,
      error,
    };
    return this.getSession();
  }
}
