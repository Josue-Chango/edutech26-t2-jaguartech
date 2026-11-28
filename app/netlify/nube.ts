// El servidor de Wiñay dentro de Netlify: la misma aplicación (servidor/app.ts), con la base de datos
// PostgreSQL de Netlify, las fotos en Netlify Blobs y los trabajos largos de IA en una función de segundo plano.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { getStore } from '@netlify/blobs';
import { getConnectionString, getDatabase } from '@netlify/database';
import type { FastifyInstance } from 'fastify';
import pg from 'pg';
import type { Almacen } from '../servidor/almacen.ts';
import { crearApp } from '../servidor/app.ts';
import { motorNube, type Grupo } from '../servidor/bd-nube.ts';
import { leerConfig } from '../servidor/config.ts';
import { crearContexto, type Contexto, type Trabajo } from '../servidor/contexto.ts';
import { fijarCuentasIniciales } from '../servidor/cuentas.ts';
import { RECURSOS } from './recursos.generado.ts';

export const RUTA_TRABAJO = '/.netlify/functions/trabajo-background';

/** Las fotos, en Netlify Blobs. Solo se llega a ellas a través del servidor, que comprueba la sesión. */
function almacenBlobs(): Almacen {
  const CLAVE_SEGURA = /^[a-z0-9][a-z0-9._/-]*$/;
  const tienda = () => getStore({ name: 'winay-archivos', consistency: 'strong' });
  const comprobar = (clave: string) => {
    if (!CLAVE_SEGURA.test(clave) || clave.includes('..')) throw new Error('Clave de almacenamiento no válida');
    return clave;
  };
  return {
    async guardar(clave, datos) {
      await tienda().set(comprobar(clave), new Blob([new Uint8Array(datos)]));
    },
    async leer(clave) {
      const contenido = await tienda().get(comprobar(clave), { type: 'arrayBuffer' });
      if (contenido === null) throw new Error(`No existe ${clave}`);
      return Buffer.from(contenido);
    },
    async borrar(clave) {
      const t = tienda();
      await t.delete(comprobar(clave));
      const { blobs } = await t.list({ prefix: `${clave}/` });
      await Promise.all(blobs.map((b) => t.delete(b.key)));
    },
  };
}

/** El secreto con el que el servidor encarga trabajos a la función de segundo plano: sale de la conexión a la base, que ambas comparten. */
export const secretoDeTrabajos = (): string => createHash('sha256').update(`winay-trabajos:${getConnectionString()}`).digest('hex');

// El sitio desde el que llegó la última petición: ahí mismo vive la función de segundo plano.
let origen = '';

async function encargar(trabajo: Trabajo): Promise<void> {
  const respuesta = await fetch(`${origen}${RUTA_TRABAJO}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-winay-trabajo': secretoDeTrabajos() },
    body: JSON.stringify(trabajo),
  });
  if (!respuesta.ok) throw new Error(`La función de segundo plano respondió ${respuesta.status}`);
}

let listo: Promise<{ ctx: Contexto; app: FastifyInstance }> | null = null;

/** Arma el servidor una vez por instancia de la función y lo reutiliza en las peticiones siguientes. */
export function preparar(peticion: Request): Promise<{ ctx: Contexto; app: FastifyInstance }> {
  origen = new URL(peticion.url).origin;
  listo ??= (async () => {
    // Los esquemas y el SQL vuelven al disco, a una carpeta temporal, para que el servidor los lea como siempre.
    const raiz = path.join(tmpdir(), 'winay-scan-ai');
    for (const [relativa, contenido] of Object.entries(RECURSOS)) {
      const destino = path.join(raiz, ...relativa.split('/'));
      mkdirSync(path.dirname(destino), { recursive: true });
      writeFileSync(destino, contenido);
    }

    // Netlify puede poner por su cuenta una clave de Anthropic (su pasarela de IA, que gasta créditos de la cuenta).
    // Solo se usa si alguien lo pide a propósito con WINAY_IA=claude; si no, manda la clave que el colegio configuró.
    const entorno: NodeJS.ProcessEnv = { ...process.env, WINAY_RAIZ_DISENO: raiz, WINAY_MAX_MB_PAGINA: process.env.WINAY_MAX_MB_PAGINA ?? '4' };
    if (entorno.WINAY_IA !== 'claude') {
      delete entorno.ANTHROPIC_API_KEY;
      delete entorno.ANTHROPIC_AUTH_TOKEN;
    }
    // Tolerancia a un despiste frecuente al configurar el sitio: guardar la clave de Groq en el campo del nombre
    // de la variable en vez de en el del valor. Si no hay una GROQ_API_KEY válida pero existe una variable cuyo
    // nombre tiene forma de clave de Groq, se usa esa.
    if (!/^gsk_[A-Za-z0-9]{20,}$/.test(entorno.GROQ_API_KEY ?? '')) {
      const mal_puesta = Object.keys(entorno).find((nombre) => /^gsk_[A-Za-z0-9]{20,}$/.test(nombre));
      if (mal_puesta) entorno.GROQ_API_KEY = mal_puesta;
      else delete entorno.GROQ_API_KEY;
    }
    // Lo mismo con la clave de OpenCode (empieza por "oc_sk_").
    if (!/^oc_sk_[A-Za-z0-9_-]{20,}$/.test(entorno.OPENCODE_API_KEY ?? '')) {
      const mal_puesta = Object.keys(entorno).find((nombre) => /^oc_sk_[A-Za-z0-9_-]{20,}$/.test(nombre));
      if (mal_puesta) entorno.OPENCODE_API_KEY = mal_puesta;
      else delete entorno.OPENCODE_API_KEY;
    }
    // El secreto con el que n8n llama a las rutas /internal. Si nadie configuró uno, se deriva del valor de
    // WINAY_CUENTAS_INICIALES, que también tiene quien administra el sitio (n8n/arrancar-local.mjs hace la misma cuenta).
    if (!entorno.WINAY_TOKEN_INTERNO && entorno.WINAY_CUENTAS_INICIALES) {
      entorno.WINAY_TOKEN_INTERNO = createHash('sha256').update(`winay-interno:${entorno.WINAY_CUENTAS_INICIALES}`).digest('hex');
    }
    // Y el secreto con el que el sitio avisa a n8n (n8n Cloud lo comprueba con una credencial Header Auth).
    // Los dos valores los calcula para el usuario netlify/secretos-n8n.mjs.
    if (!entorno.WINAY_TOKEN_N8N && entorno.WINAY_CUENTAS_INICIALES) {
      entorno.WINAY_TOKEN_N8N = createHash('sha256').update(`winay-n8n:${entorno.WINAY_CUENTAS_INICIALES}`).digest('hex');
    }
    const config = leerConfig([], entorno);
    config.dirDatos = null;
    const bd = getDatabase();
    const ctx = await crearContexto(config, {
      motor: motorNube(bd.pool as unknown as Grupo, (oid) => pg.types.getTypeParser(oid) as (valor: string) => unknown),
      almacen: almacenBlobs(),
      lanzador: encargar,
    });
    await fijarCuentasIniciales(ctx, process.env.WINAY_CUENTAS_INICIALES);
    return { ctx, app: await crearApp(ctx) };
  })();
  listo.catch(() => {
    listo = null; // si el arranque falló, que el siguiente intento empiece de cero
  });
  return listo;
}
