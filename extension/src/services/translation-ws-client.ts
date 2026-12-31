import {
  AUDIO_CHANNELS,
  AUDIO_SAMPLE_RATE_HZ,
  STREAM_PROTOCOL_VERSION,
  isValidBackendUrl,
  type ClientStreamMessage,
  type ServerStreamMessage,
  type SourceLanguageCode,
  type TranscriptSegment,
  type TranslationPipelineStatus,
  type TranslationSegment,
} from '@vi/shared';

export interface TranslationWsCallbacks {
  onStatus: (status: TranslationPipelineStatus, detail?: string) => void;
  onInterimTranscript: (segment: TranscriptSegment) => void;
  onFinalTranscript: (segment: TranscriptSegment) => void;
  onFinalTranslation: (translation: TranslationSegment) => void;
  onError: (message: string, retryable: boolean) => void;
}

export interface TranslationWsStartParams {
  backendUrl: string;
  sessionId: string;
  videoId?: string;
  sourceLanguage: SourceLanguageCode;
  authToken?: string;
  videoTimeMs?: number | null;
}

const MAX_RECONNECT_ATTEMPTS = 3;

function normalizeWsEndpoint(rawBase: string): string {
  const trimmed = rawBase.trim().replace(/\/+$/, '');
  if (trimmed.endsWith('/v1/stream')) return trimmed;
  return `${trimmed}/v1/stream`;
}

/**
 * WebSocket bridge client inside the extension service worker.
 * Streams PCM16 frames to the secure VI backend and receives interim/final
 * Korean/Japanese transcripts and finalized English translations.
 */
export class TranslationWsClient {
  private readonly callbacks: TranslationWsCallbacks;
  private ws: WebSocket | null = null;
  private startParams: TranslationWsStartParams | null = null;
  private manualStop = false;
  private paused = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(callbacks: TranslationWsCallbacks) {
    this.callbacks = callbacks;
  }

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  start(params: TranslationWsStartParams): { ok: true } | { ok: false; error: string } {
    if (!isValidBackendUrl(params.backendUrl)) {
      return {
        ok: false,
        error: 'Backend WebSocket URL must start with ws:// or wss:// (configure it in Settings).',
      };
    }

    this.stop();
    this.manualStop = false;
    this.paused = false;
    this.reconnectAttempts = 0;
    this.startParams = { ...params };
    this.connect();
    return { ok: true };
  }

  sendAudioChunk(sequence: number, base64Pcm16: string, durationMs: number): boolean {
    if (this.paused || !this.startParams || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.send({
      type: 'audio:chunk',
      sessionId: this.startParams.sessionId,
      sequence,
      data: base64Pcm16,
      durationMs,
    });
    return true;
  }

  pause(): void {
    this.paused = true;
    if (this.startParams && this.isConnected()) {
      this.send({ type: 'session:pause', sessionId: this.startParams.sessionId });
    }
    this.callbacks.onStatus('paused');
  }

  resume(): void {
    this.paused = false;
    if (this.startParams && this.isConnected()) {
      this.send({ type: 'session:resume', sessionId: this.startParams.sessionId });
    }
    this.callbacks.onStatus('listening');
  }

  setSourceLanguage(sourceLanguage: SourceLanguageCode): void {
    if (this.startParams) {
      this.startParams = { ...this.startParams, sourceLanguage };
      if (this.isConnected()) {
        this.send({
          type: 'session:language',
          sessionId: this.startParams.sessionId,
          sourceLanguage,
        });
      }
    }
  }

  stop(): void {
    this.manualStop = true;
    this.paused = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const socket = this.ws;
    const sid = this.startParams?.sessionId;
    this.ws = null;
    this.startParams = null;

    if (socket) {
      try {
        if (sid && socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'session:stop', sessionId: sid } satisfies ClientStreamMessage));
        }
        socket.close(1000, 'Stopped by user');
      } catch {
        // Ignore teardown errors
      }
    }
    this.callbacks.onStatus('stopped');
  }

  private connect(): void {
    if (!this.startParams) return;
    const endpoint = normalizeWsEndpoint(this.startParams.backendUrl);
    this.callbacks.onStatus(
      this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting',
      this.reconnectAttempts > 0
        ? `Reconnecting (${this.reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})…`
        : 'Connecting to VI backend…',
    );

    let socket: WebSocket;
    try {
      socket = new WebSocket(endpoint);
    } catch (err) {
      this.callbacks.onError(
        err instanceof Error ? err.message : 'Unable to open WebSocket connection.',
        false,
      );
      this.callbacks.onStatus('error', 'Invalid backend URL or connection blocked.');
      return;
    }

    this.ws = socket;

    socket.onopen = () => {
      this.reconnectAttempts = 0;
      if (!this.startParams) return;
      this.send({
        type: 'session:start',
        protocolVersion: STREAM_PROTOCOL_VERSION,
        sessionId: this.startParams.sessionId,
        videoId: this.startParams.videoId,
        sourceLanguage: this.startParams.sourceLanguage,
        targetLanguage: 'en',
        sampleRateHz: AUDIO_SAMPLE_RATE_HZ,
        channels: AUDIO_CHANNELS,
        encoding: 'LINEAR16',
        videoTimeMs: this.startParams.videoTimeMs ?? 0,
        authToken: this.startParams.authToken || undefined,
      });
    };

    socket.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as ServerStreamMessage;
        this.handleServerMessage(msg);
      } catch {
        this.callbacks.onError('Received malformed response from VI backend.', true);
      }
    };

    socket.onerror = () => {
      this.callbacks.onError(
        'Cannot reach VI backend server. Verify the Backend URL in Settings and confirm the server is running.',
        true,
      );
    };

    socket.onclose = () => {
      if (this.ws === socket) {
        this.ws = null;
      }
      if (this.manualStop || !this.startParams) return;

      if (this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
        this.reconnectAttempts += 1;
        const delayMs = Math.min(8000, 1000 * 2 ** (this.reconnectAttempts - 1));
        this.callbacks.onStatus(
          'reconnecting',
          `Connection lost. Retrying in ${Math.round(delayMs / 1000)}s…`,
        );
        this.reconnectTimer = setTimeout(() => {
          if (!this.manualStop && this.startParams) {
            this.connect();
          }
        }, delayMs);
      } else {
        this.callbacks.onStatus('error', 'Disconnected from VI backend after retries.');
      }
    };
  }

  private handleServerMessage(msg: ServerStreamMessage): void {
    switch (msg.type) {
      case 'session:ready':
        this.callbacks.onStatus('listening', `Connected (${msg.sourceLanguage} → en)`);
        return;
      case 'status':
        this.callbacks.onStatus(msg.status, msg.detail);
        return;
      case 'transcript:interim':
        this.callbacks.onInterimTranscript(msg.segment);
        return;
      case 'transcript:final':
        this.callbacks.onFinalTranscript(msg.segment);
        return;
      case 'translation:final':
        this.callbacks.onFinalTranslation(msg.translation);
        return;
      case 'error':
        this.callbacks.onError(msg.message, msg.retryable);
        if (!msg.retryable) {
          this.callbacks.onStatus('error', msg.message);
        }
        return;
      case 'pong':
        return;
    }
  }

  private send(message: ClientStreamMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }
}
