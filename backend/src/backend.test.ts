import { describe, expect, it, vi } from 'vitest';
import WebSocket from 'ws';
import {
  DeepLTranslationProvider,
  type StreamingAsrHandlers,
  type StreamingAsrProvider,
  type StreamingAsrStartOptions,
} from '@vi/ai-engine';
import {
  STREAM_PROTOCOL_VERSION,
  type BackendHealthResponse,
  type ServerStreamMessage,
} from '@vi/shared';
import { loadBackendConfig } from './config.js';
import { createViServer } from './server.js';

function createFakeAsrProvider() {
  let handlers: StreamingAsrHandlers | null = null;
  let lastOptions: StreamingAsrStartOptions | null = null;
  const writes: Buffer[] = [];
  let stopped = false;

  const provider: StreamingAsrProvider = {
    id: 'test-asr-double',
    displayName: 'Test ASR Double',
    isMock: false,
    isConfigured: true,
    autoDetectSupported: true,
    supportedLanguages: ['ko-KR', 'ja-JP'],
    startStream(options, h) {
      lastOptions = options;
      handlers = h;
      stopped = false;
      return {
        writeAudio(buf) {
          writes.push(buf);
          return true;
        },
        pause() {},
        resume() {},
        async stop() {
          stopped = true;
        },
        isActive() {
          return !stopped;
        },
      };
    },
  };

  return {
    provider,
    getHandlers: () => handlers,
    getOptions: () => lastOptions,
    writes,
    isStopped: () => stopped,
  };
}

function waitForMessage(ws: WebSocket): Promise<ServerStreamMessage> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for WS message')), 4000);
    ws.once('message', (data) => {
      clearTimeout(timer);
      resolve(JSON.parse(data.toString()) as ServerStreamMessage);
    });
  });
}

