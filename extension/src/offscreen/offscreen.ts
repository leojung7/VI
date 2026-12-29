import { isExtensionMessage, type ExtensionMessage } from '@vi/shared';

interface ActiveOffscreenCapture {
  tabId: number;
  stream: MediaStream;
  audioContext: AudioContext;
  sourceNode: MediaStreamAudioSourceNode;
  analyserNode: AnalyserNode;
  levelTimer: number;
  paused: boolean;
}

let active: ActiveOffscreenCapture | null = null;

function notifyBackground(message: ExtensionMessage): void {
  try {
    chrome.runtime.sendMessage(message, () => {
      // Ignore closed listener during teardown
      void chrome.runtime.lastError;
    });
  } catch {
    // Ignore teardown race
  }
}

async function cleanupCapture(reason?: string): Promise<void> {
  if (!active) return;
  const current = active;
  active = null;

  window.clearInterval(current.levelTimer);

  try {
    current.sourceNode.disconnect();
  } catch {
    // already disconnected
  }

  try {
    current.analyserNode.disconnect();
  } catch {
    // already disconnected
  }

  for (const track of current.stream.getTracks()) {
    track.onended = null;
    try {
      track.stop();
    } catch {
      // ignore track cleanup errors
    }
  }

  try {
    await current.audioContext.close();
  } catch {
    // ignore context close errors
  }

  if (reason) {
    notifyBackground({
      type: 'vi:offscreen-ended',
      reason,
      tabId: current.tabId,
    });
  }
}

async function startCapture(streamId: string, tabId: number): Promise<{ ok: true } | { ok: false; error: string }> {
  await cleanupCapture();

  try {
    const constraints = {
      audio: {
        mandatory: {
          chromeMediaSource: 'tab',
          chromeMediaSourceId: streamId,
        },
      },
      video: false,
    } as unknown as MediaStreamConstraints;

    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) {
      stream.getTracks().forEach((t) => t.stop());
      return {
        ok: false,
        error: 'The selected tab did not provide an audio stream.',
      };
    }

    const audioContext = new AudioContext();
    const sourceNode = audioContext.createMediaStreamSource(stream);
    const analyserNode = audioContext.createAnalyser();
    analyserNode.fftSize = 256;

    // IMPORTANT: route captured tab audio back to speakers so normal playback is preserved.
    sourceNode.connect(analyserNode);
    sourceNode.connect(audioContext.destination);

    if (audioContext.state === 'suspended') {
      await audioContext.resume();
    }

    const sampleData = new Uint8Array(analyserNode.frequencyBinCount);
    const levelTimer = window.setInterval(() => {
      if (!active || active.paused) return;
      active.analyserNode.getByteTimeDomainData(sampleData);
      let sumSquares = 0;
      for (let i = 0; i < sampleData.length; i++) {
        const normalized = (sampleData[i]! - 128) / 128;
        sumSquares += normalized * normalized;
      }
      const rms = Math.sqrt(sumSquares / sampleData.length);
      notifyBackground({
        type: 'vi:offscreen-audio-level',
        level: Math.min(1, rms * 2.5),
        tabId,
      });
    }, 250);

    for (const track of audioTracks) {
      track.onended = () => {
        void cleanupCapture('Audio stream ended by browser or tab navigation.');
      };
    }

    active = {
      tabId,
      stream,
      audioContext,
      sourceNode,
      analyserNode,
      levelTimer,
      paused: false,
    };

    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to capture tab audio.';
    notifyBackground({
      type: 'vi:offscreen-error',
      code: 'STREAM_UNAVAILABLE',
      message,
      tabId,
    });
    return { ok: false, error: message };
  }
}

chrome.runtime.onMessage.addListener((rawMessage: unknown, _sender, sendResponse) => {
  if (!isExtensionMessage(rawMessage)) return false;

  if (rawMessage.type === 'vi:offscreen-start') {
    void startCapture(rawMessage.streamId, rawMessage.tabId).then((res) => sendResponse(res));
    return true;
  }

  if (rawMessage.type === 'vi:offscreen-pause') {
    if (active) {
      active.paused = true;
    }
    sendResponse({ ok: true });
    return false;
  }

  if (rawMessage.type === 'vi:offscreen-resume') {
    if (active) {
      active.paused = false;
      if (active.audioContext.state === 'suspended') {
        void active.audioContext.resume();
      }
    }
    sendResponse({ ok: true });
    return false;
  }

  if (rawMessage.type === 'vi:offscreen-stop') {
    void cleanupCapture().then(() => sendResponse({ ok: true }));
    return true;
  }

  return false;
});
