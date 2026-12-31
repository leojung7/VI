import type { SourceLanguageCode, TargetLanguageCode } from '../types/languages.js';
import type { TranscriptSegment, TranslationPipelineStatus, TranslationSegment } from '../types/video.js';

export const STREAM_PROTOCOL_VERSION = 1;
export const AUDIO_SAMPLE_RATE_HZ = 16000;
export const AUDIO_CHANNELS = 1;
export const MAX_AUDIO_CHUNK_BYTES = 64 * 1024;

export type BackendErrorCode =
  | 'UNAUTHORIZED'
  | 'INVALID_MESSAGE'
  | 'UNSUPPORTED_LANGUAGE'
  | 'ASR_NOT_CONFIGURED'
  | 'TRANSLATION_NOT_CONFIGURED'
  | 'ASR_ERROR'
  | 'TRANSLATION_ERROR'
  | 'RATE_LIMITED'
  | 'BUFFER_OVERFLOW'
  | 'SESSION_LIMIT'
  | 'INTERNAL_ERROR';

/**
 * Messages sent from the Chrome extension offscreen/background to the VI backend WebSocket.
 */
export type ClientStreamMessage =
  | {
      type: 'session:start';
      protocolVersion: number;
      sessionId: string;
      videoId?: string;
      sourceLanguage: SourceLanguageCode;
      targetLanguage: TargetLanguageCode;
      sampleRateHz: number;
      channels: number;
      encoding: 'LINEAR16';
      videoTimeMs?: number | null;
      authToken?: string;
    }
  | {
      type: 'audio:chunk';
      sessionId: string;
      sequence: number;
      /** Base64-encoded PCM16 little-endian audio frame. */
      data: string;
      durationMs: number;
      videoTimeMs?: number | null;
    }
  | { type: 'session:pause'; sessionId: string }
  | { type: 'session:resume'; sessionId: string }
  | { type: 'session:stop'; sessionId: string }
  | { type: 'session:language'; sessionId: string; sourceLanguage: SourceLanguageCode }
  | { type: 'ping'; timestamp: number };

/**
 * Messages sent from the VI backend WebSocket to the Chrome extension.
 */
export type ServerStreamMessage =
  | {
      type: 'session:ready';
      sessionId: string;
      sourceLanguage: SourceLanguageCode;
      targetLanguage: TargetLanguageCode;
      asrProvider: string;
      translationProvider: string;
      autoDetectSupported: boolean;
    }
  | {
      type: 'status';
      sessionId: string;
      status: TranslationPipelineStatus;
      detail?: string;
    }
  | {
      type: 'transcript:interim';
      sessionId: string;
      segment: TranscriptSegment;
    }
  | {
      type: 'transcript:final';
      sessionId: string;
      segment: TranscriptSegment;
    }
  | {
      type: 'translation:final';
      sessionId: string;
      translation: TranslationSegment;
    }
  | {
      type: 'error';
      sessionId?: string;
      code: BackendErrorCode;
      message: string;
      retryable: boolean;
    }
  | { type: 'pong'; timestamp: number };

export interface BackendHealthResponse {
  ok: boolean;
  service: 'vi-backend';
  version: string;
  asrProvider: string;
  asrConfigured: boolean;
  translationProvider: string;
  translationConfigured: boolean;
  supportedSourceLanguages: readonly SourceLanguageCode[];
  supportedTargetLanguages: readonly TargetLanguageCode[];
  autoDetectSupported: boolean;
  authRequired: boolean;
}

export function isClientStreamMessage(value: unknown): value is ClientStreamMessage {
  if (typeof value !== 'object' || value === null) return false;
  const msg = value as Record<string, unknown>;
  const type = msg['type'];
  if (typeof type !== 'string') return false;

  switch (type) {
    case 'session:start':
      return (
        msg['protocolVersion'] === STREAM_PROTOCOL_VERSION &&
        typeof msg['sessionId'] === 'string' &&
        msg['sessionId'].length > 0 &&
        typeof msg['sourceLanguage'] === 'string' &&
        typeof msg['targetLanguage'] === 'string' &&
        msg['encoding'] === 'LINEAR16' &&
        typeof msg['sampleRateHz'] === 'number' &&
        msg['sampleRateHz'] >= 8000 &&
        msg['sampleRateHz'] <= 48000 &&
        msg['channels'] === 1
      );
    case 'audio:chunk':
      return (
        typeof msg['sessionId'] === 'string' &&
        typeof msg['sequence'] === 'number' &&
        Number.isInteger(msg['sequence']) &&
        msg['sequence'] >= 0 &&
        typeof msg['data'] === 'string' &&
        msg['data'].length > 0 &&
        msg['data'].length <= Math.ceil((MAX_AUDIO_CHUNK_BYTES * 4) / 3) + 16 &&
        typeof msg['durationMs'] === 'number' &&
        msg['durationMs'] > 0 &&
        msg['durationMs'] <= 5000
      );
    case 'session:pause':
    case 'session:resume':
    case 'session:stop':
      return typeof msg['sessionId'] === 'string' && msg['sessionId'].length > 0;
    case 'session:language':
      return (
        typeof msg['sessionId'] === 'string' &&
        msg['sessionId'].length > 0 &&
        typeof msg['sourceLanguage'] === 'string'
      );
    case 'ping':
      return typeof msg['timestamp'] === 'number';
    default:
      return false;
  }
}
