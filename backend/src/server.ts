import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  DeepLTranslationProvider,
  UnconfiguredStreamingAsrProvider,
  UnconfiguredTranslationProvider,
  type StreamingAsrProvider,
  type TranslationProvider,
} from '@vi/ai-engine';
import type { BackendHealthResponse } from '@vi/shared';
import type { BackendConfig } from './config.js';
import { GoogleCloudSpeechStreamingProvider } from './google-speech-provider.js';
import { BackendStreamSession } from './session-handler.js';

export interface ViServerDependencies {
  asrProvider?: StreamingAsrProvider;
  translationProvider?: TranslationProvider;
}

function isOriginAllowed(originHeader: string | undefined, allowedOrigins: readonly string[]): boolean {
  if (allowedOrigins.length === 0) return true;
  if (!originHeader) return false;
  return allowedOrigins.some((allowed) => {
    if (allowed.endsWith('*')) {
      return originHeader.startsWith(allowed.slice(0, -1));
    }
    return originHeader === allowed;
  });
}

export function createViServer(config: BackendConfig, deps: ViServerDependencies = {}) {
  const asrProvider: StreamingAsrProvider =
    deps.asrProvider ??
    (config.googleCredentialsPath
      ? new GoogleCloudSpeechStreamingProvider(config.googleCredentialsPath)
      : new UnconfiguredStreamingAsrProvider());

  const translationProvider: TranslationProvider =
    deps.translationProvider ??
    (config.deeplApiKey
      ? new DeepLTranslationProvider({
          apiKey: config.deeplApiKey,
          endpoint: config.deeplApiUrl || undefined,
          glossaryId: config.deeplGlossaryId || undefined,
        })
      : new UnconfiguredTranslationProvider());

  const activeSessions = new Set<BackendStreamSession>();

  const httpServer = createServer((req: IncomingMessage, res: ServerResponse) => {
    const reqUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

    if (req.method === 'GET' && reqUrl.pathname === '/health') {
      const payload: BackendHealthResponse = {
        ok: true,
        service: 'vi-backend',
        version: '0.1.0',
        asrProvider: asrProvider.id,
        asrConfigured: asrProvider.isConfigured,
        translationProvider: translationProvider.metadata.id,
        translationConfigured: translationProvider.metadata.isConfigured,
        supportedSourceLanguages: ['auto', 'ko-KR', 'ja-JP'],
        supportedTargetLanguages: ['en'],
        autoDetectSupported: asrProvider.autoDetectSupported,
        authRequired: config.sessionToken.length > 0,
      };
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify(payload));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'Not found' }));
  });

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 128 * 1024,
  });

  httpServer.on('upgrade', (req, socket, head) => {
    const reqUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    if (reqUrl.pathname !== '/v1/stream') {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }

    if (!isOriginAllowed(req.headers.origin, config.allowedOrigins)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    if (activeSessions.size >= config.maxSessions) {
      socket.write('HTTP/1.1 503 Service Unavailable\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws: WebSocket) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws: WebSocket) => {
    const session = new BackendStreamSession({
      ws,
      config,
      asrProvider,
      translationProvider,
      onClosed: () => {
        activeSessions.delete(session);
      },
    });
    activeSessions.add(session);

    ws.on('message', (data) => {
      session.handleRawMessage(Buffer.isBuffer(data) ? data : Buffer.from(data as ArrayBuffer));
    });

    ws.on('close', () => {
      void session.close();
    });

    ws.on('error', () => {
      void session.close();
    });
  });

  return {
    httpServer,
    wss,
    async listen(): Promise<{ host: string; port: number; wsUrl: string; healthUrl: string }> {
      return new Promise((resolve) => {
        httpServer.listen(config.port, config.host, () => {
          const addr = httpServer.address();
          const port = typeof addr === 'object' && addr ? addr.port : config.port;
          const host = config.host;
          resolve({
            host,
            port,
            wsUrl: `ws://${host}:${port}/v1/stream`,
            healthUrl: `http://${host}:${port}/health`,
          });
        });
      });
    },
    async close(): Promise<void> {
      for (const s of [...activeSessions]) {
        await s.close();
      }
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    },
  };
}
