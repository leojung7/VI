import { describe, expect, it } from 'vitest';
import { CaptureController } from './audio/capture-controller';

describe('CaptureController', () => {
  it('transitions cleanly through idle -> requesting -> active -> paused -> active -> stopping -> idle', () => {
    const ctrl = new CaptureController();
    expect(ctrl.getSession().state).toBe('idle');

    const req = ctrl.beginRequest(42, 'https://www.youtube.com/watch?v=abc', false);
    expect(req.state).toBe('requesting');
    expect(req.tabId).toBe(42);
    expect(req.playbackPreserved).toBe(true);

    const active = ctrl.markActive();
    expect(active.state).toBe('active');
    expect(active.startedAt).not.toBeNull();

    const leveled = ctrl.updateAudioLevel(1.8);
    expect(leveled.audioLevel).toBe(1);

    const paused = ctrl.markPaused();
    expect(paused.state).toBe('paused');
    expect(paused.audioLevel).toBe(0);

    const resumed = ctrl.markActive();
    expect(resumed.state).toBe('active');
    expect(resumed.startedAt).toBe(active.startedAt);

    expect(ctrl.markStopping().state).toBe('stopping');
    const idle = ctrl.markIdle();
    expect(idle.state).toBe('idle');
    expect(idle.tabId).toBeNull();
  });

  it('rejects double-start while already active and enters error state safely', () => {
    const ctrl = new CaptureController();
    ctrl.beginRequest(10, 'https://vimeo.com/123');
    ctrl.markActive();
    const res = ctrl.beginRequest(11, 'https://vimeo.com/456');
    expect(res.state).toBe('error');
    expect(res.error?.code).toBe('INVALID_STATE');
    expect(ctrl.markIdle().state).toBe('idle');
  });

  it('tracks active tab ownership and resets cleanly on idle', () => {
    const ctrl = new CaptureController();
    const started = ctrl.beginRequest(77, 'https://www.youtube.com/watch?v=first');
    expect(started.tabId).toBe(77);
    ctrl.markActive();
    const idle = ctrl.markIdle();
    expect(idle.tabId).toBeNull();
    expect(idle.tabUrl).toBeNull();
    expect(idle.audioLevel).toBe(0);
  });
});
