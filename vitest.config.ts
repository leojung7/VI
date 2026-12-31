import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@vi/shared': path.resolve(__dirname, 'shared/src/index.ts'),
      '@vi/ai-engine': path.resolve(__dirname, 'ai-engine/src/index.ts'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: [
      'shared/src/**/*.test.ts',
      'ai-engine/src/**/*.test.ts',
      'backend/src/**/*.test.ts',
      'extension/src/**/*.test.ts',
      'website/src/**/*.test.ts',
    ],
    coverage: {
      reporter: ['text', 'html'],
    },
  },
});
