// El servidor de Wiñay dentro de Netlify: la misma aplicación (servidor/app.ts), con la base de datos
// PostgreSQL de Netlify, las fotos en Netlify Blobs y los trabajos largos de IA en una función de segundo plano.
// Lo común con otras plataformas está en nube/comun.ts.
import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { getConnectionString, getDatabase } from '@netlify/database';
import type { FastifyInstance } from 'fastify';
import pg from 'pg';
import type { Almacen } from '../servidor/almacen.ts';
import { motorNube, type Grupo } from '../servidor/bd-nube.ts';
import type { Contexto, Trabajo } from '../servidor/contexto.ts';
import { comprobarClave, prepararServidor } from '../nube/comun.ts';

export const RUTA_TRABAJO = '/.netlify/functions/trabajo-background';

/** Las fotos, en Netlify Blobs. Solo se llega a ellas a través del servidor, que comprueba la sesión. */
function almacenBlobs(): Almacen {
  const tienda = () => getStore({ name: 'winay-archivos', consistency: 'strong' });
  return {
    async guardar(clave, datos) {
      await tienda().set(comprobarClave(clave), new Blob([new Uint8Array(datos)]));
    },
    async leer(clave) {
      const contenido = await tienda().get(comprobarClave(clave), { type: 'arrayBuffer' });
      if (contenido === null) throw new Error(`No existe ${clave}`);
      return Buffer.from(contenido);
    },
    async borrar(clave) {
      const t = tienda();
      await t.delete(comprobarClave(clave));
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
  listo ??= prepararServidor({
    motor: motorNube(getDatabase().pool as unknown as Grupo, (oid) => pg.types.getTypeParser(oid) as (valor: string) => unknown),
    almacen: almacenBlobs(),
    lanzador: encargar,
  });
  listo.catch(() => {
    listo = null; // si el arranque falló, que el siguiente intento empiece de cero
  });
  return listo;
}
