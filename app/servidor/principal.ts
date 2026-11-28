import { crearApp } from './app.ts';
import { leerConfig } from './config.ts';
import { crearContexto } from './contexto.ts';
import { sembrarCuentasDemo } from './cuentas.ts';

const config = leerConfig();
const ctx = await crearContexto(config);

// Si el servidor se apagó a mitad de un análisis propio, ese material no debe quedarse esperando para siempre.
if (!config.n8nUrl || config.ia !== 'claude') {
  await ctx.bd.query(
    "update winay_scan.materiales set estado = 'error_analisis', mensaje_estado = 'El análisis se interrumpió. Vuelve a analizar el material.' where estado = 'analizando'",
  );
  await ctx.bd.query("update winay_scan.extracciones set estado = 'descartada' where estado = 'en_proceso'");
  await ctx.bd.query(
    "update winay_scan.juegos set estado = 'generacion_fallida', mensaje_estado = 'La generación se interrumpió. Genera el juego de nuevo.' where estado = 'generando'",
  );
}

// En modo de demostración se crean cuentas de prueba; sus claves quedan en un archivo de la carpeta de datos.
const cuentasDemo = config.ia === 'simulada' && !config.sinCuentas ? await sembrarCuentasDemo(ctx) : null;

const app = await crearApp(ctx);
// Solo escucha en este equipo (IPv4 e IPv6 locales); hacia fuera lo publica el proxy que se ponga delante.
await app.listen({ port: config.puerto, host: 'localhost' });

const modos = {
  claude: 'lectura real con Claude',
  simulada: 'MODO DE DEMOSTRACIÓN: no lee los materiales, devuelve un cuaderno de ejemplo',
  groq: 'modelos abiertos servidos por Groq (lectura y generación reales)',
  opencode: 'modelos GLM por OpenCode (lectura y generación reales)',
  sin_configurar: 'sin configurar: define ANTHROPIC_API_KEY, OPENCODE_API_KEY o GROQ_API_KEY, o arranca con --ia=simulada',
};
console.log(`Wiñay SCAN AI · servidor en http://localhost:${config.puerto}`);
console.log(`  IA: ${modos[config.ia]}`);
console.log(`  Análisis dirigido por: ${config.n8nUrl && config.ia === 'claude' ? `n8n (${config.n8nUrl})` : 'este servidor'}`);
console.log(`  Avisos y recordatorios: ${config.n8nUrl ? `los reparte n8n (${config.n8nUrl})` : 'desactivados (falta n8n)'}`);
console.log(`  Datos en: ${config.dirDatos ?? 'memoria'}`);
if (cuentasDemo) console.log(`  Cuentas de demostración nuevas: ${cuentasDemo}`);
if (config.sinCuentas) console.log('  SIN CUENTAS: cualquiera entra como los usuarios de demostración. No usar con datos reales.');

for (const senal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(senal, async () => {
    await app.close();
    await ctx.bd.cerrar();
    process.exit(0);
  });
}
