import { SpeechClient } from '@google-cloud/speech';
import type {
  StreamingAsrHandlers,
  StreamingAsrProvider,
  StreamingAsrSession,
  StreamingAsrStartOptions,
} from '@vi/ai-engine';
import type { ConcreteSourceLanguageCode, TranscriptSegment } from '@vi/shared';

interface GoogleWordInfo {
  startTime?: { seconds?: string | number | null; nanos?: number | null } | null;
  endTime?: { seconds?: string | number | null; nanos?: number | null } | null;
}

interface GoogleStreamingResult {
  isFinal?: boolean | null;
  languageCode?: string | null;
  resultEndTime?: { seconds?: string | number | null; nanos?: number | null } | null;
  alternatives?: Array<{
    transcript?: string | null;
    confidence?: number | null;
    words?: GoogleWordInfo[] | null;
  }> | null;
}

interface GoogleStreamingResponse {
  results?: GoogleStreamingResult[] | null;
  error?: { message?: string | null; code?: number | null } | null;
}

function durationToMs(duration: { seconds?: string | number | null; nanos?: number | null } | null | undefined): number | null {
  if (!duration) return null;
  const sec = Number(duration.seconds ?? 0);
  const nanos = Number(duration.nanos ?? 0);
  if (!Number.isFinite(sec) || !Number.isFinite(nanos)) return null;
  return Math.max(0, Math.round(sec * 1000 + nanos / 1_000_000));
}

function mapProviderLanguage(raw: string | null | undefined, fallback: ConcreteSourceLanguageCode): string {
  if (!raw) return fallback;
  const lower = raw.toLowerCase();
  if (lower.startsWith('ko')) return 'ko-KR';
  if (lower.startsWith('ja')) return 'ja-JP';
  return fallback;
}

/**
 * Real Google Cloud Speech-to-Text v1 streaming recognition provider (SERVER-SIDE ONLY).
 * Uses gRPC streamingRecognize bridged from the extension's WebSocket PCM16 audio stream.
 *
 * Note on Auto Detect:
 * Google Cloud STT v1 supports `alternativeLanguageCodes` (best-effort detection between
 * `ko-KR` and `ja-JP`). Explicit manual selection (`ko-KR` or `ja-JP`) is more accurate.
 */
export class GoogleCloudSpeechStreamingProvider implements StreamingAsrProvider {
  readonly id = 'google-cloud-stt-v1';
  readonly displayName = 'Google Cloud Speech-to-Text (Streaming v1)';
  readonly isMock = false;
  readonly isConfigured: boolean;
  readonly autoDetectSupported = true;
  readonly supportedLanguages: ReadonlyArray<ConcreteSourceLanguageCode> = ['ko-KR', 'ja-JP'];

  private readonly credentialsPath: string;
  private client: SpeechClient | null = null;

  constructor(credentialsPath: string) {
    this.credentialsPath = credentialsPath.trim();
    this.isConfigured = this.credentialsPath.length > 0;
  }

