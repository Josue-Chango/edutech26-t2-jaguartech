// Prepara la publicación en Vercel con su "Build Output API" (https://vercel.com/docs/build-output-api):
//   .vercel/output/static/                 la interfaz compilada (Vite)
//   .vercel/output/functions/api.func/     el servidor empaquetado en un solo archivo, más los paquetes con binarios
//   .vercel/output/config.json             las reglas: /api/* y /internal/* van a la función
// Después se publica con:  npx vercel deploy --prebuilt --prod
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const salida = path.join(app, '.vercel', 'output');
const funcion = path.join(salida, 'functions', 'api.func');
rmSync(salida, { recursive: true, force: true });
mkdirSync(funcion, { recursive: true });

// 1. Los esquemas y el SQL, metidos en un módulo (los comparte con Netlify).
execFileSync(process.execPath, [path.join(app, 'netlify', 'preparar.mjs')], { stdio: 'inherit' });

// 2. El servidor en un solo archivo. Quedan fuera los paquetes con binarios o archivos propios, que se copian aparte.
const FUERA = ['sharp', '@electric-sql/pglite'];
await build({
  entryPoints: [path.join(app, 'vercel', 'funcion.ts')],
  outfile: path.join(funcion, 'index.mjs'),
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  external: [...FUERA, 'pg-native', 'bufferutil', 'utf-8-validate'],
  // Los paquetes CommonJS empaquetados siguen usando require, __dirname y __filename.
  banner: {
    js: "import { createRequire as __winayRequire } from 'node:module'; import { fileURLToPath as __winayRuta } from 'node:url'; import { dirname as __winayCarpeta } from 'node:path';\n"
      + 'const require = __winayRequire(import.meta.url); const __filename = __winayRuta(import.meta.url); const __dirname = __winayCarpeta(__filename);',
  },
  logLevel: 'warning',
});

// 3. Los paquetes que quedaron fuera, con sus dependencias. Para sharp hacen falta sus binarios de Linux.
const copiados = new Set();
function copiarPaquete(nombre, desde = app) {
  if (copiados.has(nombre)) return;
  let carpeta;
  try {
    carpeta = path.dirname(createRequire(path.join(desde, 'package.json')).resolve(`${nombre}/package.json`));
  } catch {
    carpeta = path.join(app, 'node_modules', nombre);
    if (!existsSync(carpeta)) return; // dependencia opcional de otra plataforma
  }
  copiados.add(nombre);
  cpSync(carpeta, path.join(funcion, 'node_modules', nombre), { recursive: true, dereference: true });
  const datos = JSON.parse(readFileSync(path.join(carpeta, 'package.json'), 'utf8'));
  for (const dep of Object.keys({ ...datos.dependencies, ...datos.optionalDependencies })) {
    if (dep.startsWith('@img/sharp-') && !dep.includes('linux-x64')) continue; // solo Linux x64, que es donde corre Vercel
    copiarPaquete(dep, carpeta);
  }
}
for (const nombre of FUERA) copiarPaquete(nombre);
for (const binario of ['@img/sharp-linux-x64', '@img/sharp-libvips-linux-x64']) {
  if (!existsSync(path.join(funcion, 'node_modules', binario))) {
    throw new Error(`Faltan los binarios de Linux de sharp (${binario}). Instálalos con: npm install --no-save --force --os=linux --cpu=x64 --libc=glibc @img/sharp-linux-x64 @img/sharp-libvips-linux-x64`);
  }
}
writeFileSync(path.join(funcion, 'package.json'), JSON.stringify({ type: 'module' }));
writeFileSync(path.join(funcion, '.vc-config.json'), JSON.stringify({
  runtime: 'nodejs22.x',
  handler: 'index.mjs',
  launcherType: 'Nodejs',
  shouldAddHelpers: false,
  supportsResponseStreaming: true,
  maxDuration: 300,
}, null, 2));

// 4. La interfaz.
execFileSync(process.execPath, [path.join(app, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '-c', 'vite.netlify.config.ts', '--outDir', path.join(salida, 'static'), '--emptyOutDir'], { cwd: app, stdio: 'inherit' });

// 5. Las reglas.
writeFileSync(path.join(salida, 'config.json'), JSON.stringify({
  version: 3,
  routes: [
    { src: '^/api/(.*)$', dest: '/api?__ruta=/api/$1' },
    { src: '^/internal/(.*)$', dest: '/api?__ruta=/internal/$1' },
    { handle: 'filesystem' },
  ],
}, null, 2));
console.log('publicación para Vercel lista en .vercel/output');
