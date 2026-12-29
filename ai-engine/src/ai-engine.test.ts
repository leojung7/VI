import { describe, expect, it } from 'vitest';
import {
  MockTranslationProvider,
  TranscriptService,
  TranslationService,
  UnconfiguredTranslationProvider,
  VI_CAPABILITY_REGISTRY,
  VideoContextService,
} from './index.js';

describe('TranscriptService', () => {
  it('prevents finalized segments from being downgraded by partial updates', () => {
    const svc = new TranscriptService();
    svc.upsertTranscript({
      id: 'seg-1',
      startMs: 1000,
      endMs: 3000,
      text: 'こんにちは',
      language: 'ja',
      status: 'finalized',
      createdAt: 100,
      updatedAt: 100,
    });
    const after = svc.upsertTranscript({
      id: 'seg-1',
      startMs: 1000,
      endMs: 2500,
      text: 'こんに',
      language: 'ja',
      status: 'partial',
      createdAt: 200,
      updatedAt: 200,
    });
    expect(after.status).toBe('finalized');
    expect(after.text).toBe('こんにちは');
    expect(svc.getTranscripts()).toHaveLength(1);
  });

  it('orders segments by start timestamp and limits recent dialogue window', () => {
    const svc = new TranscriptService();
    for (const i of [3, 1, 2]) {
      svc.upsertTranslation({
        id: `tr-${i}`,
        sourceSegmentId: `seg-${i}`,
        sourceLanguage: 'ja',
        targetLanguage: 'en',
        sourceText: `ja-${i}`,
        translatedText: `en-${i}`,
        startMs: i * 1000,
        endMs: i * 1000 + 800,
        status: 'finalized',
        providerId: 'mock',
        isMock: true,
        createdAt: i,
        updatedAt: i,
      });
    }
    expect(svc.getTranslations().map((t) => t.id)).toEqual(['tr-1', 'tr-2', 'tr-3']);
    expect(svc.getRecentDialogue(2).map((t) => t.id)).toEqual(['tr-2', 'tr-3']);
  });
});

describe('TranslationService providers', () => {
  const sampleSegment = {
    id: 'seg-1',
    startMs: 0,
    endMs: 3000,
    text: 'こんにちは、今日は新しい動画の解説を始めます。',
    language: 'ja',
    status: 'finalized' as const,
    createdAt: 1,
    updatedAt: 1,
  };

  it('returns honest PROVIDER_NOT_CONFIGURED error by default', async () => {
    const service = new TranslationService(new UnconfiguredTranslationProvider());
    const result = await service.translateSegment({
      segment: sampleSegment,
      sourceLanguage: 'ja',
      targetLanguage: 'en',
      recentDialogue: [],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('PROVIDER_NOT_CONFIGURED');
    }
  });

  it('explicitly flags mock translations with isMock=true and [MOCK] prefix', async () => {
    const service = new TranslationService(new MockTranslationProvider());
    const result = await service.translateSegment({
      segment: sampleSegment,
      sourceLanguage: 'ja',
      targetLanguage: 'en',
      recentDialogue: [],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.isMock).toBe(true);
      expect(result.data.isMock).toBe(true);
      expect(result.data.translatedText.startsWith('[MOCK]')).toBe(true);
    }
  });
});

describe('VideoContextService & CapabilityRegistry', () => {
  it('resets transcript segments on page URL change while keeping notes', () => {
    const ctx = new VideoContextService();
    ctx.updatePageMetadata({ pageUrl: 'https://www.youtube.com/watch?v=first11' });
    ctx.addTranscript({
      id: 'seg-1',
      startMs: 0,
      endMs: 1000,
      text: 'test',
      language: 'ja',
      status: 'finalized',
      createdAt: 1,
      updatedAt: 1,
    });
    ctx.addNote({
      id: 'note-1',
      content: 'Important takeaway',
      tags: ['review'],
      createdAt: 1,
      updatedAt: 1,
    });
    ctx.updatePageMetadata({ pageUrl: 'https://www.youtube.com/watch?v=second2' });
    const snap = ctx.getSnapshot();
    expect(snap.transcriptSegments).toHaveLength(0);
    expect(snap.userNotes).toHaveLength(1);
  });

  it('registers all core planned/foundation capabilities honestly', () => {
    expect(VI_CAPABILITY_REGISTRY.length).toBeGreaterThanOrEqual(7);
    const liveTranslation = VI_CAPABILITY_REGISTRY.find((c) => c.id === 'live-translation');
    expect(liveTranslation?.availability).toBe('mock_only');
    expect(liveTranslation?.requiresBackend).toBe(true);
  });
});
