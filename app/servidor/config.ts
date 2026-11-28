import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ_APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ_DISENO_LOCAL = path.resolve(RAIZ_APP, '..', 'scan-ai');

export type ModoIA = 'claude' | 'groq' | 'opencode' | 'simulada' | 'sin_configurar';

export interface Config {
  puerto: number;
  /** Carpeta de datos (base de datos y archivos). null = todo en memoria, para las pruebas. */
  dirDatos: string | null;
  ia: ModoIA;
  /** Clave y modelos de Groq, cuando la IA es 'groq'. */
  groq: { clave: string | null; modeloVision: string | null; modeloTexto: string | null };
  /** Clave, modelos y dirección de OpenCode, cuando la IA es 'opencode'. */
  opencode: { clave: string | null; modeloVision: string | null; modeloTexto: string | null; url: string | null };
  /** true solo en las pruebas automáticas antiguas: sin inicio de sesión, todo ocurre como los usuarios de demostración. */
  sinCuentas: boolean;
  /** Secreto que n8n envía en la cabecera x-winay-token. Sin él, las rutas /internal no existen. */
  tokenInterno: string | null;
  /** Si está definido, el análisis lo dirige n8n (WF15); si no, lo hace este mismo servidor. */
  n8nUrl: string | null;
  tokenN8n: string | null;
  rutaSql: string;
  dirMigraciones: string;
  rutaEsquemaJuego: string;
  rutaCatalogo: string;
  rutaEsquemaContenido: string;
  rutaEjemploContenido: string;
  limites: { max_paginas: number; max_bytes_por_pagina: number; tipos: string[] };
  /** Teléfonos que se muestran siempre en la pantalla de pedir ayuda. Los define cada colegio. */
  emergencias: { nombre: string; telefono: string }[];
}

/** WINAY_EMERGENCIAS es un JSON como [{"nombre":"Emergencias","telefono":"911"}]. Por defecto, el número de emergencias de Ecuador. */
function leerEmergencias(valor: string | undefined): { nombre: string; telefono: string }[] {
  try {
    const lista = JSON.parse(valor ?? '') as { nombre?: unknown; telefono?: unknown }[];
    const validos = lista.filter((x) => typeof x?.nombre === 'string' && typeof x?.telefono === 'string' && /^[0-9 +()-]{3,20}$/.test(x.telefono));
    if (validos.length) return validos.map((x) => ({ nombre: String(x.nombre).slice(0, 60), telefono: String(x.telefono) }));
  } catch {
    // sin configurar o mal escrito: se usa el valor por defecto
  }
  return [{ nombre: 'Emergencias (ECU 911)', telefono: '911' }];
}

export function leerConfig(argv: string[] = process.argv.slice(2), env: NodeJS.ProcessEnv = process.env): Config {
  // En funciones en la nube los esquemas y el SQL se dejan en otra carpeta al arrancar.
  const RAIZ_DISENO = env.WINAY_RAIZ_DISENO || RAIZ_DISENO_LOCAL;
  const megasPorPagina = Number(env.WINAY_MAX_MB_PAGINA) > 0 ? Number(env.WINAY_MAX_MB_PAGINA) : 12;
  const opcion = (nombre: string) => argv.find((a) => a.startsWith(`--${nombre}=`))?.split('=').slice(1).join('=');

  const pedida = opcion('ia') ?? env.WINAY_IA;
  let ia: ModoIA = 'sin_configurar';
  if (pedida === 'simulada') ia = 'simulada';
  // "claude" a propósito permite usar un perfil guardado con `ant auth login`, sin variable de entorno.
  else if (pedida === 'groq') ia = env.GROQ_API_KEY ? 'groq' : 'sin_configurar';
  else if (pedida === 'opencode') ia = env.OPENCODE_API_KEY ? 'opencode' : 'sin_configurar';
  else if (pedida === 'claude' || env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN) ia = 'claude';
  else if (env.OPENCODE_API_KEY) ia = 'opencode';
  else if (env.GROQ_API_KEY) ia = 'groq';

  return {
    puerto: Number(opcion('puerto') ?? env.WINAY_PUERTO_API ?? 5190),
    dirDatos: opcion('datos') ?? env.WINAY_DATOS ?? path.join(RAIZ_APP, 'datos'),
    ia,
    groq: { clave: env.GROQ_API_KEY || null, modeloVision: env.WINAY_GROQ_MODELO_VISION || null, modeloTexto: env.WINAY_GROQ_MODELO_TEXTO || null },
    opencode: { clave: env.OPENCODE_API_KEY || null, modeloVision: env.WINAY_OPENCODE_MODELO_VISION || null, modeloTexto: env.WINAY_OPENCODE_MODELO_TEXTO || null, url: env.WINAY_OPENCODE_URL || null },
    sinCuentas: argv.includes('--sin-cuentas'),
    tokenInterno: opcion('token-interno') ?? (env.WINAY_TOKEN_INTERNO || null),
    n8nUrl: (opcion('n8n') ?? env.WINAY_N8N_URL)?.replace(/\/+$/, '') || null,
    tokenN8n: opcion('token-n8n') ?? (env.WINAY_TOKEN_N8N || null),
    rutaSql: path.join(RAIZ_DISENO, 'db', 'modelo-datos.sql'),
    dirMigraciones: path.join(RAIZ_DISENO, 'db', 'migraciones'),
    rutaEsquemaJuego: path.join(RAIZ_DISENO, 'schemas', 'juego.schema.json'),
    rutaCatalogo: path.join(RAIZ_DISENO, 'schemas', 'catalogo-plantillas.json'),
    rutaEsquemaContenido: path.join(RAIZ_DISENO, 'schemas', 'contenido-extraido.schema.json'),
    rutaEjemploContenido: path.join(RAIZ_DISENO, 'schemas', 'ejemplos', 'contenido-fracciones.json'),
    limites: { max_paginas: 20, max_bytes_por_pagina: megasPorPagina * 1024 * 1024, tipos: ['image/jpeg', 'image/png'] },
    emergencias: leerEmergencias(env.WINAY_EMERGENCIAS),
  };
}
