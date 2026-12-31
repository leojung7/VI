import {
  normalizeSourceLanguage,
  toDeepLSourceLang,
  toDeepLTargetLang,
  type ConcreteSourceLanguageCode,
  type TranscriptSegment,
  type TranslationSegment,
} from '@vi/shared';
import type { CapabilityResult } from '../types/capabilities.js';

export interface GlossaryEntry {
  sourceTerm: string;
  targetTerm: string;
  note?: string;
}

export interface TranslationRequest {
  segment: TranscriptSegment;
  sourceLanguage: string;
  targetLanguage: string;
  recentDialogue: TranslationSegment[];
  glossary: GlossaryEntry[];
  characterNames: Record<string, string>;
  preferNaturalSubtitles: boolean;
}

export interface TranslationProviderMetadata {
  id: string;
  displayName: string;
  /** True for development mock providers only. */
  isMock: boolean;
  /** True when the provider requires a secure backend proxy to protect API keys. */
  requiresBackendProxy: boolean;
  /** True only when a real provider is wired and usable. */
  isConfigured: boolean;
  notes?: string;
}

export interface TranslationProvider {
  readonly metadata: TranslationProviderMetadata;
  translate(request: TranslationRequest): Promise<CapabilityResult<TranslationSegment>>;
}

export interface DeepLProviderConfig {
  /** Server-side DeepL API key (e.g. from process.env.DEEPL_API_KEY). NEVER pass in browser code. */
  apiKey: string;
  /** Optional custom endpoint override; auto-detects free (:fx) vs pro endpoint otherwise. */
  endpoint?: string;
  /** Request timeout in ms (default 10000). */
  timeoutMs?: number;
  /** Optional DeepL glossary ID for consistent terminology/character names. */
  glossaryId?: string;
  /** Optional custom fetch implementation for unit tests. */
  fetchFn?: typeof fetch;
}

interface DeepLApiResponse {
  translations?: Array<{
    detected_source_language?: string;
    text?: string;
  }>;
  message?: string;
}

/**
 * Real DeepL API v2 Translation Provider (SERVER-SIDE ONLY).
 * Supports Korean (KO) -> English (EN-US) and Japanese (JA) -> English (EN-US)
 * with conversational `context` from recent finalized dialogue segments.
 */
export class DeepLTranslationProvider implements TranslationProvider {
  readonly metadata: TranslationProviderMetadata;
  private readonly apiKey: string;
  private readonly endpoint: string;
  private readonly timeoutMs: number;
  private readonly glossaryId: string | undefined;
  private readonly fetchFn: typeof fetch;

  constructor(config: DeepLProviderConfig) {
    this.apiKey = config.apiKey.trim();
    const isFreeKey = this.apiKey.endsWith(':fx');
    this.endpoint =
      config.endpoint?.trim() ||
      (isFreeKey
        ? 'https://api-free.deepl.com/v2/translate'
        : 'https://api.deepl.com/v2/translate');
    this.timeoutMs = config.timeoutMs ?? 10_000;
    this.glossaryId = config.glossaryId;
    this.fetchFn = config.fetchFn ?? fetch;
    this.metadata = {
      id: 'deepl-api-v2',
      displayName: isFreeKey ? 'DeepL API Free (v2)' : 'DeepL API Pro (v2)',
      isMock: false,
      requiresBackendProxy: true,
      isConfigured: this.apiKey.length > 0,
      notes: 'Server-side Korean/Japanese -> English translation via DeepL REST API v2.',
    };
  }

