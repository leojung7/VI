import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// GitHub Pages serves this project under https://leojung7.github.io/VI/
// Override with VITE_BASE_PATH if deploying to a custom root domain.
const base = process.env.VITE_BASE_PATH ?? '/VI/';

export default defineConfig({
  base,
  plugins: [react()],
  resolve: {
    alias: {
      '@vi/shared': path.resolve(__dirname, '../shared/src/index.ts'),
      '@vi/ai-engine': path.resolve(__dirname, '../ai-engine/src/index.ts'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
