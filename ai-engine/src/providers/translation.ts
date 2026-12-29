import type { TranscriptSegment, TranslationSegment } from '@vi/shared';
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

/**
 * Planned backend-proxied providers (metadata only — no API keys or browser calls).
 */
export const PLANNED_TRANSLATION_PROVIDERS: ReadonlyArray<TranslationProviderMetadata> = [
  {
    id: 'google-cloud-translation-llm',
    displayName: 'Google Cloud Translation LLM',
    isMock: false,
    requiresBackendProxy: true,
    isConfigured: false,
    notes: 'Planned candidate via secure backend proxy. Never store credentials in website/extension.',
  },
  {
    id: 'deepl-api',
    displayName: 'DeepL API',
    isMock: false,
    requiresBackendProxy: true,
    isConfigured: false,
    notes: 'Planned candidate via secure backend proxy for glossary-friendly Japanese→English subtitles.',
  },
  {
    id: 'multilingual-llm',
    displayName: 'General-Purpose Multilingual LLM',
    isMock: false,
    requiresBackendProxy: true,
    isConfigured: false,
    notes: 'Planned candidate via secure backend proxy for context-aware dialogue and character consistency.',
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
      'Static hosting (GitHub Pages) cannot hold API secrets. Connect a secure backend translation proxy before enabling live translation.',
  };

  async translate(_request: TranslationRequest): Promise<CapabilityResult<TranslationSegment>> {
    return {
      ok: false,
      providerId: this.metadata.id,
      error: {
        code: 'PROVIDER_NOT_CONFIGURED',
        message:
          'No real translation provider is connected yet. Enable Mock Preview explicitly to test the floating UI layout.',
        retryable: false,
      },
    };
  }
}

const MOCK_TRANSLATIONS: Record<string, string> = {
  'こんにちは、今日は新しい動画の解説を始めます。':
    '[MOCK] Hello — today we are starting a walkthrough of the new video.',
  'この機能は、音声をリアルタイムで理解するために設計されています。':
    '[MOCK] This feature is designed to understand audio in real time.',
  'まずは重要なキーワードを一緒に確認しましょう。':
    '[MOCK] First, let us review the key terms together.',
  '※ これは開発テスト用のモック字幕です。':
    '[MOCK] Note: This is a mock subtitle for development testing only.',
};

/**
 * Development & testing mock provider ONLY.
 * Explicitly flags every translation with `isMock: true` and prefixes `[MOCK]`.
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

  async translate(request: TranslationRequest): Promise<CapabilityResult<TranslationSegment>> {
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
        sourceSegmentId: request.segment.id,
        sourceLanguage: request.sourceLanguage,
        targetLanguage: request.targetLanguage,
        sourceText: request.segment.text,
        translatedText: mapped,
        startMs: request.segment.startMs,
        endMs: request.segment.endMs,
        status: request.segment.status,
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
