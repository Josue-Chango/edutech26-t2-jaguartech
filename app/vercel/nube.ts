// El servidor de Wiñay dentro de Vercel: la misma aplicación (servidor/app.ts) como una sola función, con la base
// de datos PostgreSQL de Neon (variable DATABASE_URL o POSTGRES_URL), las fotos en Vercel Blob (privado) y los
// trabajos largos de IA hechos después de responder, con waitUntil (dentro del límite de la función: 5 minutos).
// Lo común con otras plataformas está en nube/comun.ts.
import { del, get, list, put } from '@vercel/blob';
import { waitUntil } from '@vercel/functions';
import type { FastifyInstance } from 'fastify';
import pg from 'pg';
import { comprobarClave, prepararServidor } from '../nube/comun.ts';
import type { Almacen } from '../servidor/almacen.ts';
import { ejecutarTramoA } from '../servidor/analisis.ts';
import { motorNube, type Grupo } from '../servidor/bd-nube.ts';
import type { Contexto, Trabajo } from '../servidor/contexto.ts';
import { generar } from '../servidor/juegos/servicio.ts';

/** Las fotos, en Vercel Blob en modo privado: solo se llega a ellas a través del servidor, que comprueba la sesión. */
function almacenBlob(): Almacen {
  return {
    async guardar(clave, datos) {
      await put(comprobarClave(clave), Buffer.from(datos), { access: 'private', addRandomSuffix: false, allowOverwrite: true });
    },
    async leer(clave) {
      const resultado = await get(comprobarClave(clave), { access: 'private' });
      if (!resultado || !resultado.stream) throw new Error(`No existe ${clave}`);
      return Buffer.from(await new Response(resultado.stream).arrayBuffer());
    },
    async borrar(clave) {
      comprobarClave(clave);
      const { blobs } = await list({ prefix: clave });
      const deEsaClave = blobs.filter((b) => b.pathname === clave || b.pathname.startsWith(`${clave}/`));
      if (deEsaClave.length) await del(deEsaClave.map((b) => b.url));
    },
  };
}

/** El trabajo se hace en la misma función, después de responder. Si falla, queda anotado como fallido en la base. */
async function encargar(trabajo: Trabajo, ctx: Contexto): Promise<void> {
  const hacer = trabajo.tipo === 'analisis' ? ejecutarTramoA(ctx, trabajo.id) : generar(ctx, trabajo.id);
  waitUntil(hacer.catch((error) => console.error(`[winay] el trabajo ${trabajo.tipo} falló`, error)));
}

function conexion(): string {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL;
  if (!url) throw new Error('Falta la base de datos: conecta Neon al proyecto (variable DATABASE_URL).');
  return url;
}

let listo: Promise<{ ctx: Contexto; app: FastifyInstance }> | null = null;

/** Arma el servidor una vez por instancia de la función y lo reutiliza en las peticiones siguientes. */
export function preparar(): Promise<{ ctx: Contexto; app: FastifyInstance }> {
  listo ??= (async () => {
    const grupo = new pg.Pool({ connectionString: conexion(), max: 3, idleTimeoutMillis: 10_000 });
    return prepararServidor({
      motor: motorNube(grupo as unknown as Grupo, (oid) => pg.types.getTypeParser(oid) as (valor: string) => unknown),
      almacen: almacenBlob(),
      lanzador: encargar,
    });
  })();
  listo.catch(() => {
    listo = null; // si el arranque falló, que el siguiente intento empiece de cero
  });
  return listo;
}

export { waitUntil };
