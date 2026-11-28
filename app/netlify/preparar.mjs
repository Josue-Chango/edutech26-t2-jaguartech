// Antes de publicar en Netlify: mete en un módulo el SQL, los esquemas y el catálogo de ../scan-ai,
// porque una función en la nube no tiene esos archivos en disco. Al arrancar, la función los vuelve a
// escribir en una carpeta temporal y el servidor los lee como siempre.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, '..', '..', 'scan-ai');
const archivos = {};
const recorrer = (carpeta) => {
  for (const nombre of readdirSync(carpeta)) {
    const ruta = path.join(carpeta, nombre);
    if (statSync(ruta).isDirectory()) recorrer(ruta);
    else if (/\.(sql|json)$/.test(nombre)) archivos[path.relative(raiz, ruta).split(path.sep).join('/')] = readFileSync(ruta, 'utf8');
  }
};
recorrer(path.join(raiz, 'db'));
recorrer(path.join(raiz, 'schemas'));

writeFileSync(
  path.join(aqui, 'recursos.generado.ts'),
  `// Generado por netlify/preparar.mjs. No editar.\nexport const RECURSOS: Record<string, string> = ${JSON.stringify(archivos)};\n`,
);
console.log(`recursos para la nube: ${Object.keys(archivos).length} archivos`);
