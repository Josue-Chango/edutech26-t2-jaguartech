import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { FiltrosBiblioteca, Sesion } from '../compartido/api.ts';
import { lanzarAnalisis } from './analisis.ts';
import type { Contexto } from './contexto.ts';
import { docenteActual as docenteDeLaSesion } from './cuentas.ts';
import { datosInvalidos, exigirUuid } from './errores.ts';
import * as extracciones from './extracciones.ts';
import * as materiales from './materiales.ts';

// Rutas que usa la interfaz del docente. El contrato está en compartido/api.ts.

/** Quién hace la petición: el docente de la sesión (cuentas.ts ya comprobó que lo es). */
function docenteActual(_peticion: FastifyRequest): string {
  return docenteDeLaSesion();
}

async function leerFormulario(peticion: FastifyRequest): Promise<{ campos: Record<string, string>; archivos: Buffer[] }> {
  if (!peticion.isMultipart()) throw datosInvalidos('Se esperaba un formulario con imágenes.');
  const campos: Record<string, string> = {};
  const archivos: Buffer[] = [];
  for await (const parte of peticion.parts()) {
    if (parte.type === 'file') {
      const datos = await parte.toBuffer();
      if (parte.fieldname === 'archivo') archivos.push(datos);
    } else {
      campos[parte.fieldname] = String(parte.value);
    }
  }
  return { campos, archivos };
}

type Con<P = {}, Q = {}> = { Params: P; Querystring: Q };
type Id = { id: string };

export function registrarRutasDocente(app: FastifyInstance, ctx: Contexto) {
  app.get('/api/scan/sesion', async (peticion): Promise<Sesion> => {
    const [docente] = await ctx.bd.query('select id, nombre from winay_core.usuarios where id = $1', [docenteActual(peticion)]);
    return {
      docente: { id: docente!.id, nombre: docente!.nombre },
      ia: ctx.analizador?.nombre ?? (ctx.config.n8nUrl ? 'claude' : 'sin_configurar'),
      limites: ctx.config.limites,
    };
  });

  // ---- materiales
  app.get<Con<{}, Record<string, string | undefined>>>('/api/scan/materiales', async (peticion) => {
    const q = peticion.query;
    const filtros: FiltrosBiblioteca = {
      etapa: q.etapa as FiltrosBiblioteca['etapa'],
      nivel: q.nivel ? Number(q.nivel) : undefined,
      materia: q.materia as FiltrosBiblioteca['materia'],
      unidad: q.unidad,
      q: q.q,
    };
    return materiales.listar(ctx, docenteActual(peticion), filtros);
  });

  app.post('/api/scan/materiales', async (peticion, respuesta) => {
    respuesta.code(201);
    return materiales.crear(ctx, docenteActual(peticion), peticion.body);
  });

  app.get<Con<Id>>('/api/scan/materiales/:id', (peticion) =>
    materiales.obtener(ctx, docenteActual(peticion), exigirUuid(peticion.params.id, 'El material')));

  app.patch<Con<Id>>('/api/scan/materiales/:id', (peticion) =>
    materiales.actualizar(ctx, docenteActual(peticion), exigirUuid(peticion.params.id, 'El material'), peticion.body));

  app.delete<Con<Id>>('/api/scan/materiales/:id', async (peticion, respuesta) => {
    await materiales.archivar(ctx, docenteActual(peticion), exigirUuid(peticion.params.id, 'El material'));
    respuesta.code(204);
  });

  // ---- páginas
  app.post<Con<Id>>('/api/scan/materiales/:id/archivos', async (peticion, respuesta) => {
    const id = exigirUuid(peticion.params.id, 'El material');
    const { campos, archivos } = await leerFormulario(peticion);
    respuesta.code(201);
    return { archivos: await materiales.agregarArchivos(ctx, docenteActual(peticion), id, campos.origen, archivos) };
  });

  app.put<Con<Id>>('/api/scan/materiales/:id/orden', (peticion) =>
    materiales.reordenar(ctx, docenteActual(peticion), exigirUuid(peticion.params.id, 'El material'), peticion.body));

  app.patch<Con<Id>>('/api/scan/archivos/:id/ajustes', (peticion) =>
    materiales.cambiarAjustes(ctx, docenteActual(peticion), exigirUuid(peticion.params.id, 'La página'), peticion.body));

  app.put<Con<Id>>('/api/scan/archivos/:id/contenido', async (peticion) => {
    const id = exigirUuid(peticion.params.id, 'La página');
    const { archivos } = await leerFormulario(peticion);
    return materiales.reemplazarArchivo(ctx, docenteActual(peticion), id, archivos[0]);
  });

  app.delete<Con<Id>>('/api/scan/archivos/:id', async (peticion, respuesta) => {
    await materiales.borrarArchivo(ctx, docenteActual(peticion), exigirUuid(peticion.params.id, 'La página'));
    respuesta.code(204);
  });

  app.get<Con<Id, { version?: string; ancho?: string }>>('/api/scan/archivos/:id/imagen', async (peticion, respuesta) => {
    const imagen = await materiales.leerImagen(ctx, docenteActual(peticion), exigirUuid(peticion.params.id, 'La página'), peticion.query.version, peticion.query.ancho);
    // Las fotos de cuadernos son privadas: el navegador puede guardarlas, los intermediarios no.
    respuesta.header('content-type', 'image/jpeg').header('cache-control', 'private, max-age=3600').header('x-content-type-options', 'nosniff');
    return imagen;
  });

  // ---- análisis y revisión
  app.post<Con<Id>>('/api/scan/materiales/:id/analizar', async (peticion, respuesta) => {
    const id = exigirUuid(peticion.params.id, 'El material');
    const docente = docenteActual(peticion);
    await materiales.obtener(ctx, docente, id); // comprueba que es suyo
    await lanzarAnalisis(ctx, id, docente);
    respuesta.code(202);
    return materiales.obtener(ctx, docente, id);
  });

  app.get<Con<Id>>('/api/scan/materiales/:id/extraccion', (peticion) =>
    extracciones.obtenerDeMaterial(ctx, docenteActual(peticion), exigirUuid(peticion.params.id, 'El material')));

  app.patch<Con<{ id: string; bloque: string }>>('/api/scan/extracciones/:id/bloques/:bloque', (peticion) =>
    extracciones.corregirBloque(ctx, docenteActual(peticion), exigirUuid(peticion.params.id, 'El contenido extraído'), peticion.params.bloque, peticion.body));

  app.patch<Con<Id>>('/api/scan/extracciones/:id', (peticion) =>
    extracciones.cambiar(ctx, docenteActual(peticion), exigirUuid(peticion.params.id, 'El contenido extraído'), peticion.body));

  app.post<Con<Id>>('/api/scan/extracciones/:id/confirmar', (peticion) =>
    extracciones.confirmar(ctx, docenteActual(peticion), exigirUuid(peticion.params.id, 'El contenido extraído')));
}
