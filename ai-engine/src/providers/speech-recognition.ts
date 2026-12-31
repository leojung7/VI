import type {
  AudioChunkMetadata,
  ConcreteSourceLanguageCode,
  SourceLanguageCode,
  TranscriptSegment,
} from '@vi/shared';
import type { CapabilityError } from '../types/capabilities.js';

export interface SpeechRecognitionConfig {
  sourceLanguage: SourceLanguageCode | string;
  enableInterimResults: boolean;
  /** True only when running locally inside a future Whisper/WebGPU engine. */
  isLocalEngine: boolean;
}

export interface SpeechRecognitionCallbacks {
  onSegment: (segment: TranscriptSegment) => void;
  onError: (error: CapabilityError) => void;
  onStatusChange?: (status: 'idle' | 'listening' | 'paused' | 'stopped' | 'error') => void;
}

export interface SpeechRecognitionProvider {
  readonly id: string;
  readonly displayName: string;
  readonly isMock: boolean;
  readonly isConfigured: boolean;
  start(config: SpeechRecognitionConfig, callbacks: SpeechRecognitionCallbacks): Promise<void>;
  pushAudioMetadata(chunk: AudioChunkMetadata): void;
  pause(): Promise<void>;
  resume(): Promise<void>;
  stop(): Promise<void>;
}

/**
 * Backend-grade streaming ASR contract (PCM16 linear audio -> interim/final segments).
 * Keeps the VI backend decoupled from Google Cloud Speech-to-Text so other providers
 * (Whisper server, Deepgram, Azure Speech, etc.) can be substituted later.
 */
export interface StreamingAsrStartOptions {
  sessionId: string;
  videoId?: string;
  sourceLanguage: SourceLanguageCode;
  sampleRateHz: number;
  channels: number;
  baseVideoTimeMs?: number | null;
}

export interface StreamingAsrHandlers {
  onInterim: (segment: TranscriptSegment) => void;
  onFinal: (segment: TranscriptSegment) => void;
  onError: (error: CapabilityError) => void;
  onClose?: (reason: string) => void;
}

export interface StreamingAsrSession {
  writeAudio(pcm16Chunk: Buffer): boolean;
  pause(): void;
  resume(): void;
  stop(): Promise<void>;
  isActive(): boolean;
}

export interface StreamingAsrProvider {
  readonly id: string;
  readonly displayName: string;
  readonly isMock: boolean;
  readonly isConfigured: boolean;
  readonly autoDetectSupported: boolean;
  readonly supportedLanguages: ReadonlyArray<ConcreteSourceLanguageCode>;
  startStream(options: StreamingAsrStartOptions, handlers: StreamingAsrHandlers): StreamingAsrSession;
}

/**
 * Default honest provider when no real speech recognition engine is connected.
 * Never fabricates transcripts.
 */
export class UnconfiguredSpeechRecognitionProvider implements SpeechRecognitionProvider {
  readonly id = 'unconfigured-asr';
  readonly displayName = 'No Speech Engine Configured';
  readonly isMock = false;
  readonly isConfigured = false;

  async start(
    _config: SpeechRecognitionConfig,
    callbacks: SpeechRecognitionCallbacks,
  ): Promise<void> {
    callbacks.onStatusChange?.('error');
    callbacks.onError({
      code: 'PROVIDER_NOT_CONFIGURED',
      message:
        'Live speech recognition is not yet connected. Configure the VI backend with Google Cloud Speech-to-Text credentials to enable live Korean and Japanese transcription.',
      retryable: false,
    });
  }

  pushAudioMetadata(_chunk: AudioChunkMetadata): void {
    // No-op: never retain or fabricate audio transcripts.
  }

  async pause(): Promise<void> {}
  async resume(): Promise<void> {}
  async stop(): Promise<void> {}
}

export class UnconfiguredStreamingAsrProvider implements StreamingAsrProvider {
  readonly id = 'unconfigured-streaming-asr';
  readonly displayName = 'No Streaming ASR Configured';
  readonly isMock = false;
  readonly isConfigured = false;
  readonly autoDetectSupported = false;
  readonly supportedLanguages: ReadonlyArray<ConcreteSourceLanguageCode> = ['ko-KR', 'ja-JP'];

  startStream(
    _options: StreamingAsrStartOptions,
    handlers: StreamingAsrHandlers,
  ): StreamingAsrSession {
    handlers.onError({
      code: 'PROVIDER_NOT_CONFIGURED',
      message:
        'Streaming speech recognition is not configured on this server. Set GOOGLE_APPLICATION_CREDENTIALS (or GOOGLE_CLOUD_PROJECT credentials) on the VI backend.',
      retryable: false,
    });
    return {
      writeAudio: () => false,
      pause: () => {},
      resume: () => {},
      stop: async () => {},
      isActive: () => false,
    };
  }
}

