import { describe, expect, it, vi } from 'vitest';
import {
  DeepLTranslationProvider,
  MockSpeechRecognitionProvider,
  MockTranslationProvider,
  MultilingualTranslationPipeline,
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
      text: '안녕하세요',
      language: 'ko-KR',
      status: 'finalized',
      createdAt: 100,
      updatedAt: 100,
    });
    const after = svc.upsertTranscript({
      id: 'seg-1',
      startMs: 1000,
      endMs: 2500,
      text: '안녕',
      language: 'ko-KR',
      status: 'partial',
      createdAt: 200,
      updatedAt: 200,
    });
    expect(after.status).toBe('finalized');
    expect(after.text).toBe('안녕하세요');
    expect(svc.getTranscripts()).toHaveLength(1);
  });

  it('orders segments by start timestamp and limits recent dialogue window', () => {
    const svc = new TranscriptService();
    for (const i of [3, 1, 2]) {
      svc.upsertTranslation({
        id: `tr-${i}`,
        sourceSegmentId: `seg-${i}`,
        sourceLanguage: 'ja-JP',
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

describe('TranslationService & production mock guards', () => {
  const sampleKoSegment = {
    id: 'seg-ko-1',
    startMs: 0,
    endMs: 3000,
    text: '안녕하세요, 오늘은 새로운 영상 내용을 함께 살펴보겠습니다.',
    language: 'ko-KR',
    status: 'finalized' as const,
    createdAt: 1,
    updatedAt: 1,
  };

  it('returns honest PROVIDER_NOT_CONFIGURED error by default', async () => {
    const service = new TranslationService(new UnconfiguredTranslationProvider());
    const result = await service.translateSegment({
      segment: sampleKoSegment,
      sourceLanguage: 'ko-KR',
      targetLanguage: 'en',
      recentDialogue: [],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('PROVIDER_NOT_CONFIGURED');
    }
  });

  it('blocks MockTranslationProvider and MockSpeechRecognitionProvider in production mode', async () => {
    const tr = new MockTranslationProvider({ isProduction: true });
    const trRes = await tr.translate({
      segment: sampleKoSegment,
      sourceLanguage: 'ko-KR',
      targetLanguage: 'en',
      recentDialogue: [],
      glossary: [],
      characterNames: {},
      preferNaturalSubtitles: true,
    });
    expect(trRes.ok).toBe(false);

    const asr = new MockSpeechRecognitionProvider({ isProduction: true });
    let gotErr = false;
    await asr.start(
      { sourceLanguage: 'ko-KR', enableInterimResults: true, isLocalEngine: false },
      {
        onSegment: () => {},
        onError: () => {
          gotErr = true;
        },
      },
    );
    expect(gotErr).toBe(true);
  });

  it('explicitly flags mock translations with isMock=true and [MOCK] prefix in dev', async () => {
    const service = new TranslationService(new MockTranslationProvider({ isProduction: false }));
    const result = await service.translateSegment({
      segment: sampleKoSegment,
      sourceLanguage: 'ko-KR',
      targetLanguage: 'en',
      recentDialogue: [],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.isMock).toBe(true);
      expect(result.data.translatedText.startsWith('[MOCK]')).toBe(true);
    }
  });
});

describe('DeepLTranslationProvider', () => {
  it('translates Korean and Japanese via DeepL v2 payload and selects free endpoint for :fx keys', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as { source_lang?: string; target_lang?: string; context?: string };
      const text = body.source_lang === 'KO' ? 'Hello everyone.' : 'Good morning.';
      return new Response(
        JSON.stringify({
          translations: [{ detected_source_language: body.source_lang, text }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const provider = new DeepLTranslationProvider({
      apiKey: '00000000-0000-0000-0000-000000000000:fx',
      fetchFn: fetchMock,
    });
    expect(provider.metadata.isConfigured).toBe(true);

    const koRes = await provider.translate({
      segment: {
        id: 'ko-1',
        startMs: 500,
        endMs: 2500,
        text: '여러분 안녕하세요.',
        language: 'ko-KR',
        status: 'finalized',
        createdAt: 1,
        updatedAt: 1,
      },
      sourceLanguage: 'ko-KR',
      targetLanguage: 'en',
      recentDialogue: [],
      glossary: [],
      characterNames: {},
      preferNaturalSubtitles: true,
    });

    expect(koRes.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl] = fetchMock.mock.calls[0]!;
    expect(String(calledUrl)).toBe('https://api-free.deepl.com/v2/translate');
    if (koRes.ok) {
      expect(koRes.data.translatedText).toBe('Hello everyone.');
      expect(koRes.data.sourceLanguage).toBe('ko-KR');
      expect(koRes.data.isMock).toBe(false);
    }

    const jaRes = await provider.translate({
      segment: {
        id: 'ja-1',
        startMs: 3000,
        endMs: 5000,
        text: 'おはようございます。',
        language: 'ja-JP',
        status: 'finalized',
        createdAt: 2,
        updatedAt: 2,
      },
      sourceLanguage: 'ja-JP',
      targetLanguage: 'en',
      recentDialogue: [],
      glossary: [],
      characterNames: {},
      preferNaturalSubtitles: true,
    });
    expect(jaRes.ok).toBe(true);
    if (jaRes.ok) {
      expect(jaRes.data.translatedText).toBe('Good morning.');
      expect(jaRes.data.sourceLanguage).toBe('ja-JP');
    }
  });

  it('handles DeepL 429 rate limiting and 401 auth failure cleanly', async () => {
    const rateLimitedProvider = new DeepLTranslationProvider({
      apiKey: 'fake-key:fx',
      fetchFn: vi.fn<typeof fetch>().mockResolvedValue(new Response('', { status: 429 })),
    });
    const res429 = await rateLimitedProvider.translate({
      segment: {
        id: 's1',
        startMs: 0,
        endMs: 1000,
        text: '테스트',
        language: 'ko-KR',
        status: 'finalized',
        createdAt: 1,
        updatedAt: 1,
      },
      sourceLanguage: 'ko-KR',
      targetLanguage: 'en',
      recentDialogue: [],
      glossary: [],
      characterNames: {},
      preferNaturalSubtitles: true,
    });
    expect(res429.ok).toBe(false);
    if (!res429.ok) {
      expect(res429.error.code).toBe('RATE_LIMITED');
      expect(res429.error.retryable).toBe(true);
    }

    const unauthProvider = new DeepLTranslationProvider({
      apiKey: 'bad-key:fx',
      fetchFn: vi.fn<typeof fetch>().mockResolvedValue(new Response('', { status: 403 })),
    });
    const res403 = await unauthProvider.translate({
      segment: {
        id: 's2',
        startMs: 0,
        endMs: 1000,
        text: 'テスト',
        language: 'ja-JP',
        status: 'finalized',
        createdAt: 1,
        updatedAt: 1,
      },
      sourceLanguage: 'ja-JP',
      targetLanguage: 'en',
      recentDialogue: [],
      glossary: [],
      characterNames: {},
      preferNaturalSubtitles: true,
    });
    expect(res403.ok).toBe(false);
    if (!res403.ok) {
      expect(res403.error.code).toBe('PROVIDER_NOT_CONFIGURED');
      expect(res403.error.retryable).toBe(false);
    }
  });
});

describe('MultilingualTranslationPipeline', () => {
  it('never translates interim segments, translates final once, prevents duplicates, and locks utterance language in auto mode', async () => {
    const translateSpy = vi.fn().mockImplementation(async (req) => ({
      ok: true as const,
      providerId: 'spy-translator',
      isMock: false,
      latencyMs: 5,
      data: {
        id: `tr-${req.segment.id}`,
        sourceSegmentId: req.segment.id,
        sourceLanguage: req.sourceLanguage,
        targetLanguage: 'en',
        sourceText: req.segment.text,
        translatedText: `EN:${req.segment.text}`,
        startMs: req.segment.startMs,
        endMs: req.segment.endMs,
        status: 'finalized' as const,
        providerId: 'spy-translator',
        isMock: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    }));

    const pipeline = new MultilingualTranslationPipeline({
      translationService: new TranslationService({
        metadata: {
          id: 'spy-translator',
          displayName: 'Spy Translator',
          isMock: false,
          requiresBackendProxy: true,
          isConfigured: true,
        },
        translate: translateSpy,
      }),
      sourceLanguage: 'auto',
    });

    // Interim 1 starts in Korean -> locks utterance seg-1 to ko-KR
    const i1 = pipeline.handleInterim({
      id: 'seg-1',
      startMs: 1000,
      endMs: 2000,
      text: '안녕',
      language: 'ko-KR',
      status: 'partial',
      createdAt: 1,
      updatedAt: 1,
    });
    expect(i1?.sourceLanguage).toBe('ko-KR');

    // Interim 2 tries to flip to ja-JP mid-sentence -> stays locked to ko-KR!
    const i2 = pipeline.handleInterim({
      id: 'seg-1',
      startMs: 1000,
      endMs: 2400,
      text: '안녕하세요',
      language: 'ja-JP',
      status: 'partial',
      createdAt: 1,
      updatedAt: 2,
    });
    expect(i2?.sourceLanguage).toBe('ko-KR');
    expect(translateSpy).not.toHaveBeenCalled();

    // Final translates exactly once and preserves ko-KR + timestamps
    const f1 = await pipeline.handleFinal({
      id: 'seg-1',
      startMs: 1000,
      endMs: 2800,
      text: '안녕하세요.',
      language: 'ja-JP',
      status: 'finalized',
      createdAt: 1,
      updatedAt: 3,
    });
    expect(f1?.sourceLanguage).toBe('ko-KR');
    expect(f1?.startTime).toBe(1000);
    expect(f1?.endTime).toBe(2800);
    expect(translateSpy).toHaveBeenCalledTimes(1);

    // Duplicate final is ignored
    const dup = await pipeline.handleFinal({
      id: 'seg-1',
      startMs: 1000,
      endMs: 2800,
      text: '안녕하세요.',
      language: 'ko-KR',
      status: 'finalized',
      createdAt: 1,
      updatedAt: 4,
    });
    expect(dup).toBeNull();
    expect(translateSpy).toHaveBeenCalledTimes(1);

    // Next utterance can switch cleanly to Japanese
    const nextFinal = await pipeline.handleFinal({
      id: 'seg-2',
      startMs: 3000,
      endMs: 5000,
      text: 'こんにちは。',
      language: 'ja-JP',
      status: 'finalized',
      createdAt: 5,
      updatedAt: 5,
    });
    expect(nextFinal?.sourceLanguage).toBe('ja-JP');
    expect(translateSpy).toHaveBeenCalledTimes(2);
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
      language: 'ko-KR',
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

  it('reports honest credentials-required status for live translation until configured', () => {
    expect(VI_CAPABILITY_REGISTRY.length).toBeGreaterThanOrEqual(7);
    const liveTranslation = VI_CAPABILITY_REGISTRY.find((c) => c.id === 'live-translation');
    expect(liveTranslation?.availability).toBe('unavailable');
    expect(liveTranslation?.requiresBackend).toBe(true);
  });
});
