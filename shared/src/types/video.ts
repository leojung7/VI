import type { SourceLanguageCode, TargetLanguageCode } from './languages.js';

export type SegmentId = string;

export type PlaybackState = 'unknown' | 'playing' | 'paused' | 'ended' | 'buffering';

export type SegmentStatus = 'partial' | 'finalized';

export type TranslationPipelineStatus =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'transcribing'
  | 'translating'
  | 'active'
  | 'paused'
  | 'reconnecting'
  | 'error'
  | 'stopped';

export interface TranscriptSegment {
  id: SegmentId;
  /** Optional alias matching unified VideoContext schema. */
  segmentId?: SegmentId;
  videoId?: string;
  sessionId?: string;
  /** Start timestamp in milliseconds relative to video playback or capture session. */
  startMs: number;
  /** End timestamp in milliseconds relative to video playback or capture session. */
  endMs: number;
  text: string;
  language: string;
  sourceLanguage?: SourceLanguageCode | string;
  targetLanguage?: TargetLanguageCode;
  status: SegmentStatus;
  isFinal?: boolean;
  speaker?: string;
  speakerId?: string;
  confidence?: number;
  /** True when produced by a development mock provider instead of real speech recognition. */
  isMock?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface TranslationSegment {
  id: SegmentId;
  segmentId?: SegmentId;
  sourceSegmentId: SegmentId;
  videoId?: string;
  sessionId?: string;
  sourceLanguage: string;
  targetLanguage: string;
  sourceText: string;
  originalText?: string;
  translatedText: string;
  startMs: number;
  endMs: number;
  startTime?: number;
  endTime?: number;
  status: SegmentStatus;
  isFinal?: boolean;
  speakerId?: string;
  confidence?: number;
  providerId: string;
  /** True when produced by a development mock provider instead of real translation. */
  isMock?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface SavedVocabularyItem {
  id: string;
  term: string;
  reading?: string;
  meaning: string;
  contextSentence?: string;
  timestampMs?: number;
  language: string;
  createdAt: number;
}

export interface UserNote {
  id: string;
  content: string;
  timestampMs?: number;
  linkedSegmentId?: SegmentId;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export type AIResultKind =
  | 'question_answer'
  | 'vocabulary_explanation'
  | 'grammar_explanation'
  | 'summary'
  | 'chapters'
  | 'notes'
  | 'search';

export interface AIResult<TPayload = unknown> {
  id: string;
  kind: AIResultKind;
  providerId: string;
  isMock: boolean;
  payload: TPayload;
  createdAt: number;
  sourceSegmentIds: SegmentId[];
}

export interface VideoContext {
  pageUrl: string;
  pageTitle?: string;
  videoId?: string;
  sessionId?: string;
  platformId?: string;
  currentTimeMs: number | null;
  playbackState: PlaybackState;
  originalLanguage: string;
  targetLanguage: string;
  transcriptSegments: TranscriptSegment[];
  translationSegments: TranslationSegment[];
  recentDialogueContext: TranslationSegment[];
  savedVocabulary: SavedVocabularyItem[];
  userNotes: UserNote[];
  aiResults: AIResult[];
  updatedAt: number;
}
