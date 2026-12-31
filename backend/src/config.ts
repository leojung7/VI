export interface BackendConfig {
  port: number;
  host: string;
  nodeEnv: string;
  isProduction: boolean;
  allowedOrigins: string[];
  /** Optional shared session token; strongly recommended in production. */
  sessionToken: string;
  googleCredentialsPath: string;
  deeplApiKey: string;
  deeplApiUrl: string;
  deeplGlossaryId: string;
  maxSessions: number;
  maxBufferBytes: number;
  rateLimitChunksPerSec: number;
  sessionIdleTimeoutMs: number;
}

function parsePositiveInt(raw: string | undefined, fallback: number, min = 1): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < min) return fallback;
  return parsed;
}

export function loadBackendConfig(env: NodeJS.ProcessEnv = process.env): BackendConfig {
  const nodeEnv = (env['NODE_ENV'] ?? 'development').trim();
  const allowedOrigins = (env['ALLOWED_ORIGINS'] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  return {
    port: parsePositiveInt(env['PORT'], 8787, 0),
    host: (env['HOST'] ?? '127.0.0.1').trim(),
    nodeEnv,
    isProduction: nodeEnv === 'production',
    allowedOrigins,
    sessionToken: (env['VI_SESSION_TOKEN'] ?? '').trim(),
    googleCredentialsPath: (env['GOOGLE_APPLICATION_CREDENTIALS'] ?? '').trim(),
    deeplApiKey: (env['DEEPL_API_KEY'] ?? '').trim(),
    deeplApiUrl: (env['DEEPL_API_URL'] ?? '').trim(),
    deeplGlossaryId: (env['DEEPL_GLOSSARY_ID'] ?? '').trim(),
    maxSessions: parsePositiveInt(env['MAX_SESSIONS'], 20, 1),
    maxBufferBytes: parsePositiveInt(env['MAX_BUFFER_BYTES'], 512 * 1024, 16 * 1024),
    rateLimitChunksPerSec: parsePositiveInt(env['RATE_LIMIT_CHUNKS_PER_SEC'], 25, 1),
    sessionIdleTimeoutMs: parsePositiveInt(env['SESSION_IDLE_TIMEOUT_MS'], 5 * 60 * 1000, 1000),
  };
}
