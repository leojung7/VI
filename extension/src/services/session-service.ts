import {
  MockSpeechRecognitionProvider,
  MockTranslationProvider,
  TranscriptService,
  TranslationService,
  UnconfiguredSpeechRecognitionProvider,
  UnconfiguredTranslationProvider,
  VideoContextService,
  type SpeechRecognitionProvider,
} from '@vi/ai-engine';
import type { TranscriptSegment, TranslationSegment, UserNote, VideoContext } from '@vi/shared';

export interface SessionCallbacks {
  onTranscriptUpdate: (transcripts: TranscriptSegment[], translations: TranslationSegment[]) => void;
  onError: (message: string) => void;
}

/**
 * Coordinates VI's shared AI services for the active video session.
 * Uses Unconfigured providers by default — NEVER fabricates real AI output.
 * Mock providers activate ONLY when the user explicitly enables Mock Preview.
 */
export class SessionService {
  readonly transcriptService = new TranscriptService();
  readonly contextService = new VideoContextService(this.transcriptService);
  readonly translationService = new TranslationService(new UnconfiguredTranslationProvider());
  private speechProvider: SpeechRecognitionProvider = new UnconfiguredSpeechRecognitionProvider();
  private mockEnabled = false;
  private callbacks: SessionCallbacks;

  constructor(callbacks: SessionCallbacks) {
    this.callbacks = callbacks;
  }

  isMockMode(): boolean {
    return this.mockEnabled;
  }

  async setMockMode(enabled: boolean): Promise<void> {
    if (this.mockEnabled === enabled) return;
    await this.stopProcessing();
    this.mockEnabled = enabled;

    if (enabled) {
      this.speechProvider = new MockSpeechRecognitionProvider();
      this.translationService.setProvider(new MockTranslationProvider());
    } else {
      this.speechProvider = new UnconfiguredSpeechRecognitionProvider();
      this.translationService.setProvider(new UnconfiguredTranslationProvider());
    }
  }

  async startProcessing(sourceLanguage = 'ko-KR', targetLanguage = 'en'): Promise<void> {
    this.contextService.setLanguages(sourceLanguage, targetLanguage);

    if (!this.mockEnabled) {
      // Honest unavailable behavior until a real ASR/translation engine is configured
      return;
    }

    await this.speechProvider.start(
      { sourceLanguage, enableInterimResults: true, isLocalEngine: false },
      {
        onSegment: (segment) => {
          this.contextService.addTranscript(segment);
          void this.handleTranslation(segment, sourceLanguage, targetLanguage);
        },
        onError: (err) => {
          this.callbacks.onError(err.message);
        },
      },
    );
  }

  async pauseProcessing(): Promise<void> {
    await this.speechProvider.pause();
  }

  async resumeProcessing(): Promise<void> {
    await this.speechProvider.resume();
  }

  async stopProcessing(): Promise<void> {
    await this.speechProvider.stop();
  }

  addNote(note: Omit<UserNote, 'id' | 'createdAt' | 'updatedAt'>): UserNote {
    const now = Date.now();
    const fullNote: UserNote = {
      ...note,
      id: `note-${now}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: now,
      updatedAt: now,
    };
    this.contextService.addNote(fullNote);
    return fullNote;
  }

  getContext(): VideoContext {
    return this.contextService.getSnapshot();
  }

  clear(): void {
    this.transcriptService.clear();
    this.callbacks.onTranscriptUpdate([], []);
  }

  private async handleTranslation(
    segment: TranscriptSegment,
    sourceLanguage: string,
    targetLanguage: string,
  ): Promise<void> {
    const result = await this.translationService.translateSegment({
      segment,
      sourceLanguage,
      targetLanguage,
      recentDialogue: this.transcriptService.getRecentDialogue(),
    });

    if (result.ok) {
      this.contextService.addTranslation(result.data);
    } else {
      this.callbacks.onError(result.error.message);
    }

    this.callbacks.onTranscriptUpdate(
      this.transcriptService.getTranscripts(),
      this.transcriptService.getTranslations(),
    );
  }
}
