import { rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const targets = [
  'shared/dist',
  'ai-engine/dist',
  'website/dist',
  'extension/dist',
  'playwright-report',
  'test-results',
];

for (const rel of targets) {
  const full = resolve(__dirname, '..', rel);
  rmSync(full, { recursive: true, force: true });
  console.log(`Cleaned ${rel}`);
}
