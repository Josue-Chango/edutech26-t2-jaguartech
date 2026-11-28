// Empaqueta cada función de netlify/fuente en un solo archivo dentro de netlify/functions.
// Así Netlify no tiene que rastrear dependencias (algunas mezclan módulos CommonJS y ES y fallan al cargarse
// sueltas en su entorno). Solo quedan fuera las que traen binarios propios.
import { rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const destino = path.join(aqui, 'functions');
rmSync(destino, { recursive: true, force: true });

await build({
  entryPoints: { api: path.join(aqui, 'fuente', 'api.mts'), 'trabajo-background': path.join(aqui, 'fuente', 'trabajo.mts') },
  outdir: destino,
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  external: ['sharp', '@electric-sql/pglite', 'pg-native', 'bufferutil', 'utf-8-validate'],
  // Las dependencias CommonJS empaquetadas siguen llamando a require(). (__dirname y __filename ya los pone Netlify.)
  banner: { js: "import { createRequire as __crearRequire } from 'node:module'; globalThis.require ??= __crearRequire(import.meta.url);" },
  logLevel: 'warning',
});
console.log('funciones empaquetadas en netlify/functions');
