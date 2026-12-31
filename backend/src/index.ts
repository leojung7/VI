import { loadBackendConfig } from './config.js';
import { createViServer } from './server.js';

const config = loadBackendConfig();
const server = createViServer(config);

const info = await server.listen();
console.log(`VI backend listening on ${info.healthUrl} (WS: ${info.wsUrl})`);
console.log(
  `ASR configured: ${Boolean(config.googleCredentialsPath)} | Translation configured: ${Boolean(config.deeplApiKey)} | Auth token required: ${Boolean(config.sessionToken)}`,
);

if (!config.googleCredentialsPath || !config.deeplApiKey) {
  console.warn(
    'Warning: Missing GOOGLE_APPLICATION_CREDENTIALS and/or DEEPL_API_KEY. Server started in honest unconfigured mode.',
  );
}

const shutdown = async () => {
  await server.close();
  process.exit(0);
};

process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