const SAMPLE_MOCK_DIALOGUE: Record<
  ConcreteSourceLanguageCode,
  ReadonlyArray<{ text: string; durationMs: number }>
> = {
  'ko-KR': [
    { text: '안녕하세요, 오늘은 새로운 영상 내용을 함께 살펴보겠습니다.', durationMs: 4200 },
    { text: '이 기능은 음성을 실시간으로 이해하고 번역하기 위해 설계되었습니다.', durationMs: 4800 },
    { text: '먼저 중요한 핵심 표현부터 같이 확인해 볼까요?', durationMs: 4100 },
    { text: '※ 이 자막은 개발 테스트용 모크 데이터입니다.', durationMs: 3900 },
  ],
  'ja-JP': [
    { text: 'こんにちは、今日は新しい動画の解説を始めます。', durationMs: 4200 },
    { text: 'この機能は、音声をリアルタイムで理解するために設計されています。', durationMs: 4800 },
    { text: 'まずは重要なキーワードを一緒に確認しましょう。', durationMs: 4100 },
    { text: '※ これは開発テスト用のモック字幕です。', durationMs: 3900 },
  ],
};

export interface MockProviderOptions {
  /** Guard preventing accidental activation in production environments. */
  allowInProduction?: boolean;
  isProduction?: boolean;
}

/**
 * Development & testing mock provider ONLY.
 * Throws if constructed/started in production unless explicitly overridden for isolated tests.
 * All emitted segments are strictly flagged with `isMock: true`.
 */
export class MockSpeechRecognitionProvider implements SpeechRecognitionProvider {
  readonly id = 'mock-asr-dev';
  readonly displayName = 'Mock Speech Provider (Dev Only)';
  readonly isMock = true;
  readonly isConfigured = true;

  private timer: ReturnType<typeof setInterval> | null = null;
  private index = 0;
  private elapsedMs = 0;
  private paused = false;
  private callbacks: SpeechRecognitionCallbacks | null = null;
  private language: ConcreteSourceLanguageCode = 'ko-KR';
  private readonly isProduction: boolean;
  private readonly allowInProduction: boolean;

  constructor(options: MockProviderOptions = {}) {
    this.isProduction = options.isProduction ?? false;
    this.allowInProduction = options.allowInProduction ?? false;
  }

  async start(
    config: SpeechRecognitionConfig,
    callbacks: SpeechRecognitionCallbacks,
  ): Promise<void> {
    if (this.isProduction && !this.allowInProduction) {
      callbacks.onStatusChange?.('error');
      callbacks.onError({
        code: 'PROVIDER_NOT_CONFIGURED',
        message: 'Mock speech provider is disabled in production builds.',
        retryable: false,
      });
      return;
    }

    await this.stop();
    this.language =
      config.sourceLanguage === 'ja-JP' || config.sourceLanguage === 'ja' ? 'ja-JP' : 'ko-KR';
    this.callbacks = callbacks;
    this.index = 0;
    this.elapsedMs = 0;
    this.paused = false;

    callbacks.onStatusChange?.('listening');
    this.emitNextSegment();

    this.timer = setInterval(() => {
      if (!this.paused) {
        this.emitNextSegment();
      }
    }, 4500);
  }

  pushAudioMetadata(_chunk: AudioChunkMetadata): void {
    // Mock provider ignores real audio bytes/metadata.
  }

  async pause(): Promise<void> {
    this.paused = true;
    this.callbacks?.onStatusChange?.('paused');
  }

  async resume(): Promise<void> {
    this.paused = false;
    this.callbacks?.onStatusChange?.('listening');
  }

  async stop(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.callbacks?.onStatusChange?.('stopped');
    this.callbacks = null;
  }

  private emitNextSegment(): void {
    if (!this.callbacks) return;
    const bank = SAMPLE_MOCK_DIALOGUE[this.language];
    const item = bank[this.index % bank.length]!;
    const now = Date.now();
    const id = `mock-seg-${this.index + 1}`;
    const startMs = this.elapsedMs;
    const endMs = startMs + item.durationMs;
    this.elapsedMs = endMs;
    this.index += 1;

    this.callbacks.onSegment({
      id,
      segmentId: id,
      startMs,
      endMs,
      text: item.text,
      language: this.language,
      sourceLanguage: this.language,
      targetLanguage: 'en',
      status: 'finalized',
      isFinal: true,
      confidence: 0,
      isMock: true,
      createdAt: now,
      updatedAt: now,
    });
  }
}
