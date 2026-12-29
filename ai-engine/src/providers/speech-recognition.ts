import type { AudioChunkMetadata, TranscriptSegment } from '@vi/shared';
import type { CapabilityError } from '../types/capabilities.js';

export interface SpeechRecognitionConfig {
  sourceLanguage: string;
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
        'Live speech recognition is not yet connected. Connect a local ASR engine or secure backend provider, or enable Mock Preview explicitly for UI testing.',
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

const SAMPLE_MOCK_DIALOGUE_JA: ReadonlyArray<{ text: string; durationMs: number }> = [
  { text: 'こんにちは、今日は新しい動画の解説を始めます。', durationMs: 4200 },
  { text: 'この機能は、音声をリアルタイムで理解するために設計されています。', durationMs: 4800 },
  { text: 'まずは重要なキーワードを一緒に確認しましょう。', durationMs: 4100 },
  { text: '※ これは開発テスト用のモック字幕です。', durationMs: 3900 },
];

/**
 * Development & testing mock provider ONLY.
 * All emitted segments are strictly flagged with `isMock: true` and prefixed clearly.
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
  private language = 'ja';

  async start(
    config: SpeechRecognitionConfig,
    callbacks: SpeechRecognitionCallbacks,
  ): Promise<void> {
    this.stop();
    this.language = config.sourceLanguage;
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
    const item = SAMPLE_MOCK_DIALOGUE_JA[this.index % SAMPLE_MOCK_DIALOGUE_JA.length]!;
    const now = Date.now();
    const id = `mock-seg-${this.index + 1}`;
    const startMs = this.elapsedMs;
    const endMs = startMs + item.durationMs;
    this.elapsedMs = endMs;
    this.index += 1;

    this.callbacks.onSegment({
      id,
      startMs,
      endMs,
      text: item.text,
      language: this.language,
      status: 'finalized',
      confidence: 0,
      isMock: true,
      createdAt: now,
      updatedAt: now,
    });
  }
}
