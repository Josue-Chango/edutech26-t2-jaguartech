// Lo que comparten las publicaciones en la nube (Netlify y Vercel): el mismo servidor (servidor/app.ts) con los
// esquemas y el SQL metidos en el paquete, la configuración leída del entorno y las primeras cuentas del colegio.
// Cada plataforma solo aporta su base de datos, su almacén de fotos y su forma de hacer los trabajos largos de IA.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import type { Almacen } from '../servidor/almacen.ts';
import { crearApp } from '../servidor/app.ts';
import type { Motor } from '../servidor/bd-nube.ts';
import { leerConfig } from '../servidor/config.ts';
import { crearContexto, type Contexto, type Trabajo } from '../servidor/contexto.ts';
import { fijarCuentasIniciales } from '../servidor/cuentas.ts';
import { RECURSOS } from '../netlify/recursos.generado.ts';

export interface PiezasDeNube {
  motor: Motor;
  almacen: Almacen;
  /** Pone en marcha un trabajo largo de IA. Recibe el contexto ya armado. */
  lanzador: (trabajo: Trabajo, ctx: Contexto) => Promise<void>;
}

/** El entorno con el que arranca el servidor en la nube: valores por defecto, tolerancias y secretos derivados. */
export function entornoDeNube(raizDiseno: string): NodeJS.ProcessEnv {
  const entorno: NodeJS.ProcessEnv = { ...process.env, WINAY_RAIZ_DISENO: raizDiseno, WINAY_MAX_MB_PAGINA: process.env.WINAY_MAX_MB_PAGINA ?? '4' };
  // Algunas plataformas ponen por su cuenta una clave de Anthropic (su pasarela de IA, que gasta créditos de la
  // cuenta). Solo se usa si alguien lo pide a propósito con WINAY_IA=claude; si no, manda la clave del colegio.
  if (entorno.WINAY_IA !== 'claude') {
    delete entorno.ANTHROPIC_API_KEY;
    delete entorno.ANTHROPIC_AUTH_TOKEN;
  }
  // Tolerancia a un despiste frecuente al configurar el sitio: guardar la clave en el campo del nombre de la
  // variable en vez de en el del valor. Si no hay una OPENCODE_API_KEY válida pero existe una variable cuyo
  // nombre tiene forma de clave de OpenCode (empieza por "oc_sk_"), se usa esa.
  if (!/^oc_sk_[A-Za-z0-9_-]{20,}$/.test(entorno.OPENCODE_API_KEY ?? '')) {
    const malPuesta = Object.keys(entorno).find((nombre) => /^oc_sk_[A-Za-z0-9_-]{20,}$/.test(nombre));
    if (malPuesta) entorno.OPENCODE_API_KEY = malPuesta;
    else delete entorno.OPENCODE_API_KEY;
  }
  // Los dos secretos con n8n se derivan de WINAY_CUENTAS_INICIALES si nadie configuró otros (los mismos que
  // calcula netlify/secretos-n8n.mjs): así no hay que guardarlos aparte en la plataforma.
  const derivar = (uso: string) => createHash('sha256').update(`${uso}:${entorno.WINAY_CUENTAS_INICIALES}`).digest('hex');
  if (!entorno.WINAY_TOKEN_INTERNO && entorno.WINAY_CUENTAS_INICIALES) entorno.WINAY_TOKEN_INTERNO = derivar('winay-interno');
  if (!entorno.WINAY_TOKEN_N8N && entorno.WINAY_CUENTAS_INICIALES) entorno.WINAY_TOKEN_N8N = derivar('winay-n8n');
  return entorno;
}

/** Arma el servidor: escribe los recursos en una carpeta temporal, crea el contexto y las primeras cuentas. */
export async function prepararServidor(piezas: PiezasDeNube): Promise<{ ctx: Contexto; app: FastifyInstance }> {
  const raiz = path.join(tmpdir(), 'winay-scan-ai');
  for (const [relativa, contenido] of Object.entries(RECURSOS)) {
    const destino = path.join(raiz, ...relativa.split('/'));
    mkdirSync(path.dirname(destino), { recursive: true });
    writeFileSync(destino, contenido);
  }
  const config = leerConfig([], entornoDeNube(raiz));
  config.dirDatos = null;
  let armado: Contexto | null = null;
  const ctx = await crearContexto(config, {
    motor: piezas.motor,
    almacen: piezas.almacen,
    lanzador: (trabajo) => piezas.lanzador(trabajo, armado!),
  });
  armado = ctx;
  await fijarCuentasIniciales(ctx, process.env.WINAY_CUENTAS_INICIALES);
  return { ctx, app: await crearApp(ctx) };
}

/** Las claves que genera el servidor para el almacén de fotos: se comprueba que no salgan de su sitio. */
export function comprobarClave(clave: string): string {
  if (!/^[a-z0-9][a-z0-9._/-]*$/.test(clave) || clave.includes('..')) throw new Error('Clave de almacenamiento no válida');
  return clave;
}
