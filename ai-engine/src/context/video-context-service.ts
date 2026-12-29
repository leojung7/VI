import {
  DEFAULT_SOURCE_LANGUAGE,
  DEFAULT_TARGET_LANGUAGE,
  MAX_RECENT_DIALOGUE_SEGMENTS,
  type AIResult,
  type PlaybackState,
  type SavedVocabularyItem,
  type TranscriptSegment,
  type TranslationSegment,
  type UserNote,
  type VideoContext,
} from '@vi/shared';
import { TranscriptService } from './transcript-service.js';

export type VideoContextListener = (context: VideoContext) => void;

export class VideoContextService {
  private readonly transcriptService: TranscriptService;
  private pageUrl = '';
  private pageTitle: string | undefined;
  private videoId: string | undefined;
  private platformId: string | undefined;
  private currentTimeMs: number | null = null;
  private playbackState: PlaybackState = 'unknown';
  private originalLanguage = DEFAULT_SOURCE_LANGUAGE;
  private targetLanguage = DEFAULT_TARGET_LANGUAGE;
  private savedVocabulary: SavedVocabularyItem[] = [];
  private userNotes: UserNote[] = [];
  private aiResults: AIResult[] = [];
  private updatedAt = Date.now();
  private listeners = new Set<VideoContextListener>();

  constructor(transcriptService: TranscriptService = new TranscriptService()) {
    this.transcriptService = transcriptService;
  }

  updatePageMetadata(meta: {
    pageUrl: string;
    pageTitle?: string;
    videoId?: string;
    platformId?: string;
    currentTimeMs?: number | null;
    playbackState?: PlaybackState;
  }): void {
    const urlChanged = this.pageUrl !== '' && this.pageUrl !== meta.pageUrl;
    if (urlChanged) {
      this.transcriptService.clear();
      this.aiResults = [];
    }
    this.pageUrl = meta.pageUrl;
    if (meta.pageTitle !== undefined) this.pageTitle = meta.pageTitle;
    if (meta.videoId !== undefined) this.videoId = meta.videoId;
    if (meta.platformId !== undefined) this.platformId = meta.platformId;
    if (meta.currentTimeMs !== undefined) this.currentTimeMs = meta.currentTimeMs;
    if (meta.playbackState !== undefined) this.playbackState = meta.playbackState;
    this.emit();
  }

  setLanguages(sourceLanguage: string, targetLanguage: string): void {
    this.originalLanguage = sourceLanguage;
    this.targetLanguage = targetLanguage;
    this.emit();
  }

  addTranscript(segment: TranscriptSegment): void {
    this.transcriptService.upsertTranscript(segment);
    this.emit();
  }

  addTranslation(translation: TranslationSegment): void {
    this.transcriptService.upsertTranslation(translation);
    this.emit();
  }

  saveVocabulary(item: SavedVocabularyItem): void {
    if (this.savedVocabulary.some((v) => v.term === item.term && v.language === item.language)) {
      return;
    }
    this.savedVocabulary.push(item);
    this.emit();
  }

  addNote(note: UserNote): void {
    this.userNotes.push(note);
    this.emit();
  }

  recordAIResult(result: AIResult): void {
    this.aiResults.push(result);
    this.emit();
  }

  getSnapshot(): VideoContext {
    return {
      pageUrl: this.pageUrl,
      pageTitle: this.pageTitle,
      videoId: this.videoId,
      platformId: this.platformId,
      currentTimeMs: this.currentTimeMs,
      playbackState: this.playbackState,
      originalLanguage: this.originalLanguage,
      targetLanguage: this.targetLanguage,
      transcriptSegments: this.transcriptService.getTranscripts(),
      translationSegments: this.transcriptService.getTranslations(),
      recentDialogueContext: this.transcriptService.getRecentDialogue(MAX_RECENT_DIALOGUE_SEGMENTS),
      savedVocabulary: [...this.savedVocabulary],
      userNotes: [...this.userNotes],
      aiResults: [...this.aiResults],
      updatedAt: this.updatedAt,
    };
  }

  subscribe(listener: VideoContextListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  clearSession(): void {
    this.transcriptService.clear();
    this.aiResults = [];
    this.emit();
  }

  private emit(): void {
    this.updatedAt = Date.now();
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}
