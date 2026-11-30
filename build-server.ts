import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

async function buildBundle() {
  console.log('[Build] Compilando aplicación web (Vite)...');
  // Vite build is assumed done or we can let package.json build run first

  console.log('[Build] Empaquetando servidor backend con esbuild...');
  await build({
    entryPoints: ['server/index.ts'],
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'esm',
    outfile: 'dist-server/index.mjs',
    external: ['sqlite3', 'bcryptjs', '@vitejs/devtools/config'],
    banner: {
      js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);",
    },
    sourcemap: false,
    minify: true,
  });

  console.log('[Build] Servidor empaquetado en dist-server/index.mjs');
}

buildBundle().catch((err) => {
  console.error(err);
  process.exit(1);
});
