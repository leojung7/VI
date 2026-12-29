import type {
  SegmentId,
  TranscriptSegment,
  TranslationSegment,
  VideoContext,
} from '@vi/shared';

export type CapabilityStatus = 'idle' | 'processing' | 'ready' | 'unavailable' | 'error';

export type CapabilityAvailability = 'foundation_ready' | 'mock_only' | 'planned' | 'unavailable';

export interface CapabilityError {
  code:
    | 'PROVIDER_NOT_CONFIGURED'
    | 'NETWORK_ERROR'
    | 'RATE_LIMITED'
    | 'INVALID_INPUT'
    | 'INSUFFICIENT_CONTEXT'
    | 'CANCELLED'
    | 'UNKNOWN';
  message: string;
  retryable: boolean;
}

export type CapabilityResult<TOutput> =
  | {
      ok: true;
      data: TOutput;
      providerId: string;
      isMock: boolean;
      latencyMs: number;
    }
  | {
      ok: false;
      error: CapabilityError;
      providerId: string;
    };

export interface CapabilityDescriptor {
  id: string;
  name: string;
  description: string;
  availability: CapabilityAvailability;
  requiresBackend: boolean;
  providerDependencies: string[];
}

export interface AICapability<TInput, TOutput> {
  readonly descriptor: CapabilityDescriptor;
  readonly status: CapabilityStatus;
  execute(input: TInput, context: VideoContext): Promise<CapabilityResult<TOutput>>;
}

// --- Reserved future capability interfaces ---

export interface VideoQuestionAnsweringInput {
  question: string;
  focusTimestampMs?: number;
  maxSources?: number;
}

export interface VideoQuestionAnsweringOutput {
  answer: string;
  citations: Array<{ segmentId: SegmentId; timestampMs: number; excerpt: string }>;
}

export type VideoQuestionAnswering = AICapability<
  VideoQuestionAnsweringInput,
  VideoQuestionAnsweringOutput
>;

export interface VocabularyExplanationInput {
  term: string;
  contextSentence?: string;
  sourceLanguage: string;
  targetLanguage: string;
}

export interface VocabularyExplanationOutput {
  term: string;
  reading?: string;
  partOfSpeech?: string;
  meaning: string;
  nuance: string;
  exampleSentence?: string;
}

export type VocabularyExplanation = AICapability<
  VocabularyExplanationInput,
  VocabularyExplanationOutput
>;

export interface GrammarExplanationInput {
  sentence: string;
  sourceLanguage: string;
  targetLanguage: string;
}

export interface GrammarExplanationOutput {
  pattern: string;
  explanation: string;
  breakdown: Array<{ token: string; role: string; gloss: string }>;
}

export type GrammarExplanation = AICapability<
  GrammarExplanationInput,
  GrammarExplanationOutput
>;

export interface VideoSummarizationInput {
  depth: 'brief' | 'detailed' | 'bullet_points';
  rangeStartMs?: number;
  rangeEndMs?: number;
}

export interface VideoSummarizationOutput {
  summary: string;
  keyPoints: string[];
  coveredSegmentIds: SegmentId[];
}

export type VideoSummarization = AICapability<
  VideoSummarizationInput,
  VideoSummarizationOutput
>;

export interface ChapterDetectionInput {
  minChapterDurationMs?: number;
}

export interface ChapterDetectionOutput {
  chapters: Array<{
    title: string;
    startMs: number;
    endMs: number;
    summary?: string;
  }>;
}

export type ChapterDetection = AICapability<
  ChapterDetectionInput,
  ChapterDetectionOutput
>;

export interface NoteGenerationInput {
  style: 'study_guide' | 'outline' | 'flashcards';
  includeVocabulary: boolean;
}

export interface NoteGenerationOutput {
  markdown: string;
  sourceSegmentIds: SegmentId[];
}

export type NoteGeneration = AICapability<
  NoteGenerationInput,
  NoteGenerationOutput
>;

export interface VideoSearchInput {
  query: string;
  searchIn: 'transcript' | 'translation' | 'both';
  limit?: number;
}

export interface VideoSearchOutput {
  matches: Array<{
    segment: TranscriptSegment | TranslationSegment;
    score: number;
    matchedText: string;
  }>;
}

export type VideoSearch = AICapability<VideoSearchInput, VideoSearchOutput>;