  async translate(request: TranslationRequest): Promise<CapabilityResult<TranslationSegment>> {
    if (!this.apiKey) {
      return {
        ok: false,
        providerId: this.metadata.id,
        error: {
          code: 'PROVIDER_NOT_CONFIGURED',
          message: 'DEEPL_API_KEY is not configured on the VI backend server.',
          retryable: false,
        },
      };
    }

    const text = request.segment.text.trim();
    if (!text) {
      return {
        ok: false,
        providerId: this.metadata.id,
        error: {
          code: 'INVALID_INPUT',
          message: 'Cannot translate an empty transcript segment.',
          retryable: false,
        },
      };
    }

    const normalized = normalizeSourceLanguage(request.sourceLanguage || request.segment.language);
    const concreteSource: ConcreteSourceLanguageCode | null =
      normalized === 'ko-KR' || normalized === 'ja-JP' ? normalized : null;

    const recentContext = request.recentDialogue
      .slice(-4)
      .map((s) => s.sourceText)
      .filter((s) => s.trim().length > 0)
      .join(' ');

    const bodyPayload: Record<string, unknown> = {
      text: [text],
      target_lang: toDeepLTargetLang('en'),
      split_sentences: 'nonewlines',
    };
    if (concreteSource) {
      bodyPayload['source_lang'] = toDeepLSourceLang(concreteSource);
    }
    if (recentContext) {
      bodyPayload['context'] = recentContext.slice(-500);
    }
    if (this.glossaryId && concreteSource) {
      bodyPayload['glossary_id'] = this.glossaryId;
    }

    const start = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchFn(this.endpoint, {
        method: 'POST',
        headers: {
          Authorization: `DeepL-Auth-Key ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(bodyPayload),
        signal: controller.signal,
      });

      if (response.status === 429 || response.status === 456) {
        return {
          ok: false,
          providerId: this.metadata.id,
          error: {
            code: 'RATE_LIMITED',
            message:
              response.status === 456
                ? 'DeepL API character quota exceeded.'
                : 'DeepL API rate limit reached. Retrying shortly.',
            retryable: response.status === 429,
          },
        };
      }

      if (response.status === 401 || response.status === 403) {
        return {
          ok: false,
          providerId: this.metadata.id,
          error: {
            code: 'PROVIDER_NOT_CONFIGURED',
            message: 'DeepL API authentication failed. Verify DEEPL_API_KEY on the backend.',
            retryable: false,
          },
        };
      }

      if (!response.ok) {
        return {
          ok: false,
          providerId: this.metadata.id,
          error: {
            code: 'NETWORK_ERROR',
            message: `DeepL API returned HTTP ${response.status}.`,
            retryable: response.status >= 500,
          },
        };
      }

      const data = (await response.json()) as DeepLApiResponse;
      const first = data.translations?.[0];
      if (!first || typeof first.text !== 'string') {
        return {
          ok: false,
          providerId: this.metadata.id,
          error: {
            code: 'UNKNOWN',
            message: 'DeepL API returned an empty translation payload.',
            retryable: true,
          },
        };
      }

      const detectedLang =
        first.detected_source_language === 'KO'
          ? 'ko-KR'
          : first.detected_source_language === 'JA'
            ? 'ja-JP'
            : concreteSource ?? request.sourceLanguage;

      const now = Date.now();
      return {
        ok: true,
        providerId: this.metadata.id,
        isMock: false,
        latencyMs: now - start,
        data: {
          id: `tr-${request.segment.id}`,
          segmentId: `tr-${request.segment.id}`,
          sourceSegmentId: request.segment.id,
          videoId: request.segment.videoId,
          sessionId: request.segment.sessionId,
          sourceLanguage: detectedLang,
          targetLanguage: 'en',
          sourceText: text,
          originalText: text,
          translatedText: first.text,
          startMs: request.segment.startMs,
          endMs: request.segment.endMs,
          startTime: request.segment.startMs,
          endTime: request.segment.endMs,
          status: request.segment.status,
          isFinal: request.segment.status === 'finalized',
          speakerId: request.segment.speakerId,
          confidence: request.segment.confidence,
          providerId: this.metadata.id,
          isMock: false,
          createdAt: now,
          updatedAt: now,
        },
      };
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      return {
        ok: false,
        providerId: this.metadata.id,
        error: {
          code: isTimeout ? 'NETWORK_ERROR' : 'UNKNOWN',
          message: isTimeout
            ? `DeepL API request timed out after ${this.timeoutMs}ms.`
            : err instanceof Error
              ? err.message
              : 'DeepL API request failed.',
          retryable: true,
        },
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Planned / evaluated backend-proxied providers (metadata only — no API keys or browser calls).
 */
export const PLANNED_TRANSLATION_PROVIDERS: ReadonlyArray<TranslationProviderMetadata> = [
  {
    id: 'deepl-api-v2',
    displayName: 'DeepL API (v2)',
    isMock: false,
    requiresBackendProxy: true,
    isConfigured: false,
    notes: 'Selected Phase 3 MVP provider for Korean/Japanese -> English via secure backend proxy.',
  },
  {
    id: 'google-cloud-translation-llm',
    displayName: 'Google Cloud Translation LLM',
    isMock: false,
    requiresBackendProxy: true,
    isConfigured: false,
    notes: 'Alternative candidate behind backend proxy for future comparison.',
  },
  {
    id: 'multilingual-llm',
    displayName: 'General-Purpose Multilingual LLM',
    isMock: false,
    requiresBackendProxy: true,
    isConfigured: false,
    notes: 'Future candidate for rich dialogue nuance, Ask VI, vocabulary, and grammar.',
  },
];

/**
 * Default honest provider when no translation backend is connected.
 */
export class UnconfiguredTranslationProvider implements TranslationProvider {
  readonly metadata: TranslationProviderMetadata = {
    id: 'unconfigured-translation',
    displayName: 'No Translation Provider Configured',
    isMock: false,
    requiresBackendProxy: true,
    isConfigured: false,
    notes:
      'Static hosting (GitHub Pages) cannot hold API secrets. Connect the VI backend with DEEPL_API_KEY to enable live Korean and Japanese translation.',
  };

  async translate(_request: TranslationRequest): Promise<CapabilityResult<TranslationSegment>> {
    return {
      ok: false,
      providerId: this.metadata.id,
      error: {
        code: 'PROVIDER_NOT_CONFIGURED',
        message:
          'No real translation provider is connected yet. Configure the VI backend with DEEPL_API_KEY to translate Korean and Japanese videos.',
        retryable: false,
      },
    };
  }
}

const MOCK_TRANSLATIONS: Record<string, string> = {
  '안녕하세요, 오늘은 새로운 영상 내용을 함께 살펴보겠습니다.':
    '[MOCK] Hello — today we are going to walk through the new video together.',
  '이 기능은 음성을 실시간으로 이해하고 번역하기 위해 설계되었습니다.':
    '[MOCK] This feature is designed to understand and translate speech in real time.',
  '먼저 중요한 핵심 표현부터 같이 확인해 볼까요?':
    '[MOCK] Shall we check the key expressions together first?',
  '※ 이 자막은 개발 테스트용 모크 데이터입니다.':
    '[MOCK] Note: This subtitle is mock data for development testing only.',
  'こんにちは、今日は新しい動画の解説を始めます。':
    '[MOCK] Hello — today we are starting a walkthrough of the new video.',
  'この機能は、音声をリアルタイムで理解するために設計されています。':
    '[MOCK] This feature is designed to understand audio in real time.',
  'まずは重要なキーワードを一緒に確認しましょう。':
    '[MOCK] First, let us review the key terms together.',
  '※ これは開発テスト用のモック字幕です。':
    '[MOCK] Note: This is a mock subtitle for development testing only.',
};

export interface MockTranslationProviderOptions {
  isProduction?: boolean;
  allowInProduction?: boolean;
}

/**
 * Development & testing mock provider ONLY.
 * Explicitly flags every translation with `isMock: true` and refuses to run in production.
 */
export class MockTranslationProvider implements TranslationProvider {
  readonly metadata: TranslationProviderMetadata = {
    id: 'mock-translation-dev',
    displayName: 'Mock Translation Provider (Dev Only)',
    isMock: true,
    requiresBackendProxy: false,
    isConfigured: true,
    notes: 'Development-only static sample mapping. Does NOT perform real AI translation.',
  };

  private readonly isProduction: boolean;
  private readonly allowInProduction: boolean;

  constructor(options: MockTranslationProviderOptions = {}) {
    this.isProduction = options.isProduction ?? false;
    this.allowInProduction = options.allowInProduction ?? false;
  }

  async translate(request: TranslationRequest): Promise<CapabilityResult<TranslationSegment>> {
    if (this.isProduction && !this.allowInProduction) {
      return {
        ok: false,
        providerId: this.metadata.id,
        error: {
          code: 'PROVIDER_NOT_CONFIGURED',
          message: 'Mock translation provider is disabled in production builds.',
          retryable: false,
        },
      };
    }

    const start = Date.now();
    const mapped =
      MOCK_TRANSLATIONS[request.segment.text] ??
      `[MOCK] (Sample preview for: ${request.segment.text})`;
    const now = Date.now();

    return {
      ok: true,
      providerId: this.metadata.id,
      isMock: true,
      latencyMs: now - start,
      data: {
        id: `tr-${request.segment.id}`,
        segmentId: `tr-${request.segment.id}`,
        sourceSegmentId: request.segment.id,
        videoId: request.segment.videoId,
        sessionId: request.segment.sessionId,
        sourceLanguage: request.sourceLanguage,
        targetLanguage: request.targetLanguage,
        sourceText: request.segment.text,
        originalText: request.segment.text,
        translatedText: mapped,
        startMs: request.segment.startMs,
        endMs: request.segment.endMs,
        startTime: request.segment.startMs,
        endTime: request.segment.endMs,
        status: request.segment.status,
        isFinal: request.segment.status === 'finalized',
        providerId: this.metadata.id,
        isMock: true,
        createdAt: now,
        updatedAt: now,
      },
    };
  }
}

export class TranslationService {
  private provider: TranslationProvider;
  private glossary: GlossaryEntry[] = [];
  private characterNames: Record<string, string> = {};

  constructor(provider: TranslationProvider = new UnconfiguredTranslationProvider()) {
    this.provider = provider;
  }

  getProviderMetadata(): TranslationProviderMetadata {
    return this.provider.metadata;
  }

  setProvider(provider: TranslationProvider): void {
    this.provider = provider;
  }

  setGlossary(entries: GlossaryEntry[]): void {
    this.glossary = [...entries];
  }

  setCharacterNames(names: Record<string, string>): void {
    this.characterNames = { ...names };
  }

  async translateSegment(params: {
    segment: TranscriptSegment;
    sourceLanguage: string;
    targetLanguage: string;
    recentDialogue: TranslationSegment[];
    preferNaturalSubtitles?: boolean;
  }): Promise<CapabilityResult<TranslationSegment>> {
    return this.provider.translate({
      segment: params.segment,
      sourceLanguage: params.sourceLanguage,
      targetLanguage: params.targetLanguage,
      recentDialogue: params.recentDialogue,
      glossary: this.glossary,
      characterNames: this.characterNames,
      preferNaturalSubtitles: params.preferNaturalSubtitles ?? true,
    });
  }
}
