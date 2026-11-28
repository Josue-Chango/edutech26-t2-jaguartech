import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import formatos from 'ajv-formats';
import { almacenEnMemoria, almacenLocal, type Almacen } from './almacen.ts';
import { abrirBD, type BD, type Catalogo } from './bd.ts';
import type { Motor } from './bd-nube.ts';
import type { Config } from './config.ts';
import { analizadorClaude } from './ia/claude.ts';
import { analizadorCompatible } from './ia/compatible.ts';
import { MODELOS_GROQ, SERVICIO_GROQ } from './ia/groq.ts';
import { MODELOS_OPENCODE, servicioOpenCode } from './ia/opencode.ts';
import { analizadorSimulado } from './ia/simulada.ts';
import type { Analizador } from './ia/tipos.ts';
import { generadorClaude } from './juegos/claude.ts';
import { generadorCompatible } from './juegos/compatible.ts';
import { generadorPorReglas } from './juegos/reglas.ts';
import type { Generador } from './juegos/tipos.ts';

/** Un trabajo largo de IA: leer un material o generar un juego. */
export interface Trabajo {
  tipo: 'analisis' | 'juego';
  id: string;
}

/** Todo lo que comparten las rutas y los servicios. */
export interface Contexto {
  config: Config;
  bd: BD;
  almacen: Almacen;
  /** null cuando la IA no está configurada. */
  analizador: Analizador | null;
  /** Quien genera los juegos. null cuando la IA no está configurada. */
  generador: Generador | null;
  catalogo: Catalogo;
  /** Valida un documento contra contenido-extraido.schema.json. Devuelve los problemas encontrados. */
  validarContenido(documento: unknown): string[];
  /** Valida un juego completo contra juego.schema.json. */
  validarEsquemaJuego(juego: unknown): string[];
  /** Valida un solo desafío contra su parte del esquema. */
  validarDesafio(desafio: unknown): string[];
  /** Avance del análisis en curso de cada material (solo cuando lo dirige este servidor). */
  progreso: Map<string, { paginas_leidas: number; paginas_total: number }>;
  /**
   * Cómo se pone en marcha un trabajo largo de IA. null = en este mismo proceso (servidor normal).
   * En funciones en la nube el proceso se congela al responder, así que se encarga a una función de segundo plano.
   */
  lanzador: ((trabajo: Trabajo) => Promise<void>) | null;
  /** Análisis en segundo plano. Las pruebas esperan a que terminen. */
  tareas: Set<Promise<void>>;
}

export async function crearContexto(
  config: Config,
  opciones: { analizador?: Analizador | null; generador?: Generador | null; motor?: Motor; almacen?: Almacen; lanzador?: Contexto['lanzador'] } = {},
): Promise<Contexto> {
  const catalogo = JSON.parse(readFileSync(config.rutaCatalogo, 'utf8')) as Catalogo;
  const bd = await abrirBD({ dir: config.dirDatos, rutaSql: config.rutaSql, dirMigraciones: config.dirMigraciones, catalogo, ...(opciones.motor ? { motor: opciones.motor } : {}) });
  const almacen = opciones.almacen ?? (config.dirDatos ? almacenLocal(path.join(config.dirDatos, 'archivos')) : almacenEnMemoria());

  const modelosGroq = { vision: config.groq.modeloVision ?? MODELOS_GROQ.vision, texto: config.groq.modeloTexto ?? MODELOS_GROQ.texto };

  const modelosOpenCode = { vision: config.opencode.modeloVision ?? MODELOS_OPENCODE.vision, texto: config.opencode.modeloTexto ?? MODELOS_OPENCODE.texto };
  const opencode = servicioOpenCode(config.opencode.url ?? undefined);

  let analizador: Analizador | null = null;
  if (opciones.analizador !== undefined) analizador = opciones.analizador;
  else if (config.ia === 'simulada') analizador = analizadorSimulado(config.rutaEjemploContenido);
  else if (config.ia === 'claude') analizador = analizadorClaude(catalogo.plantillas);
  else if (config.ia === 'groq') analizador = analizadorCompatible(SERVICIO_GROQ, catalogo.plantillas, config.groq.clave!, modelosGroq);
  else if (config.ia === 'opencode') analizador = analizadorCompatible(opencode, catalogo.plantillas, config.opencode.clave!, modelosOpenCode);

  let generador: Generador | null = null;
  if (opciones.generador !== undefined) generador = opciones.generador;
  else if (config.ia === 'simulada') generador = generadorPorReglas();
  else if (config.ia === 'claude') generador = generadorClaude(config.rutaEsquemaJuego);
  else if (config.ia === 'groq') generador = generadorCompatible(SERVICIO_GROQ, config.rutaEsquemaJuego, config.groq.clave!, modelosGroq.texto);
  else if (config.ia === 'opencode') generador = generadorCompatible(opencode, config.rutaEsquemaJuego, config.opencode.clave!, modelosOpenCode.texto);

  const ajv = new Ajv2020({ allErrors: true, strict: false });
  (formatos as unknown as (a: Ajv2020) => void)(ajv);
  const validar = ajv.compile(JSON.parse(readFileSync(config.rutaEsquemaContenido, 'utf8')));
  const esquemaJuego = JSON.parse(readFileSync(config.rutaEsquemaJuego, 'utf8'));
  const validarJuego = ajv.compile(esquemaJuego);
  const validarDesafio = ajv.compile({ $ref: `${esquemaJuego.$id}#/$defs/desafio` });
  const problemas = (v: { errors?: null | { instancePath: string; message?: string }[] }) => (v.errors ?? []).map((e) => `${e.instancePath || '/'} ${e.message ?? ''}`.trim());

  return {
    config,
    bd,
    almacen,
    analizador,
    generador,
    catalogo,
    validarContenido(documento) {
      if (validar(documento)) return [];
      return (validar.errors ?? []).map((e) => `${e.instancePath || '/'} ${e.message ?? ''}`.trim());
    },
    validarEsquemaJuego: (juego) => (validarJuego(juego) ? [] : problemas(validarJuego)),
    validarDesafio: (desafio) => (validarDesafio(desafio) ? [] : problemas(validarDesafio)),
    lanzador: opciones.lanzador ?? null,
    progreso: new Map(),
    tareas: new Set(),
  };
}
