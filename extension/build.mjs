import { build } from 'vite';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const distDir = resolve(__dirname, 'dist');
const sharedEntry = resolve(__dirname, '../shared/src/index.ts');
const aiEngineEntry = resolve(__dirname, '../ai-engine/src/index.ts');

const sharedAlias = {
  '@vi/shared': sharedEntry,
  '@vi/ai-engine': aiEngineEntry,
};

rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

// 1. Copy static MV3 assets (manifest, HTML, CSS, PNG icons)
cpSync(resolve(__dirname, 'public'), distDir, { recursive: true });

const entries = [
  { name: 'background', input: 'src/background/service-worker.ts', out: 'background.js', format: 'es' },
  { name: 'content', input: 'src/content/content-script.ts', out: 'content.js', format: 'iife' },
  { name: 'offscreen', input: 'src/offscreen/offscreen.ts', out: 'offscreen.js', format: 'iife' },
  { name: 'popup', input: 'src/popup/popup.ts', out: 'popup.js', format: 'iife' },
];

for (const entry of entries) {
  await build({
    configFile: false,
    root: __dirname,
    publicDir: false,
    resolve: { alias: sharedAlias },
    build: {
      outDir: distDir,
      emptyOutDir: false,
      sourcemap: true,
      minify: false,
      lib: {
        entry: resolve(__dirname, entry.input),
        formats: [entry.format],
        name: `VI_${entry.name}`,
        fileName: () => entry.out,
      },
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
  });
}

console.log('Extension MV3 build complete:', distDir);
