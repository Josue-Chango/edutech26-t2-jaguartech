// Escribe en netlify/.secretos-n8n.md (fuera del repositorio) los dos secretos que hay que poner en n8n Cloud
// como credenciales "Header Auth". Se calculan igual que en el servidor (netlify/nube.ts), a partir del archivo
// de cuentas iniciales, así que no hay que configurarlos también en Netlify.
// Uso: node netlify/secretos-n8n.mjs
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const cuentas = new URL('./.cuentas-iniciales.json', import.meta.url);
if (!existsSync(cuentas)) {
  console.error('Falta netlify/.cuentas-iniciales.json (lo crea "node netlify/crear-cuentas.ts").');
  process.exit(1);
}
const base = readFileSync(cuentas, 'utf8');
const derivar = (uso) => createHash('sha256').update(`${uso}:${base}`).digest('hex');

writeFileSync(new URL('./.secretos-n8n.md', import.meta.url), [
  '# Secretos para n8n Cloud',
  '',
  'Créalos en n8n Cloud como credenciales de tipo **Header Auth** (ver n8n/README.md). No se suben al repositorio.',
  '',
  '| Credencial | Name | Value |',
  '| --- | --- | --- |',
  `| Wiñay → n8n (secreto del sitio) | x-winay-token | ${derivar('winay-n8n')} |`,
  `| n8n → Wiñay (secreto interno) | x-winay-token | ${derivar('winay-interno')} |`,
  '',
].join('\n'));
console.log('secretos escritos en netlify/.secretos-n8n.md');
