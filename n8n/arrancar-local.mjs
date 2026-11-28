// Arranca n8n en este equipo con el workflow WF16 (avisos y recordatorios) importado y activo.
// Uso:  node n8n/arrancar-local.mjs                                  (para el servidor de este equipo)
//       node n8n/arrancar-local.mjs --sitio=https://winay-demo.netlify.app   (para el sitio publicado)
// Lee los secretos de ../.env (los mismos que usa el servidor de Wiñay) y guarda los datos de n8n en n8n/.datos-local/.
// Busca n8n en N8N_BIN, en ../../n8n-local/ o, si no, usa "npx n8n".
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, '..');
const archivoEnv = path.join(raiz, '.env');
if (existsSync(archivoEnv)) process.loadEnvFile(archivoEnv);

for (const variable of ['WINAY_TOKEN_INTERNO', 'WINAY_TOKEN_N8N']) {
  if (!process.env[variable]) {
    console.error(`Falta ${variable} en ${archivoEnv}. Copia .env.example como .env y rellénalo.`);
    process.exit(1);
  }
}

// Con --sitio=https://… n8n trabaja para el sitio publicado en vez de para el servidor de este equipo:
// le pide a ese sitio qué avisos repartir y los guarda allí. El secreto se deriva del archivo de cuentas iniciales.
const sitio = process.argv.find((a) => a.startsWith('--sitio='))?.slice('--sitio='.length).replace(/\/+$/, '');
if (sitio) {
  const cuentas = path.join(raiz, 'app', 'netlify', '.cuentas-iniciales.json');
  if (!existsSync(cuentas)) {
    console.error(`Falta ${cuentas} (lo crea "node netlify/crear-cuentas.ts").`);
    process.exit(1);
  }
  process.env.WINAY_API_URL = sitio;
  process.env.WINAY_TOKEN_INTERNO = createHash('sha256').update(`winay-interno:${readFileSync(cuentas, 'utf8')}`).digest('hex');
}

const datos = path.join(aqui, '.datos-local');
mkdirSync(datos, { recursive: true });
const entorno = {
  ...process.env,
  WINAY_API_URL: process.env.WINAY_API_URL || 'http://localhost:5190',
  N8N_USER_FOLDER: datos,
  N8N_PORT: process.env.N8N_PORT || '5678',
  N8N_BLOCK_ENV_ACCESS_IN_NODE: 'false', // los nodos leen WINAY_API_URL y los secretos del entorno
  N8N_DIAGNOSTICS_ENABLED: 'false',
  N8N_VERSION_NOTIFICATIONS_ENABLED: 'false',
  N8N_TEMPLATES_ENABLED: 'false',
  N8N_RUNNERS_ENABLED: 'true',
  GENERIC_TIMEZONE: process.env.GENERIC_TIMEZONE || 'America/Guayaquil',
  // La clave de la IA no le hace falta a este workflow: no se le pasa a n8n.
  ANTHROPIC_API_KEY: '',
};

const candidato = process.env.N8N_BIN || path.resolve(raiz, '..', 'n8n-local', 'node_modules', 'n8n', 'bin', 'n8n');
const [programa, base] = existsSync(candidato) ? [process.execPath, [candidato]] : [process.platform === 'win32' ? 'npx.cmd' : 'npx', ['--yes', 'n8n']];
const shell = programa !== process.execPath && process.platform === 'win32';

function ejecutar(args) {
  const r = spawnSync(programa, [...base, ...args], { env: entorno, stdio: 'inherit', shell });
  if (r.status !== 0) {
    console.error(`n8n ${args[0]} terminó con error.`);
    process.exit(r.status ?? 1);
  }
}

ejecutar(['import:workflow', `--input=${path.join(aqui, 'WF16-avisos-y-recordatorios.json')}`]);
ejecutar(['publish:workflow', '--id=winayWF16avisos01']);

console.log(`\nn8n con WF16 activo en http://localhost:${entorno.N8N_PORT} · habla con Wiñay en ${entorno.WINAY_API_URL}\n`);
const n8n = spawn(programa, [...base, 'start'], { env: entorno, stdio: 'inherit', shell });
n8n.on('exit', (codigo) => process.exit(codigo ?? 0));
for (const senal of ['SIGINT', 'SIGTERM']) process.on(senal, () => n8n.kill(senal));
