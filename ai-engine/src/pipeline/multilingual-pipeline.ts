import {
  normalizeSourceLanguage,
  type SourceLanguageCode,
  type TranscriptSegment,
  type TranslationPipelineStatus,
  type TranslationSegment,
} from '@vi/shared';
import { TranscriptService } from '../context/transcript-service.js';
import { VideoContextService } from '../context/video-context-service.js';
import { TranslationService } from '../providers/translation.js';
import type { CapabilityError } from '../types/capabilities.js';

export interface PipelineCallbacks {
  onStatus?: (status: TranslationPipelineStatus, detail?: string) => void;
  onInterim?: (segment: TranscriptSegment) => void;
  onFinalTranscript?: (segment: TranscriptSegment) => void;
  onFinalTranslation?: (translation: TranslationSegment) => void;
  onError?: (error: CapabilityError) => void;
}

/**
 * Unified multilingual translation pipeline (Korean / Japanese -> English).
 *
 * Key invariants:
 * - Interim segments are emitted immediately as provisional source-language text
 *   and are NOT sent to the translation API (avoids wasteful repeated calls & flicker).
 * - Only finalized segments trigger translation with recent finalized dialogue context.
 * - Mid-sentence language switching is blocked when sourceLanguage is 'auto': once an
 *   utterance begins with a concrete language, that utterance keeps it until finalized.
 */
export class MultilingualTranslationPipeline {
  private readonly transcriptService: TranscriptService;
  private readonly contextService: VideoContextService;
  private readonly translationService: TranslationService;
  private readonly callbacks: PipelineCallbacks;
  private sourceLanguage: SourceLanguageCode;
  private lockedUtteranceLanguage: string | null = null;
  private activeSegmentId: string | null = null;
  private seenFinalIds = new Set<string>();
  private paused = false;

  constructor(params: {
    transcriptService?: TranscriptService;
    contextService?: VideoContextService;
    translationService: TranslationService;
    sourceLanguage: SourceLanguageCode;
    callbacks?: PipelineCallbacks;
  }) {
    this.transcriptService = params.transcriptService ?? new TranscriptService();
    this.contextService = params.contextService ?? new VideoContextService(this.transcriptService);
    this.translationService = params.translationService;
    this.sourceLanguage = params.sourceLanguage;
    this.callbacks = params.callbacks ?? {};
  }

  getSourceLanguage(): SourceLanguageCode {
    return this.sourceLanguage;
  }

  setSourceLanguage(next: SourceLanguageCode): void {
    this.sourceLanguage = next;
    // Do NOT mutate lockedUtteranceLanguage mid-sentence; it clears on finalization.
    this.contextService.setLanguages(next, 'en');
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.callbacks.onStatus?.(paused ? 'paused' : 'listening');
  }

  /**
   * Handles a provisional (interim) transcript segment.
   * Updates VideoContext but NEVER calls the translation provider.
   */
  handleInterim(rawSegment: TranscriptSegment): TranscriptSegment | null {
    if (this.paused) return null;
    if (this.seenFinalIds.has(rawSegment.id)) return null;

    const effectiveLang = this.resolveUtteranceLanguage(rawSegment.id, rawSegment.language, false);
    const segment: TranscriptSegment = {
      ...rawSegment,
      segmentId: rawSegment.id,
      language: effectiveLang,
      sourceLanguage: effectiveLang,
      targetLanguage: 'en',
      status: 'partial',
      isFinal: false,
    };

    this.transcriptService.upsertTranscript(segment);
    this.callbacks.onStatus?.('transcribing');
    this.callbacks.onInterim?.(segment);
    return segment;
  }

  /**
   * Handles a finalized transcript segment: deduplicates, records in VideoContext,
   * translates once using recent finalized dialogue context, and emits result.
   */
  async handleFinal(rawSegment: TranscriptSegment): Promise<TranslationSegment | null> {
    if (this.paused) return null;
    if (this.seenFinalIds.has(rawSegment.id)) {
      return null;
    }

    const effectiveLang = this.resolveUtteranceLanguage(rawSegment.id, rawSegment.language, true);
    const segment: TranscriptSegment = {
      ...rawSegment,
      segmentId: rawSegment.id,
      language: effectiveLang,
      sourceLanguage: effectiveLang,
      targetLanguage: 'en',
      status: 'finalized',
      isFinal: true,
    };

    this.seenFinalIds.add(segment.id);
    this.contextService.addTranscript(segment);
    this.callbacks.onFinalTranscript?.(segment);
    this.callbacks.onStatus?.('translating');

    const recentDialogue = this.transcriptService.getRecentDialogue(6);
    const result = await this.translationService.translateSegment({
      segment,
      sourceLanguage: effectiveLang,
      targetLanguage: 'en',
      recentDialogue,
      preferNaturalSubtitles: true,
    });

    if (!result.ok) {
      this.callbacks.onError?.(result.error);
      this.callbacks.onStatus?.('error', result.error.message);
      return null;
    }

    const translation: TranslationSegment = {
      ...result.data,
      segmentId: result.data.id,
      sourceSegmentId: segment.id,
      originalText: segment.text,
      startTime: segment.startMs,
      endTime: segment.endMs,
      isFinal: true,
    };

    this.contextService.addTranslation(translation);
    this.callbacks.onFinalTranslation?.(translation);
    this.callbacks.onStatus?.('active');
    return translation;
  }

  reset(): void {
    this.lockedUtteranceLanguage = null;
    this.activeSegmentId = null;
    this.seenFinalIds.clear();
    this.paused = false;
    this.transcriptService.clear();
  }

  private resolveUtteranceLanguage(
    segmentId: string,
    providerLanguage: string | undefined,
    isFinal: boolean,
  ): string {
    // Manual selection always overrides auto-detection.
    if (this.sourceLanguage !== 'auto') {
      if (isFinal) {
        this.lockedUtteranceLanguage = null;
        this.activeSegmentId = null;
      }
      return this.sourceLanguage;
    }

    const normalized = providerLanguage ? normalizeSourceLanguage(providerLanguage) : 'auto';
    if (this.activeSegmentId === segmentId && this.lockedUtteranceLanguage) {
      const locked = this.lockedUtteranceLanguage;
      if (isFinal) {
        this.lockedUtteranceLanguage = null;
        this.activeSegmentId = null;
      }
      return locked;
    }

    const chosen = normalized !== 'auto' ? normalized : 'ko-KR';
    if (isFinal) {
      this.lockedUtteranceLanguage = null;
      this.activeSegmentId = null;
    } else {
      this.activeSegmentId = segmentId;
      this.lockedUtteranceLanguage = chosen;
    }
    return chosen;
  }
}
