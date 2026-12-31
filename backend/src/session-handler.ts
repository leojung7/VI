import { timingSafeEqual } from 'node:crypto';
import type { WebSocket } from 'ws';
import {
  MultilingualTranslationPipeline,
  TranslationService,
  type StreamingAsrProvider,
  type StreamingAsrSession,
  type TranslationProvider,
} from '@vi/ai-engine';
import {
  MAX_AUDIO_CHUNK_BYTES,
  isClientStreamMessage,
  isSourceLanguageCode,
  isTargetLanguageCode,
  type BackendErrorCode,
  type ServerStreamMessage,
} from '@vi/shared';
import type { BackendConfig } from './config.js';
import { ChunkRateLimiter } from './rate-limiter.js';

function tokensMatch(expected: string, provided: string | undefined): boolean {
  if (!expected) return true;
  if (!provided) return false;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export class BackendStreamSession {
  private readonly ws: WebSocket;
  private readonly config: BackendConfig;
  private readonly asrProvider: StreamingAsrProvider;
  private readonly translationProvider: TranslationProvider;
  private readonly rateLimiter: ChunkRateLimiter;
  private readonly onClosed: () => void;

  private sessionId: string | null = null;
  private asrSession: StreamingAsrSession | null = null;
  private pipeline: MultilingualTranslationPipeline | null = null;
  private bufferedBytes = 0;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;

  constructor(params: {
    ws: WebSocket;
    config: BackendConfig;
    asrProvider: StreamingAsrProvider;
    translationProvider: TranslationProvider;
    onClosed: () => void;
  }) {
    this.ws = params.ws;
    this.config = params.config;
    this.asrProvider = params.asrProvider;
    this.translationProvider = params.translationProvider;
    this.rateLimiter = new ChunkRateLimiter(params.config.rateLimitChunksPerSec);
    this.onClosed = params.onClosed;

    this.resetIdleTimer();
  }

  handleRawMessage(rawData: string | Buffer): void {
    if (this.closed) return;
    this.resetIdleTimer();

    let parsed: unknown;
    try {
      const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
      parsed = JSON.parse(text);
    } catch {
      this.sendError('INVALID_MESSAGE', 'Malformed JSON payload.', false);
      return;
    }

    if (!isClientStreamMessage(parsed)) {
      this.sendError('INVALID_MESSAGE', 'Message failed VI stream protocol validation.', false);
      return;
    }

    switch (parsed.type) {
      case 'ping':
        this.send({ type: 'pong', timestamp: parsed.timestamp });
        return;

      case 'session:start':
        this.handleStart(parsed);
        return;

      case 'audio:chunk':
        this.handleAudioChunk(parsed);
        return;

      case 'session:pause':
        if (this.sessionId && parsed.sessionId === this.sessionId) {
          this.asrSession?.pause();
          this.pipeline?.setPaused(true);
        }
        return;

      case 'session:resume':
        if (this.sessionId && parsed.sessionId === this.sessionId) {
          this.asrSession?.resume();
          this.pipeline?.setPaused(false);
        }
        return;

      case 'session:language':
        if (this.sessionId && parsed.sessionId === this.sessionId) {
          if (!isSourceLanguageCode(parsed.sourceLanguage)) {
            this.sendError('UNSUPPORTED_LANGUAGE', 'Unsupported source language code.', false);
            return;
          }
          this.pipeline?.setSourceLanguage(parsed.sourceLanguage);
          this.send({
            type: 'status',
            sessionId: this.sessionId,
            status: 'listening',
            detail: `Source language set to ${parsed.sourceLanguage}.`,
          });
        }
        return;

      case 'session:stop':
        void this.stopAndReset('stopped');
        return;
    }
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    await this.stopAndReset();
    this.onClosed();
  }

  private handleStart(
    msg: Extract<import('@vi/shared').ClientStreamMessage, { type: 'session:start' }>,
  ): void {
    if (!tokensMatch(this.config.sessionToken, msg.authToken)) {
      this.sendError('UNAUTHORIZED', 'Invalid or missing VI session token.', false);
      return;
    }

    if (!isSourceLanguageCode(msg.sourceLanguage) || !isTargetLanguageCode(msg.targetLanguage)) {
      this.sendError(
        'UNSUPPORTED_LANGUAGE',
        'Supported language pairs are ko-KR -> en, ja-JP -> en, and auto (experimental).',
        false,
      );
      return;
    }

    if (!this.asrProvider.isConfigured) {
      this.sendError(
        'ASR_NOT_CONFIGURED',
        'Speech recognition provider is not configured on this server. Set GOOGLE_APPLICATION_CREDENTIALS.',
        false,
      );
      return;
    }

    if (!this.translationProvider.metadata.isConfigured) {
      this.sendError(
        'TRANSLATION_NOT_CONFIGURED',
        'Translation provider is not configured on this server. Set DEEPL_API_KEY.',
        false,
      );
      return;
    }

    void this.stopAndReset().then(() => {
      if (this.closed) return;
      this.sessionId = msg.sessionId;
      this.bufferedBytes = 0;
      this.rateLimiter.reset();

      const translationService = new TranslationService(this.translationProvider);
      this.pipeline = new MultilingualTranslationPipeline({
        translationService,
        sourceLanguage: msg.sourceLanguage,
        callbacks: {
          onStatus: (status, detail) => {
            if (this.sessionId) {
              this.send({ type: 'status', sessionId: this.sessionId, status, detail });
            }
          },
          onInterim: (segment) => {
            if (this.sessionId) {
              this.send({ type: 'transcript:interim', sessionId: this.sessionId, segment });
            }
          },
          onFinalTranscript: (segment) => {
            if (this.sessionId) {
              this.send({ type: 'transcript:final', sessionId: this.sessionId, segment });
            }
          },
          onFinalTranslation: (translation) => {
            if (this.sessionId) {
              this.send({ type: 'translation:final', sessionId: this.sessionId, translation });
            }
          },
          onError: (err) => {
            const code: BackendErrorCode =
              err.code === 'RATE_LIMITED'
                ? 'RATE_LIMITED'
                : err.code === 'PROVIDER_NOT_CONFIGURED'
                  ? 'TRANSLATION_NOT_CONFIGURED'
                  : 'TRANSLATION_ERROR';
            this.sendError(code, err.message, err.retryable);
          },
        },
      });

      this.asrSession = this.asrProvider.startStream(
        {
          sessionId: msg.sessionId,
          videoId: msg.videoId,
          sourceLanguage: msg.sourceLanguage,
          sampleRateHz: msg.sampleRateHz,
          channels: msg.channels,
          baseVideoTimeMs: msg.videoTimeMs ?? 0,
        },
        {
          onInterim: (seg) => {
            this.pipeline?.handleInterim(seg);
          },
          onFinal: (seg) => {
            void this.pipeline?.handleFinal(seg);
          },
          onError: (err) => {
            const code: BackendErrorCode =
              err.code === 'PROVIDER_NOT_CONFIGURED' ? 'ASR_NOT_CONFIGURED' : 'ASR_ERROR';
            this.sendError(code, err.message, err.retryable);
          },
        },
      );

      this.send({
        type: 'session:ready',
        sessionId: msg.sessionId,
        sourceLanguage: msg.sourceLanguage,
        targetLanguage: msg.targetLanguage,
        asrProvider: this.asrProvider.id,
        translationProvider: this.translationProvider.metadata.id,
        autoDetectSupported: this.asrProvider.autoDetectSupported,
      });
      this.send({ type: 'status', sessionId: msg.sessionId, status: 'listening' });
    });
  }

  private handleAudioChunk(
    msg: Extract<import('@vi/shared').ClientStreamMessage, { type: 'audio:chunk' }>,
  ): void {
    if (!this.sessionId || msg.sessionId !== this.sessionId || !this.asrSession) {
      this.sendError('INVALID_MESSAGE', 'No active session for audio chunk.', false);
      return;
    }

    if (!this.rateLimiter.allow()) {
      this.sendError('RATE_LIMITED', 'Audio chunk rate limit exceeded.', true);
      return;
    }

    const pcm = Buffer.from(msg.data, 'base64');
    if (pcm.byteLength === 0 || pcm.byteLength > MAX_AUDIO_CHUNK_BYTES) {
      this.sendError('INVALID_MESSAGE', 'Audio chunk size out of bounds.', false);
      return;
    }

    if (this.bufferedBytes + pcm.byteLength > this.config.maxBufferBytes) {
      this.sendError(
        'BUFFER_OVERFLOW',
        'Backend audio buffer limit reached; dropping frame to protect memory.',
        true,
      );
      return;
    }

    this.bufferedBytes += pcm.byteLength;
    try {
      this.asrSession.writeAudio(pcm);
    } finally {
      this.bufferedBytes = Math.max(0, this.bufferedBytes - pcm.byteLength);
    }
  }

  private async stopAndReset(finalStatus?: 'stopped'): Promise<void> {
    const prevId = this.sessionId;
    const asr = this.asrSession;
    this.asrSession = null;
    this.pipeline?.reset();
    this.pipeline = null;
    this.sessionId = null;
    this.bufferedBytes = 0;

    if (asr) {
      await asr.stop();
    }

    if (finalStatus && prevId) {
      this.send({ type: 'status', sessionId: prevId, status: finalStatus });
    }
  }

  private resetIdleTimer(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      if (!this.closed) {
        this.sendError('SESSION_LIMIT', 'Session closed due to inactivity timeout.', false);
        void this.close();
        this.ws.close(1000, 'Idle timeout');
      }
    }, this.config.sessionIdleTimeoutMs);
  }

  private send(message: ServerStreamMessage): void {
    if (this.ws.readyState === this.ws.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  private sendError(code: BackendErrorCode, message: string, retryable: boolean): void {
    this.send({
      type: 'error',
      sessionId: this.sessionId ?? undefined,
      code,
      message,
      retryable,
    });
  }
}
