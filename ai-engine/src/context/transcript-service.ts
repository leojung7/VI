import type { SegmentId, TranscriptSegment, TranslationSegment } from '@vi/shared';

/**
 * Manages transcript and translation segments with stable IDs.
 * Guarantees finalized segments are never lost or duplicated, and never
 * overwritten by a later partial update.
 */
export class TranscriptService {
  private transcripts = new Map<SegmentId, TranscriptSegment>();
  private translations = new Map<SegmentId, TranslationSegment>();

  upsertTranscript(segment: TranscriptSegment): TranscriptSegment {
    const existing = this.transcripts.get(segment.id);
    if (existing) {
      // Never downgrade or mutate a finalized segment back to partial.
      if (existing.status === 'finalized' && segment.status === 'partial') {
        return existing;
      }
      // Preserve original creation timestamp and avoid duplicating finalized text with identical content.
      const merged: TranscriptSegment = {
        ...existing,
        ...segment,
        createdAt: existing.createdAt,
        updatedAt: Math.max(existing.updatedAt, segment.updatedAt),
      };
      this.transcripts.set(segment.id, merged);
      return merged;
    }
    this.transcripts.set(segment.id, { ...segment });
    return segment;
  }

  upsertTranslation(translation: TranslationSegment): TranslationSegment {
    const existing = this.translations.get(translation.id);
    if (existing) {
      if (existing.status === 'finalized' && translation.status === 'partial') {
        return existing;
      }
      const merged: TranslationSegment = {
        ...existing,
        ...translation,
        createdAt: existing.createdAt,
        updatedAt: Math.max(existing.updatedAt, translation.updatedAt),
      };
      this.translations.set(translation.id, merged);
      return merged;
    }
    this.translations.set(translation.id, { ...translation });
    return translation;
  }

  getTranscripts(): TranscriptSegment[] {
    return Array.from(this.transcripts.values()).sort(
      (a, b) => a.startMs - b.startMs || a.createdAt - b.createdAt,
    );
  }

  getFinalizedTranscripts(): TranscriptSegment[] {
    return this.getTranscripts().filter((s) => s.status === 'finalized');
  }

  getTranslations(): TranslationSegment[] {
    return Array.from(this.translations.values()).sort(
      (a, b) => a.startMs - b.startMs || a.createdAt - b.createdAt,
    );
  }

  getFinalizedTranslations(): TranslationSegment[] {
    return this.getTranslations().filter((s) => s.status === 'finalized');
  }

  getLatestTranslation(): TranslationSegment | null {
    const list = this.getTranslations();
    return list.length > 0 ? list[list.length - 1]! : null;
  }

  getRecentDialogue(limit = 12): TranslationSegment[] {
    const finalized = this.getFinalizedTranslations();
    if (finalized.length <= limit) return finalized;
    return finalized.slice(finalized.length - limit);
  }

  clear(): void {
    this.transcripts.clear();
    this.translations.clear();
  }
}
