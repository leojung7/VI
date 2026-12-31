import { AUDIO_SAMPLE_RATE_HZ, isExtensionMessage, type ExtensionMessage } from '@vi/shared';

interface ActiveOffscreenCapture {
  tabId: number;
  stream: MediaStream;
  audioContext: AudioContext;
  sourceNode: MediaStreamAudioSourceNode;
  analyserNode: AnalyserNode;
  processorNode: ScriptProcessorNode | null;
  levelTimer: number;
  paused: boolean;
  streamPcm: boolean;
  sequence: number;
  pcmRemainder: number[];
}

const PCM_FRAME_SAMPLES = 4000; // 250ms @ 16kHz = 8000 bytes PCM16 mono
let active: ActiveOffscreenCapture | null = null;

function notifyBackground(message: ExtensionMessage): void {
  try {
    chrome.runtime.sendMessage(message, () => {
      void chrome.runtime.lastError;
    });
  } catch {
    // Ignore teardown race
  }
}

function downsampleToInt16(input: Float32Array, inputRate: number, outputRate: number): number[] {
  if (inputRate <= outputRate) {
    const out: number[] = new Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i] ?? 0));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  const ratio = inputRate / outputRate;
  const outputLength = Math.floor(input.length / ratio);
  const out: number[] = new Array(outputLength);
  for (let i = 0; i < outputLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += input[j] ?? 0;
      count += 1;
    }
    const avg = count > 0 ? sum / count : 0;
    const s = Math.max(-1, Math.min(1, avg));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

function int16SamplesToBase64(samples: number[]): string {
  const buffer = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < samples.length; i++) {
    view.setInt16(i * 2, Math.round(samples[i] ?? 0), true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

async function cleanupCapture(reason?: string): Promise<void> {
  if (!active) return;
  const current = active;
  active = null;

  window.clearInterval(current.levelTimer);

  try {
    if (current.processorNode) {
      current.processorNode.onaudioprocess = null;
      current.processorNode.disconnect();
    }
  } catch {
    // already disconnected
  }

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

  current.pcmRemainder.length = 0;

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

async function startCapture(
  streamId: string,
  tabId: number,
  streamPcm = false,
): Promise<{ ok: true } | { ok: false; error: string }> {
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

    let processorNode: ScriptProcessorNode | null = null;
    if (streamPcm) {
      processorNode = audioContext.createScriptProcessor(4096, 1, 1);
      // Connect through a silent gain node so ScriptProcessor fires without echoing double audio.
      const muteGain = audioContext.createGain();
      muteGain.gain.value = 0;
      sourceNode.connect(processorNode);
      processorNode.connect(muteGain);
      muteGain.connect(audioContext.destination);

      processorNode.onaudioprocess = (event: AudioProcessingEvent) => {
        if (!active || active.paused || !active.streamPcm) return;
        const input = event.inputBuffer.getChannelData(0);
        const samples = downsampleToInt16(input, audioContext.sampleRate, AUDIO_SAMPLE_RATE_HZ);
        for (let i = 0; i < samples.length; i++) {
          active.pcmRemainder.push(samples[i]!);
        }

        // Bound memory: never keep more than ~2 seconds queued in memory.
        const maxQueued = PCM_FRAME_SAMPLES * 8;
        if (active.pcmRemainder.length > maxQueued) {
          active.pcmRemainder.splice(0, active.pcmRemainder.length - maxQueued);
        }

        while (active.pcmRemainder.length >= PCM_FRAME_SAMPLES) {
          const frame = active.pcmRemainder.splice(0, PCM_FRAME_SAMPLES);
          const durationMs = Math.round((frame.length / AUDIO_SAMPLE_RATE_HZ) * 1000);
          const data = int16SamplesToBase64(frame);
          notifyBackground({
            type: 'vi:audio-pcm-chunk',
            tabId: active.tabId,
            sequence: active.sequence++,
            data,
            durationMs,
          });
        }
      };
    }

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
      processorNode,
      levelTimer,
      paused: false,
      streamPcm,
      sequence: 0,
      pcmRemainder: [],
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
    void startCapture(rawMessage.streamId, rawMessage.tabId, rawMessage.streamPcm ?? false).then(
      (res) => sendResponse(res),
    );
    return true;
  }

  if (rawMessage.type === 'vi:offscreen-pause') {
    if (active) {
      active.paused = true;
      active.pcmRemainder.length = 0;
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