  startStream(
    options: StreamingAsrStartOptions,
    handlers: StreamingAsrHandlers,
  ): StreamingAsrSession {
    if (!this.isConfigured) {
      handlers.onError({
        code: 'PROVIDER_NOT_CONFIGURED',
        message:
          'Google Cloud Speech-to-Text credentials are not configured. Set GOOGLE_APPLICATION_CREDENTIALS on the VI backend.',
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

    if (!this.client) {
      this.client = new SpeechClient({ keyFilename: this.credentialsPath });
    }

    const client = this.client;
    let active = true;
    let paused = false;
    let segmentSeq = 1;
    let currentUtteranceId = `${options.sessionId}-seg-${segmentSeq}`;
    let lastFinalEndMs = options.baseVideoTimeMs ?? 0;
    let streamRotateTimer: ReturnType<typeof setTimeout> | null = null;

    const primaryLang: ConcreteSourceLanguageCode =
      options.sourceLanguage === 'ja-JP' ? 'ja-JP' : 'ko-KR';
    const alternativeLanguageCodes =
      options.sourceLanguage === 'auto' ? ['ja-JP'] : undefined;

    let recognizeStream: ReturnType<SpeechClient['streamingRecognize']> | null = null;

    const createStream = () => {
      if (!active) return;
      if (streamRotateTimer) clearTimeout(streamRotateTimer);

      const stream = client.streamingRecognize({
        config: {
          encoding: 'LINEAR16',
          sampleRateHertz: options.sampleRateHz,
          languageCode: primaryLang,
          ...(alternativeLanguageCodes ? { alternativeLanguageCodes } : {}),
          enableAutomaticPunctuation: true,
          enableWordTimeOffsets: true,
        },
        interimResults: true,
      });

      stream.on('data', (response: GoogleStreamingResponse) => {
        if (!active || paused) return;
        if (response.error?.message) {
          handlers.onError({
            code: 'NETWORK_ERROR',
            message: `Speech recognition error: ${response.error.message}`,
            retryable: true,
          });
          return;
        }

        const result = response.results?.[0];
        const alt = result?.alternatives?.[0];
        const text = alt?.transcript?.trim() ?? '';
        if (!result || !alt || !text) return;

        const words = alt.words ?? [];
        const firstWordStart = durationToMs(words[0]?.startTime);
        const lastWordEnd = durationToMs(words[words.length - 1]?.endTime);
        const endFromResult = durationToMs(result.resultEndTime);
        const base = options.baseVideoTimeMs ?? 0;
        const startMs = firstWordStart !== null ? base + firstWordStart : lastFinalEndMs;
        const endMs =
          lastWordEnd !== null
            ? base + lastWordEnd
            : endFromResult !== null
              ? base + endFromResult
              : startMs + 1000;

        const detectedLang = mapProviderLanguage(result.languageCode, primaryLang);
        const now = Date.now();
        const segment: TranscriptSegment = {
          id: currentUtteranceId,
          segmentId: currentUtteranceId,
          videoId: options.videoId,
          sessionId: options.sessionId,
          startMs,
          endMs: Math.max(startMs, endMs),
          text,
          language: detectedLang,
          sourceLanguage: detectedLang,
          targetLanguage: 'en',
          status: result.isFinal ? 'finalized' : 'partial',
          isFinal: Boolean(result.isFinal),
          confidence: typeof alt.confidence === 'number' ? alt.confidence : undefined,
          isMock: false,
          createdAt: now,
          updatedAt: now,
        };

        if (result.isFinal) {
          lastFinalEndMs = segment.endMs;
          handlers.onFinal(segment);
          segmentSeq += 1;
          currentUtteranceId = `${options.sessionId}-seg-${segmentSeq}`;
        } else {
          handlers.onInterim(segment);
        }
      });

      stream.on('error', (err: Error) => {
        if (!active) return;
        handlers.onError({
          code: 'NETWORK_ERROR',
          message: `Google STT stream error: ${err.message}`,
          retryable: true,
        });
      });

      stream.on('end', () => {
        if (active && !paused && recognizeStream === stream) {
          recognizeStream = null;
          createStream();
        }
      });

      recognizeStream = stream;

      // Rotate stream before Google Cloud STT v1's 305-second streaming limit.
      streamRotateTimer = setTimeout(() => {
        if (active && recognizeStream === stream) {
          stream.end();
        }
      }, 240_000);
    };

    createStream();

    return {
      writeAudio(pcm16Chunk: Buffer): boolean {
        if (!active || paused || !recognizeStream || recognizeStream.destroyed) return false;
        return recognizeStream.write(pcm16Chunk);
      },
      pause(): void {
        paused = true;
      },
      resume(): void {
        paused = false;
        if (active && !recognizeStream) {
          createStream();
        }
      },
      async stop(): Promise<void> {
        active = false;
        if (streamRotateTimer) {
          clearTimeout(streamRotateTimer);
          streamRotateTimer = null;
        }
        const stream = recognizeStream;
        recognizeStream = null;
        if (stream && !stream.destroyed) {
          stream.end();
        }
        handlers.onClose?.('Stopped by session');
      },
      isActive(): boolean {
        return active;
      },
    };
  }
}