describe('VI backend WebSocket server', () => {
  it('exposes /health with honest unconfigured status and never leaks secrets', async () => {
    const config = loadBackendConfig({
      PORT: '0',
      HOST: '127.0.0.1',
      VI_SESSION_TOKEN: 'super-secret-token',
      DEEPL_API_KEY: '',
      GOOGLE_APPLICATION_CREDENTIALS: '',
    });
    const server = createViServer(config);
    const info = await server.listen();
    try {
      const res = await fetch(info.healthUrl);
      const bodyText = await res.text();
      expect(res.status).toBe(200);
      expect(bodyText).not.toContain('super-secret-token');
      const json = JSON.parse(bodyText) as BackendHealthResponse;
      expect(json.asrConfigured).toBe(false);
      expect(json.translationConfigured).toBe(false);
      expect(json.authRequired).toBe(true);
      expect(json.supportedSourceLanguages).toEqual(['auto', 'ko-KR', 'ja-JP']);
    } finally {
      await server.close();
    }
  });

  it('rejects unauthorized session:start and invalid payloads', async () => {
    const fakeAsr = createFakeAsrProvider();
    const translation = new DeepLTranslationProvider({
      apiKey: 'fake:fx',
      fetchFn: vi.fn<typeof fetch>(),
    });
    const config = loadBackendConfig({
      PORT: '0',
      HOST: '127.0.0.1',
      VI_SESSION_TOKEN: 'expected-token',
    });
    const server = createViServer(config, {
      asrProvider: fakeAsr.provider,
      translationProvider: translation,
    });
    const info = await server.listen();
    const ws = new WebSocket(info.wsUrl);
    await new Promise((resolve) => ws.once('open', resolve));

    try {
      // Invalid JSON
      const badJsonP = waitForMessage(ws);
      ws.send('{not-json');
      const badJson = await badJsonP;
      expect(badJson.type).toBe('error');
      if (badJson.type === 'error') expect(badJson.code).toBe('INVALID_MESSAGE');

      // Missing/wrong auth token
      const unauthP = waitForMessage(ws);
      ws.send(
        JSON.stringify({
          type: 'session:start',
          protocolVersion: STREAM_PROTOCOL_VERSION,
          sessionId: 's1',
          sourceLanguage: 'ko-KR',
          targetLanguage: 'en',
          sampleRateHz: 16000,
          channels: 1,
          encoding: 'LINEAR16',
          authToken: 'wrong-token',
        }),
      );
      const unauth = await unauthP;
      expect(unauth.type).toBe('error');
      if (unauth.type === 'error') expect(unauth.code).toBe('UNAUTHORIZED');
    } finally {
      ws.close();
      await server.close();
    }
  });

  it('streams Korean and Japanese audio -> interim transcript -> finalized translation and cleans up on stop', async () => {
    const fakeAsr = createFakeAsrProvider();
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as { source_lang?: string; text: string[] };
      const out = body.source_lang === 'KO' ? 'Hello, welcome back.' : 'Thank you for watching.';
      return new Response(
        JSON.stringify({
          translations: [{ detected_source_language: body.source_lang, text: out }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const translation = new DeepLTranslationProvider({
      apiKey: 'fake:fx',
      fetchFn: fetchMock,
    });

    const config = loadBackendConfig({
      PORT: '0',
      HOST: '127.0.0.1',
      VI_SESSION_TOKEN: 'ok-token',
      RATE_LIMIT_CHUNKS_PER_SEC: '2',
    });

    const server = createViServer(config, {
      asrProvider: fakeAsr.provider,
      translationProvider: translation,
    });
    const info = await server.listen();
    const ws = new WebSocket(info.wsUrl);
    const messages: ServerStreamMessage[] = [];
    ws.on('message', (d) => messages.push(JSON.parse(d.toString()) as ServerStreamMessage));
    await new Promise((resolve) => ws.once('open', resolve));

    try {
      ws.send(
        JSON.stringify({
          type: 'session:start',
          protocolVersion: STREAM_PROTOCOL_VERSION,
          sessionId: 'sess-ko',
          videoId: 'vid-123',
          sourceLanguage: 'ko-KR',
          targetLanguage: 'en',
          sampleRateHz: 16000,
          channels: 1,
          encoding: 'LINEAR16',
          authToken: 'ok-token',
        }),
      );
      await new Promise((r) => setTimeout(r, 80));
      expect(messages.some((m) => m.type === 'session:ready')).toBe(true);

      // Rate limit check (limit=2/sec -> 3rd chunk returns RATE_LIMITED)
      const pcmBase64 = Buffer.alloc(640, 1).toString('base64');
      for (let i = 0; i < 3; i++) {
        ws.send(
          JSON.stringify({
            type: 'audio:chunk',
            sessionId: 'sess-ko',
            sequence: i,
            data: pcmBase64,
            durationMs: 20,
          }),
        );
      }
      await new Promise((r) => setTimeout(r, 60));
      expect(fakeAsr.writes.length).toBe(2);
      expect(messages.some((m) => m.type === 'error' && m.code === 'RATE_LIMITED')).toBe(true);

      // Interim segment must NOT trigger DeepL
      fakeAsr.getHandlers()?.onInterim({
        id: 'ko-seg-1',
        startMs: 100,
        endMs: 900,
        text: '안녕',
        language: 'ko-KR',
        status: 'partial',
        createdAt: 1,
        updatedAt: 1,
      });
      await new Promise((r) => setTimeout(r, 40));
      expect(fetchMock).toHaveBeenCalledTimes(0);
      expect(messages.some((m) => m.type === 'transcript:interim')).toBe(true);

      // Final Korean segment triggers DeepL once
      fakeAsr.getHandlers()?.onFinal({
        id: 'ko-seg-1',
        startMs: 100,
        endMs: 1500,
        text: '안녕하세요, 다시 오신 것을 환영합니다.',
        language: 'ko-KR',
        status: 'finalized',
        createdAt: 1,
        updatedAt: 2,
      });
      await new Promise((r) => setTimeout(r, 80));
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const koTr = messages.find((m) => m.type === 'translation:final');
      expect(koTr?.type).toBe('translation:final');
      if (koTr?.type === 'translation:final') {
        expect(koTr.translation.translatedText).toBe('Hello, welcome back.');
        expect(koTr.translation.sourceSegmentId).toBe('ko-seg-1');
      }

      // Switch to Japanese on the same unified session
      ws.send(JSON.stringify({ type: 'session:language', sessionId: 'sess-ko', sourceLanguage: 'ja-JP' }));
      await new Promise((r) => setTimeout(r, 40));
      fakeAsr.getHandlers()?.onFinal({
        id: 'ja-seg-2',
        startMs: 2000,
        endMs: 3800,
        text: 'ご視聴ありがとうございます。',
        language: 'ja-JP',
        status: 'finalized',
        createdAt: 3,
        updatedAt: 3,
      });
      await new Promise((r) => setTimeout(r, 80));
      expect(fetchMock).toHaveBeenCalledTimes(2);
      const translations = messages.filter((m) => m.type === 'translation:final');
      expect(translations).toHaveLength(2);
      if (translations[1]?.type === 'translation:final') {
        expect(translations[1].translation.translatedText).toBe('Thank you for watching.');
        expect(translations[1].translation.sourceLanguage).toBe('ja-JP');
      }

      // Stop cleans up ASR stream
      ws.send(JSON.stringify({ type: 'session:stop', sessionId: 'sess-ko' }));
      await new Promise((r) => setTimeout(r, 60));
      expect(fakeAsr.isStopped()).toBe(true);
    } finally {
      ws.close();
      await server.close();
    }
  });
});
